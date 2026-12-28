import fs from "node:fs";
import { Sandbox } from "@vercel/sandbox";
import { deepConsultingModel, isBillingOrAuthError } from "@/lib/gemini";
import { redactPiiForLlm } from "@/lib/serverSecurity";
import { validatePublicBrowserUrl } from "@/lib/liveBrowserUrl";

export { validatePublicBrowserUrl };

export type BrowserEngineMode = "vercel_sandbox" | "local_edge";

export interface BrowserAgentAction {
  action:
    | "navigate"
    | "click"
    | "type"
    | "key"
    | "scroll"
    | "wait"
    | "need_human"
    | "done";
  x?: number;
  y?: number;
  url?: string;
  text?: string;
  pressEnter?: boolean;
  key?: string;
  direction?: "down" | "up";
  seconds?: number;
  thought: string;
  summary?: string;
  humanReason?: string;
}

export interface BrowserSessionStatus {
  running: boolean;
  engine: BrowserEngineMode;
  viewerUrl?: string | null;
  currentUrl?: string;
  screenshotDataUrl?: string | null;
  region?: string;
  message?: string;
}

const SANDBOX_NAME = "azit-master-browser";
const SANDBOX_DESKTOP_IMAGE = "vercel-labs/screen-relay/sandbox-desktop:0.1.3";
const SANDBOX_TIMEOUT_MS = 20 * 60 * 1000; // 20 min auto-shutoff for cost control

export function detectPreferredBrowserEngine(): BrowserEngineMode {
  const hasVercelSandboxAuth = Boolean(
    process.env.VERCEL ||
      process.env.VERCEL_OIDC_TOKEN ||
      (process.env.VERCEL_TOKEN && process.env.VERCEL_PROJECT_ID)
  );
  return hasVercelSandboxAuth ? "vercel_sandbox" : "local_edge";
}

function getAllowedSafeKey(rawKey?: string): string {
  const keyMap: Record<string, string> = {
    enter: "Return",
    return: "Return",
    escape: "Escape",
    esc: "Escape",
    tab: "Tab",
    backspace: "BackSpace",
    space: "space",
    pagedown: "Page_Down",
    page_down: "Page_Down",
    pageup: "Page_Up",
    page_up: "Page_Up",
    arrowdown: "Down",
    down: "Down",
    arrowup: "Up",
    up: "Up",
    arrowleft: "Left",
    left: "Left",
    arrowright: "Right",
    right: "Right",
  };
  const normalized = String(rawKey || "Return").trim().toLowerCase();
  return keyMap[normalized] || "Return";
}

function clampCoord(val: unknown, fallback = 0.5): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0.01, Math.min(0.99, num));
}

function safeJsonParse(rawText: string): any | null {
  const text = String(rawText || "").trim();
  if (!text) return null;
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : text;
  const first = candidate.indexOf("{");
  const last = candidate.lastIndexOf("}");
  if (first === -1 || last === -1 || last <= first) return null;
  try {
    return JSON.parse(candidate.slice(first, last + 1));
  } catch {
    return null;
  }
}

/* =========================================================================
 * ENGINE 1: Vercel Cloud Sandbox Desktop Streaming (screen-relay)
 * Works natively on Vercel Production (Phone + PC)
 * ========================================================================= */

function getVercelSandboxCredentials() {
  if (process.env.VERCEL_TOKEN && process.env.VERCEL_PROJECT_ID) {
    return {
      token: process.env.VERCEL_TOKEN,
      projectId: process.env.VERCEL_PROJECT_ID,
      teamId: process.env.VERCEL_TEAM_ID,
    };
  }
  return {};
}

async function ensureSandboxBrowserInstalled(sandbox: Sandbox): Promise<string> {
  const check = await sandbox.runCommand("bash", [
    "-c",
    "command -v google-chrome || command -v google-chrome-stable || command -v chromium || command -v chromium-browser || command -v firefox || true",
  ]);
  const found = (await check.stdout()).trim().split(/\r?\n/)[0]?.trim();
  if (found) return found;

  // Ubuntu 26.04: install official Google Chrome .deb + Korean Noto CJK fonts (persisted in snapshot)
  const install = await sandbox.runCommand({
    cmd: "bash",
    args: [
      "-c",
      [
        "set -e",
        "export DEBIAN_FRONTEND=noninteractive",
        "apt-get update -qq",
        "apt-get install -y -qq --no-install-recommends curl ca-certificates fonts-noto-cjk",
        "curl -fsSL https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb -o /tmp/chrome.deb",
        "apt-get install -y -qq /tmp/chrome.deb",
        "rm -f /tmp/chrome.deb",
      ].join(" && "),
    ],
    sudo: true,
  });
  if (install.exitCode !== 0) {
    const errOut = await install.stderr();
    throw new Error(`클라우드 크롬 설치 실패: ${errOut.slice(0, 180)}`);
  }

  const recheck = await sandbox.runCommand("bash", [
    "-c",
    "command -v google-chrome || command -v google-chrome-stable || echo google-chrome",
  ]);
  return (await recheck.stdout()).trim().split(/\r?\n/)[0]?.trim() || "google-chrome";
}

function extractScreenRelayViewerUrl(stdout: string, stderr: string): string {
  const combined = `${stdout}\n${stderr}`;
  const match = combined.match(/https:\/\/[^\s"'<>]+#token=[^\s"'<>]+/);
  if (match) return match[0].trim();
  const lines = stdout
    .trim()
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const last = lines[lines.length - 1] || "";
  return last.startsWith("http") ? last : "";
}

async function launchBrowserInSandbox(sandbox: Sandbox, url: string) {
  const browserBin = await ensureSandboxBrowserInstalled(sandbox);
  // Open URL cleanly in full desktop window without hanging open FDs
  const safeUrlArg = url.replace(/'/g, "'\\''");
  await sandbox.runCommand({
    cmd: "bash",
    args: [
      "-c",
      `pkill -f "chrome|chromium|firefox" >/dev/null 2>&1 || true; sleep 0.4; nohup screen-relay run -- ${browserBin} --no-sandbox --disable-dev-shm-usage --disable-gpu --no-first-run --no-default-browser-check --start-maximized --window-size=1280,720 --lang=ko-KR '${safeUrlArg}' </dev/null >/dev/null 2>&1 &`,
    ],
  });
  await new Promise((r) => setTimeout(r, 2400));
}

async function startVercelSandboxDesktop(initialUrl: string): Promise<BrowserSessionStatus> {
  const creds = getVercelSandboxCredentials();
  // Note: failoverRegions is Pro/Enterprise-only (returns 402 on Hobby plan) -> omit cleanly!
  const sandbox = await Sandbox.getOrCreate({
    ...creds,
    name: SANDBOX_NAME,
    image: SANDBOX_DESKTOP_IMAGE,
    ports: [8080],
    timeout: SANDBOX_TIMEOUT_MS,
    region: "icn1",
    persistent: true,
    keepLastSnapshots: { count: 1 },
    resume: true,
    tags: { app: "azit", role: "master-browser" },
  });

  const publicUrl = sandbox.domain(8080);

  // Start or cleanly restart screen-relay to obtain a valid fresh viewer link
  const up = await sandbox.runCommand({
    cmd: "screen-relay",
    args: ["up", "-d", "--public", publicUrl],
  });

  let viewerUrl = extractScreenRelayViewerUrl(await up.stdout(), await up.stderr());
  if (up.exitCode !== 0 || !viewerUrl.startsWith("http")) {
    await sandbox.runCommand({ cmd: "screen-relay", args: ["down"] }).catch(() => {});
    const retry = await sandbox.runCommand({
      cmd: "screen-relay",
      args: ["up", "-d", "--public", publicUrl],
    });
    const retryOut = await retry.stdout();
    const retryErr = await retry.stderr();
    viewerUrl = extractScreenRelayViewerUrl(retryOut, retryErr);
    if (retry.exitCode !== 0 || !viewerUrl.startsWith("http")) {
      throw new Error(`클라우드 가상 데스크톱 시작 실패: ${(retryErr || retryOut).slice(0, 180)}`);
    }
  }

  await launchBrowserInSandbox(sandbox, initialUrl);

  const screenshotDataUrl = await captureSandboxScreenshotDataUrl(sandbox).catch(() => null);

  return {
    running: true,
    engine: "vercel_sandbox",
    viewerUrl,
    currentUrl: initialUrl,
    screenshotDataUrl,
    region: sandbox.region || "icn1",
    message: "클라우드 라이브 브라우저가 켜졌습니다.",
  };
}

async function getRunningSandbox(): Promise<Sandbox> {
  const creds = getVercelSandboxCredentials();
  return Sandbox.get({ ...creds, name: SANDBOX_NAME });
}

async function captureSandboxScreenshotDataUrl(sandbox: Sandbox): Promise<string> {
  const shot = await sandbox.runCommand({
    cmd: "screen-relay",
    args: ["screenshot", "/tmp/azit_screen.png"],
  });
  if (shot.exitCode !== 0) {
    throw new Error("화면 캡처에 실패했습니다.");
  }
  const buf = await sandbox.readFileToBuffer({ path: "/tmp/azit_screen.png" });
  if (!buf || buf.byteLength === 0) {
    throw new Error("빈 화면 캡처가 반환되었습니다.");
  }
  return `data:image/png;base64,${buf.toString("base64")}`;
}

async function executeSandboxAction(sandbox: Sandbox, act: BrowserAgentAction): Promise<void> {
  if (act.action === "navigate" && act.url) {
    const valid = validatePublicBrowserUrl(act.url);
    if (!valid.ok || !valid.url) throw new Error(valid.error || "허용되지 않은 주소입니다.");
    await launchBrowserInSandbox(sandbox, valid.url);
    return;
  }

  if (act.action === "click") {
    const x = clampCoord(act.x);
    const y = clampCoord(act.y);
    const r = await sandbox.runCommand({
      cmd: "screen-relay",
      args: ["click", x.toFixed(4), y.toFixed(4)],
    });
    if (r.exitCode !== 0) {
      const stderr = (await r.stderr()).toLowerCase();
      if (stderr.includes("busy")) {
        throw new Error(
          "원장님이 현재 화면을 직접 조작 중입니다. 뷰어 상단 'Release control'을 누른 뒤 다시 실행해 주세요."
        );
      }
    }
    await new Promise((res) => setTimeout(res, 700));
    return;
  }

  if (act.action === "type" && act.text) {
    const safeText = redactPiiForLlm(act.text).slice(0, 200);
    if (typeof act.x === "number" && typeof act.y === "number") {
      await sandbox.runCommand({
        cmd: "screen-relay",
        args: ["click", clampCoord(act.x).toFixed(4), clampCoord(act.y).toFixed(4)],
      });
      await new Promise((res) => setTimeout(res, 250));
    }
    const r = await sandbox.runCommand({
      cmd: "screen-relay",
      args: ["type", safeText],
    });
    if (r.exitCode !== 0 && (await r.stderr()).toLowerCase().includes("busy")) {
      throw new Error(
        "원장님이 현재 화면을 직접 조작 중입니다. 뷰어 상단 'Release control'을 누른 뒤 다시 실행해 주세요."
      );
    }
    if (act.pressEnter) {
      await sandbox.runCommand({ cmd: "screen-relay", args: ["key", "Return"] });
    }
    await new Promise((res) => setTimeout(res, 900));
    return;
  }

  if (act.action === "key") {
    const safeKey = getAllowedSafeKey(act.key);
    await sandbox.runCommand({ cmd: "screen-relay", args: ["key", safeKey] });
    await new Promise((res) => setTimeout(res, 600));
    return;
  }

  if (act.action === "scroll") {
    const key = act.direction === "up" ? "Page_Up" : "Page_Down";
    await sandbox.runCommand({ cmd: "screen-relay", args: ["key", key] });
    await new Promise((res) => setTimeout(res, 650));
    return;
  }

  if (act.action === "wait") {
    const sec = Math.max(1, Math.min(4, Number(act.seconds) || 2));
    await new Promise((res) => setTimeout(res, sec * 1000));
  }
}

/* =========================================================================
 * ENGINE 2: Local Windows PC Edge Headless Fallback (for localhost:3000 dev)
 * ========================================================================= */

interface LocalEdgeSession {
  browser: any;
  page: any;
  currentUrl: string;
}

const globalForBrowser = globalThis as unknown as {
  __azitLocalBrowser?: LocalEdgeSession | null;
};

function findLocalChromeOrEdge(): string | null {
  const candidates = [
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

async function ensureLocalEdgeSession(initialUrl?: string): Promise<LocalEdgeSession> {
  if (globalForBrowser.__azitLocalBrowser?.page) {
    try {
      if (!globalForBrowser.__azitLocalBrowser.page.isClosed()) {
        if (initialUrl) {
          await globalForBrowser.__azitLocalBrowser.page.goto(initialUrl, {
            waitUntil: "domcontentloaded",
            timeout: 20000,
          });
          globalForBrowser.__azitLocalBrowser.currentUrl =
            globalForBrowser.__azitLocalBrowser.page.url();
        }
        return globalForBrowser.__azitLocalBrowser;
      }
    } catch {
      globalForBrowser.__azitLocalBrowser = null;
    }
  }

  const exe = findLocalChromeOrEdge();
  if (!exe) {
    throw new Error("로컬 PC에서 엣지 또는 크롬 브라우저를 찾을 수 없습니다.");
  }

  const puppeteer = (await import("puppeteer-core")).default;
  const browser = await puppeteer.launch({
    executablePath: exe,
    headless: true,
    args: ["--no-sandbox", "--disable-gpu", "--lang=ko-KR"],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });
  await page.setExtraHTTPHeaders({ "Accept-Language": "ko-KR,ko;q=0.9" });

  const target = initialUrl || "https://www.naver.com";
  await page.goto(target, { waitUntil: "domcontentloaded", timeout: 20000 }).catch(() => {});

  const session: LocalEdgeSession = {
    browser,
    page,
    currentUrl: page.url() || target,
  };
  globalForBrowser.__azitLocalBrowser = session;
  return session;
}

async function captureLocalEdgeScreenshot(session: LocalEdgeSession): Promise<string> {
  const b64 = (await session.page.screenshot({
    type: "png",
    encoding: "base64",
  })) as string;
  return `data:image/png;base64,${b64}`;
}

async function executeLocalEdgeAction(
  session: LocalEdgeSession,
  act: BrowserAgentAction
): Promise<void> {
  const { page } = session;
  const vp = page.viewport() || { width: 1280, height: 800 };

  if (act.action === "navigate" && act.url) {
    const valid = validatePublicBrowserUrl(act.url);
    if (!valid.ok || !valid.url) throw new Error(valid.error || "허용되지 않은 주소입니다.");
    await page.goto(valid.url, { waitUntil: "domcontentloaded", timeout: 20000 });
    session.currentUrl = page.url();
    await new Promise((r) => setTimeout(r, 700));
    return;
  }

  if (act.action === "click") {
    const px = Math.round(clampCoord(act.x) * vp.width);
    const py = Math.round(clampCoord(act.y) * vp.height);
    await page.mouse.click(px, py);
    await new Promise((r) => setTimeout(r, 850));
    session.currentUrl = page.url();
    return;
  }

  if (act.action === "type" && act.text) {
    const safeText = redactPiiForLlm(act.text).slice(0, 200);
    if (typeof act.x === "number" && typeof act.y === "number") {
      await page.mouse.click(
        Math.round(clampCoord(act.x) * vp.width),
        Math.round(clampCoord(act.y) * vp.height)
      );
      await new Promise((r) => setTimeout(r, 200));
    }
    await page.keyboard.type(safeText, { delay: 25 });
    if (act.pressEnter) {
      await page.keyboard.press("Enter");
    }
    await new Promise((r) => setTimeout(r, 1000));
    session.currentUrl = page.url();
    return;
  }

  if (act.action === "key") {
    const key = act.key === "Return" ? "Enter" : act.key || "Enter";
    const allowed = new Set([
      "Enter",
      "Escape",
      "Tab",
      "Backspace",
      "PageDown",
      "PageUp",
      "ArrowDown",
      "ArrowUp",
    ]);
    await page.keyboard.press(allowed.has(key) ? key : "Enter");
    await new Promise((r) => setTimeout(r, 600));
    session.currentUrl = page.url();
    return;
  }

  if (act.action === "scroll") {
    const delta = act.direction === "up" ? -560 : 560;
    await page.mouse.wheel({ deltaY: delta });
    await new Promise((r) => setTimeout(r, 600));
    return;
  }

  if (act.action === "wait") {
    const sec = Math.max(1, Math.min(4, Number(act.seconds) || 2));
    await new Promise((r) => setTimeout(r, sec * 1000));
  }
}

/* =========================================================================
 * GEMINI 4 ARGON MULTIMODAL VISION PLANNER
 * ========================================================================= */

async function decideNextBrowserAction(params: {
  goal: string;
  screenshotBase64Png: string;
  currentUrl: string;
  stepNumber: number;
  history: string[];
}): Promise<BrowserAgentAction> {
  const { goal, screenshotBase64Png, currentUrl, stepNumber, history } = params;
  const safeGoal = redactPiiForLlm(goal).slice(0, 320);

  const prompt = `당신은 아지트(AZIT) 마스터의 **라이브 브라우저 조작 AI**입니다.
지금 보고 있는 브라우저 스크린샷(1280×800 비율, 좌상단 0.0~우하단 1.0 좌표)을 보고 목표를 달성하기 위한 **딱 1단계 다음 행동**을 JSON으로 결정하세요.

[마스터 지시 목표]
"${safeGoal}"

[현재 주소] ${currentUrl || "알 수 없음"}
[현재 단계] ${stepNumber} / 10
[지금까지 수행한 단계]
${history.length > 0 ? history.join("\n") : "없음 (첫 단계)"}

[절대 안전 규칙]
1. 로그인 화면·본인인증·결제 화면·보안문자(CAPTCHA / "로봇이 아닙니다" / 자동입력방지 / Cloudflare 확인)가 보이면 **절대 직접 풀거나 우회하지 말고** 즉시 action: "need_human"을 반환해 마스터가 직접 화면에서 조작할 수 있게 넘기세요.
2. 목표에 필요한 핵심 정보를 화면에서 충분히 읽었으면, 더 클릭하지 말고 즉시 action: "done"과 함께 쉬운 한국어 요약(summary)을 반환하세요.
3. 내부망·로컬 파일·비공개 개인정보 페이지에는 접근하지 마세요.
4. thought와 summary는 원장님이 보기 쉽게 짧은 일상 한국어로 적으세요.

반드시 아래 JSON 형식 하나만 출력하세요:
{
  "action": "navigate | click | type | key | scroll | wait | need_human | done",
  "x": 0.5,
  "y": 0.5,
  "url": "navigate일 때만 https://... 주소",
  "text": "type일 때만 입력할 텍스트",
  "pressEnter": true,
  "key": "key일 때만 Enter | Escape | PageDown | PageUp",
  "direction": "scroll일 때만 down | up",
  "thought": "지금 화면에서 무엇을 보고 왜 이 행동을 하는지 한 줄 설명",
  "humanReason": "need_human일 때만 왜 원장님 조작이 필요한지 한 줄 설명",
  "summary": "done일 때만 찾은 핵심 내용 3~5줄 한국어 보고서"
}`;

  try {
    const res = await deepConsultingModel.generateContent([
      prompt,
      {
        inlineData: {
          mimeType: "image/png",
          data: screenshotBase64Png,
        },
      },
    ]);
    const parsed = safeJsonParse(res.response.text());
    if (!parsed || typeof parsed.action !== "string") {
      return {
        action: "done",
        thought: "현재 화면 분석을 마쳤습니다.",
        summary: res.response.text().trim().slice(0, 600),
      };
    }

    return {
      action: parsed.action,
      x: typeof parsed.x === "number" ? clampCoord(parsed.x) : undefined,
      y: typeof parsed.y === "number" ? clampCoord(parsed.y) : undefined,
      url: typeof parsed.url === "string" ? parsed.url.trim() : undefined,
      text: typeof parsed.text === "string" ? parsed.text.slice(0, 200) : undefined,
      pressEnter: Boolean(parsed.pressEnter),
      key: typeof parsed.key === "string" ? parsed.key : undefined,
      direction: parsed.direction === "up" ? "up" : "down",
      seconds: typeof parsed.seconds === "number" ? parsed.seconds : 2,
      thought: String(parsed.thought || "화면을 확인하고 있습니다.").slice(0, 200),
      humanReason:
        typeof parsed.humanReason === "string" ? parsed.humanReason.slice(0, 240) : undefined,
      summary: typeof parsed.summary === "string" ? parsed.summary.slice(0, 1200) : undefined,
    };
  } catch (err) {
    if (isBillingOrAuthError(err) || String(err).includes("429")) {
      throw new Error("현재 AI 사용 한도에 도달했습니다. 잠시 후 다시 시도해 주세요.");
    }
    throw err;
  }
}

/* =========================================================================
 * UNIFIED PUBLIC OPERATIONS (Cloud Sandbox on Vercel / Edge on Local PC)
 * ========================================================================= */

export async function startLiveBrowserSession(initialUrlRaw?: string): Promise<BrowserSessionStatus> {
  const valid = validatePublicBrowserUrl(initialUrlRaw || "https://www.naver.com");
  if (!valid.ok || !valid.url) {
    throw new Error(valid.error || "올바른 웹 주소를 입력해 주세요.");
  }

  const engine = detectPreferredBrowserEngine();
  if (engine === "vercel_sandbox") {
    return startVercelSandboxDesktop(valid.url);
  }

  const session = await ensureLocalEdgeSession(valid.url);
  const screenshotDataUrl = await captureLocalEdgeScreenshot(session);
  return {
    running: true,
    engine: "local_edge",
    viewerUrl: null,
    currentUrl: session.currentUrl,
    screenshotDataUrl,
    message: "로컬 PC 라이브 브라우저가 켜졌습니다. (실서버 배포본에서는 클라우드 실시간 화면이 바로 열립니다)",
  };
}

export async function navigateLiveBrowser(rawUrl: string): Promise<BrowserSessionStatus> {
  const valid = validatePublicBrowserUrl(rawUrl);
  if (!valid.ok || !valid.url) {
    throw new Error(valid.error || "올바른 웹 주소를 입력해 주세요.");
  }

  const engine = detectPreferredBrowserEngine();
  if (engine === "vercel_sandbox") {
    const sandbox = await getRunningSandbox();
    await launchBrowserInSandbox(sandbox, valid.url);
    const screenshotDataUrl = await captureSandboxScreenshotDataUrl(sandbox).catch(() => null);
    return {
      running: true,
      engine: "vercel_sandbox",
      currentUrl: valid.url,
      screenshotDataUrl,
    };
  }

  const session = await ensureLocalEdgeSession(valid.url);
  const screenshotDataUrl = await captureLocalEdgeScreenshot(session);
  return {
    running: true,
    engine: "local_edge",
    currentUrl: session.currentUrl,
    screenshotDataUrl,
  };
}

export async function runManualLiveBrowserAction(
  act: Omit<BrowserAgentAction, "thought">
): Promise<BrowserSessionStatus> {
  const engine = detectPreferredBrowserEngine();
  const fullAction: BrowserAgentAction = { ...act, thought: "마스터 직접 조작" };

  if (engine === "vercel_sandbox") {
    const sandbox = await getRunningSandbox();
    await executeSandboxAction(sandbox, fullAction);
    const screenshotDataUrl = await captureSandboxScreenshotDataUrl(sandbox).catch(() => null);
    return {
      running: true,
      engine: "vercel_sandbox",
      screenshotDataUrl,
    };
  }

  const session = await ensureLocalEdgeSession();
  await executeLocalEdgeAction(session, fullAction);
  const screenshotDataUrl = await captureLocalEdgeScreenshot(session);
  return {
    running: true,
    engine: "local_edge",
    currentUrl: session.currentUrl,
    screenshotDataUrl,
  };
}

export async function runOneLiveBrowserAgentStep(params: {
  goal: string;
  stepNumber: number;
  history: string[];
  currentUrl?: string;
}): Promise<{
  engine: BrowserEngineMode;
  decision: BrowserAgentAction;
  screenshotDataUrl: string | null;
  currentUrl: string;
}> {
  const engine = detectPreferredBrowserEngine();

  if (engine === "vercel_sandbox") {
    const sandbox = await getRunningSandbox();
    const beforeDataUrl = await captureSandboxScreenshotDataUrl(sandbox);
    const b64 = beforeDataUrl.replace(/^data:image\/png;base64,/, "");

    const decision = await decideNextBrowserAction({
      goal: params.goal,
      screenshotBase64Png: b64,
      currentUrl: params.currentUrl || "",
      stepNumber: params.stepNumber,
      history: params.history,
    });

    let afterUrl = params.currentUrl || "";
    let afterDataUrl: string | null = beforeDataUrl;

    if (decision.action !== "done" && decision.action !== "need_human") {
      await executeSandboxAction(sandbox, decision);
      if (decision.action === "navigate" && decision.url) {
        afterUrl = decision.url;
      }
      afterDataUrl = await captureSandboxScreenshotDataUrl(sandbox).catch(() => beforeDataUrl);
    }

    return {
      engine: "vercel_sandbox",
      decision,
      screenshotDataUrl: afterDataUrl,
      currentUrl: afterUrl,
    };
  }

  const session = await ensureLocalEdgeSession();
  const beforeDataUrl = await captureLocalEdgeScreenshot(session);
  const b64 = beforeDataUrl.replace(/^data:image\/png;base64,/, "");

  const decision = await decideNextBrowserAction({
    goal: params.goal,
    screenshotBase64Png: b64,
    currentUrl: session.currentUrl,
    stepNumber: params.stepNumber,
    history: params.history,
  });

  let afterDataUrl = beforeDataUrl;
  if (decision.action !== "done" && decision.action !== "need_human") {
    await executeLocalEdgeAction(session, decision);
    afterDataUrl = await captureLocalEdgeScreenshot(session);
  }

  return {
    engine: "local_edge",
    decision,
    screenshotDataUrl: afterDataUrl,
    currentUrl: session.currentUrl,
  };
}

export async function stopLiveBrowserSession(): Promise<{ ok: boolean; engine: BrowserEngineMode }> {
  const engine = detectPreferredBrowserEngine();

  if (engine === "vercel_sandbox") {
    try {
      const sandbox = await getRunningSandbox();
      await sandbox.runCommand({ cmd: "screen-relay", args: ["down"] }).catch(() => {});
      await sandbox.stop();
    } catch {
      // Already stopped
    }
    return { ok: true, engine: "vercel_sandbox" };
  }

  if (globalForBrowser.__azitLocalBrowser?.browser) {
    try {
      await globalForBrowser.__azitLocalBrowser.browser.close();
    } catch {}
    globalForBrowser.__azitLocalBrowser = null;
  }
  return { ok: true, engine: "local_edge" };
}
