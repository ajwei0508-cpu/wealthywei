#!/usr/bin/env node
/**
 * ============================================================================
 * AZIT PC Helper 3.0 — 한의원 PC용 아지트 (오케이차트 3단계 자동수집 + 원격 연동)
 * ----------------------------------------------------------------------------
 * Zero external npm dependencies (Pure Node.js 18+)
 *   1) Tier 1: 다중 폴더 자동 감지 (바탕화면\아지트 + 구 폴더 + 다운로드 스마트 감지)
 *      - OneDrive 바탕화면 자동 해석, SHA-256 중복 차단, Excel 잠금(EBUSY) 무충돌
 *      - CSV 파일 PC 사전 개인정보(PII 6종) 삭제 후 HTTPS 암호화 전송
 *   2) Tier 2: 오케이차트 2단계 시맨틱 자동 저장 도우미 (선택 켜기 · Windows UIA)
 *      - 진료 중 마우스 보호(유휴 시간 확인) + 3초 취소 가능 배너 + 3초 버튼 학습
 *   3) Tier 3: 화면 잠금/진료 중 안전 알림 + 직원 저장 시 1초 자동 완료
 *   4) 아웃바운드 15초 원격 연결 (휴대폰 아지트 버튼 1번 → 화이트리스트 5종만 실행)
 *   5) 상시 시스템 트레이 (azit-tray.ps1) + 127.0.0.1 CSRF 잠금 조종석
 * ============================================================================
 */

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import http from "node:http";
import https from "node:https";
import crypto from "node:crypto";
import { execFile, execFileSync, spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const AGENT_VERSION = "3.0.0";
const ALLOWED_EXTS = new Set([".xlsx", ".xls", ".csv"]);
const CONFIG_PATH = path.join(__dirname, "azit-config.json");
const LEGACY_CONFIG_PATH = path.join(__dirname, "barun-desk-config.json");
const HASH_CACHE_PATH = path.join(__dirname, "uploaded-hashes.json");
const ASSETS_DIR = path.join(__dirname, "assets");
const STATUS_PORT = Number(process.env.AZIT_PC_PORT || process.env.BARUN_DESK_PORT || 4770);
const COCKPIT_URL = `http://127.0.0.1:${STATUS_PORT}`;
const STARTUP_LNK_NAME = "아지트.lnk";
const LEGACY_STARTUP_LNK_NAME = "바른 데스크.lnk";
const LOCAL_CSRF_TOKEN = crypto.randomBytes(24).toString("hex");

// Strict 5-command remote whitelist (NO arbitrary strings/commands ever)
const ALLOWED_REMOTE_COMMANDS = new Set([
  "ping",
  "scan_folders",
  "okchart_assist_export",
  "sigma_sync",
  "status_report",
]);

// Smart filename filter when watching Windows Downloads (blocks payroll/bank/tax Excels)
const DOWNLOADS_EMR_FILENAME_RE =
  /(환자|내원|예약|초진|수진자|okchart|오케이|한의사랑|한차트|명단|차트|재내원|해피콜)/i;

// Edge PII drop headers (CSV pre-scrubbing on clinic PC before HTTPS upload)
const DROP_PII_HEADERS = new Set([
  "보험증번호",
  "증번호",
  "주민등록앞자리",
  "주민등록번호",
  "주민번호",
  "피보험자",
  "세대주",
  "email",
  "이메일",
  "메일",
  "우편번호",
  "우편",
  "url",
  "홈페이지",
  "링크",
]);

const sigmaHttpsAgent = new https.Agent({ rejectUnauthorized: false });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function getKstDateString(offsetDays = 0) {
  const d = new Date(Date.now() + 9 * 60 * 60 * 1000 + offsetDays * 86400 * 1000);
  return d.toISOString().split("T")[0];
}

function getKstTimeString() {
  return new Date().toLocaleTimeString("ko-KR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

function timestampPrefix() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(
    d.getMinutes()
  )}${p(d.getSeconds())}`;
}

function parseArgs(argv) {
  const args = {
    once: false,
    ping: false,
    noHud: false,
    noTray: false,
    openApp: false,
    background: false,
    sigmaSync: false,
    dir: "",
  };
  for (const a of argv) {
    if (a === "--once") args.once = true;
    else if (a === "--ping") args.ping = true;
    else if (a === "--no-hud") args.noHud = true;
    else if (a === "--no-tray") args.noTray = true;
    else if (a === "--open-app") args.openApp = true;
    else if (a === "--background") args.background = true;
    else if (a === "--sigma-sync") args.sigmaSync = true;
    else if (a.startsWith("--dir=")) args.dir = a.slice(6).replace(/^["']|["']$/g, "");
  }
  return args;
}

/**
 * Resolve TRUE Windows Desktop folder (handles OneDrive Desktop redirection cleanly!)
 */
let cachedTrueDesktopDir = null;
function resolveTrueDesktopDir() {
  if (cachedTrueDesktopDir) return cachedTrueDesktopDir;
  if (process.platform === "win32") {
    try {
      const out = execFileSync(
        "powershell.exe",
        [
          "-NoProfile",
          "-WindowStyle",
          "Hidden",
          "-Command",
          "[Console]::OutputEncoding=[System.Text.Encoding]::UTF8; [Environment]::GetFolderPath('Desktop')",
        ],
        { encoding: "utf8", timeout: 4000, windowsHide: true }
      ).trim();
      if (out && fs.existsSync(out)) {
        cachedTrueDesktopDir = out;
        return cachedTrueDesktopDir;
      }
    } catch {}
    const od = path.join(os.homedir(), "OneDrive", "Desktop");
    if (fs.existsSync(od)) {
      cachedTrueDesktopDir = od;
      return cachedTrueDesktopDir;
    }
  }
  cachedTrueDesktopDir = path.join(os.homedir(), "Desktop");
  return cachedTrueDesktopDir;
}

function getDefaultWatchDir() {
  return path.join(resolveTrueDesktopDir(), "아지트");
}

function getLegacyWatchDir() {
  return path.join(resolveTrueDesktopDir(), "바른자동동기화");
}

function getDownloadsDir() {
  return path.join(os.homedir(), "Downloads");
}

function getStartupDir() {
  const appData = process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming");
  return path.join(appData, "Microsoft", "Windows", "Start Menu", "Programs", "Startup");
}

function getStartupShortcutPath() {
  return path.join(getStartupDir(), STARTUP_LNK_NAME);
}

function validateServerUrl(raw) {
  const s = String(raw || "").trim().replace(/\/+$/, "");
  if (!s) return "https://wealthywei.vercel.app";
  try {
    const u = new URL(s);
    if (u.protocol === "https:") return u.origin;
    if (
      u.protocol === "http:" &&
      (u.hostname === "127.0.0.1" || u.hostname === "localhost")
    ) {
      return u.origin;
    }
  } catch {}
  return "https://wealthywei.vercel.app";
}

function validateSigmaLanUrl(raw) {
  const s = String(raw || "").trim().replace(/\/+$/, "");
  if (!s) return "https://192.168.45.146:57443";
  try {
    const u = new URL(s);
    const h = u.hostname.toLowerCase();
    const isLan =
      h === "localhost" ||
      h === "127.0.0.1" ||
      /^10\./.test(h) ||
      /^192\.168\./.test(h) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(h);
    if (isLan && (u.protocol === "https:" || u.protocol === "http:")) {
      return `${u.protocol}//${u.host}`;
    }
  } catch {}
  return "https://192.168.45.146:57443";
}

function loadConfig(cliArgs = {}) {
  let fileCfg = {};
  const targetPath = fs.existsSync(CONFIG_PATH)
    ? CONFIG_PATH
    : fs.existsSync(LEGACY_CONFIG_PATH)
    ? LEGACY_CONFIG_PATH
    : null;

  if (targetPath) {
    try {
      fileCfg = JSON.parse(fs.readFileSync(targetPath, "utf8").replace(/^\uFEFF/, ""));
    } catch (err) {
      console.error(`[아지트 PC] 설정 파일 파싱 오류 (${targetPath}):`, err.message);
    }
  }

  const sigmaRaw = fileCfg.sigma || {};
  const okRaw = fileCfg.okchartAssist || {};

  return {
    serverUrl: validateServerUrl(
      process.env.AZIT_SERVER_URL ||
        process.env.BARUN_SERVER_URL ||
        fileCfg.serverUrl ||
        "https://wealthywei.vercel.app"
    ),
    syncToken: String(
      process.env.AZIT_SYNC_TOKEN ||
        process.env.BARUN_SYNC_TOKEN ||
        fileCfg.syncToken ||
        ""
    ).trim(),
    emrMode: String(fileCfg.emrMode || (sigmaRaw.enabled ? "dual" : "okchart")),
    watchDir: String(
      cliArgs.dir ||
        process.env.AZIT_WATCH_DIR ||
        process.env.BARUN_WATCH_DIR ||
        fileCfg.watchDir ||
        getDefaultWatchDir()
    ).trim(),
    watchDownloads: fileCfg.watchDownloads !== false, // Smart-filtered Downloads watch ON by default for OKChart
    noSleepEnabled: Boolean(fileCfg.noSleepEnabled),
    pollIntervalMs: Math.max(1500, Number(fileCfg.pollIntervalMs || 2000)),
    sourceLabel: String(fileCfg.sourceLabel || `아지트 PC (${os.hostname()})`),
    okchartAssist: {
      enabled: Boolean(okRaw.enabled), // Opt-in Tier 2 semantic UIA export
      buttonName: String(okRaw.buttonName || "").trim(),
      windowTitleHint: String(okRaw.windowTitleHint || "OKChart").trim(),
      idleGuardSeconds: Math.max(3, Math.min(300, Number(okRaw.idleGuardSeconds || 10))),
    },
    sigma: {
      enabled: Boolean(sigmaRaw.enabled),
      serverUrl: validateSigmaLanUrl(sigmaRaw.serverUrl || "https://192.168.45.146:57443"),
      apiKey: String(sigmaRaw.apiKey || "").trim(),
      lookbackDays: Math.max(1, Math.min(60, Number(sigmaRaw.lookbackDays || 14))),
      futureReservationDays: Math.max(
        1,
        Math.min(60, Number(sigmaRaw.futureReservationDays || 14))
      ),
      intervalMinutes: Math.max(2, Math.min(180, Number(sigmaRaw.intervalMinutes || 10))),
    },
  };
}

function saveConfig(cfg) {
  const toSave = {
    serverUrl: validateServerUrl(cfg.serverUrl),
    syncToken: String(cfg.syncToken || "").trim(),
    emrMode: cfg.emrMode || "okchart",
    watchDir: String(cfg.watchDir || getDefaultWatchDir()).trim(),
    watchDownloads: Boolean(cfg.watchDownloads),
    noSleepEnabled: Boolean(cfg.noSleepEnabled),
    pollIntervalMs: Number(cfg.pollIntervalMs || 2000),
    sourceLabel: String(cfg.sourceLabel || `아지트 PC (${os.hostname()})`),
    okchartAssist: {
      enabled: Boolean(cfg.okchartAssist?.enabled),
      buttonName: String(cfg.okchartAssist?.buttonName || "").trim(),
      windowTitleHint: String(cfg.okchartAssist?.windowTitleHint || "OKChart").trim(),
      idleGuardSeconds: Number(cfg.okchartAssist?.idleGuardSeconds || 10),
    },
    sigma: {
      enabled: Boolean(cfg.sigma?.enabled),
      serverUrl: validateSigmaLanUrl(cfg.sigma?.serverUrl || "https://192.168.45.146:57443"),
      apiKey: String(cfg.sigma?.apiKey || "").trim(),
      lookbackDays: Number(cfg.sigma?.lookbackDays || 14),
      futureReservationDays: Number(cfg.sigma?.futureReservationDays || 14),
      intervalMinutes: Number(cfg.sigma?.intervalMinutes || 10),
    },
  };
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(toSave, null, 2) + "\n", "utf8");
}

// ============================================================================
// SHA-256 Deduplication Cache (24h TTL — prevents Excel EBUSY infinite re-upload)
// ============================================================================
function loadUploadedHashes() {
  const map = new Map();
  if (!fs.existsSync(HASH_CACHE_PATH)) return map;
  try {
    const raw = JSON.parse(fs.readFileSync(HASH_CACHE_PATH, "utf8"));
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    for (const [k, ts] of Object.entries(raw || {})) {
      if (Number(ts) >= cutoff) map.set(k, Number(ts));
    }
  } catch {}
  return map;
}

function saveUploadedHashes(map) {
  try {
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    const obj = {};
    for (const [k, ts] of map.entries()) {
      if (ts >= cutoff) obj[k] = ts;
    }
    fs.writeFileSync(HASH_CACHE_PATH, JSON.stringify(obj, null, 2), "utf8");
  } catch {}
}

function ensureDirs(watchDir) {
  const doneDir = path.join(watchDir, "처리완료");
  const errDir = path.join(watchDir, "오류");
  fs.mkdirSync(watchDir, { recursive: true });
  fs.mkdirSync(doneDir, { recursive: true });
  fs.mkdirSync(errDir, { recursive: true });
  return { doneDir, errDir };
}

function isTargetExcelFile(fileName) {
  if (!fileName) return false;
  const lower = fileName.toLowerCase();
  if (
    fileName.startsWith("~$") ||
    fileName.startsWith(".") ||
    lower.endsWith(".tmp") ||
    lower.endsWith(".crdownload") ||
    lower.endsWith(".part") ||
    lower.endsWith(".opdownload")
  ) {
    return false;
  }
  return ALLOWED_EXTS.has(path.extname(lower));
}

async function waitForFileReadableAndStable(filePath, retries = 14, delayMs = 400) {
  let prevSize = -1;
  for (let i = 0; i < retries; i++) {
    try {
      const st = fs.statSync(filePath);
      if (st.size > 0 && st.size === prevSize) {
        // Verify file is not exclusively locked for reading
        const fd = fs.openSync(filePath, "r");
        fs.closeSync(fd);
        return true;
      }
      prevSize = st.size;
    } catch {
      prevSize = -1;
    }
    await sleep(delayMs);
  }
  try {
    const fd = fs.openSync(filePath, "r");
    fs.closeSync(fd);
    return fs.statSync(filePath).size > 0;
  } catch {
    return false;
  }
}

/**
 * Edge PII Pre-Scrubbing for CSV files directly on clinic PC before HTTPS upload
 * (Drops 주민등록앞자리, 보험증번호, 피보험자, EMail, 우편번호, URL columns in RAM)
 */
function scrubCsvPiiOnEdge(buffer, fileName) {
  if (!fileName.toLowerCase().endsWith(".csv")) {
    return { buffer, edgeScrubbedCols: [] };
  }
  try {
    let text = new TextDecoder("utf-8").decode(buffer);
    if (
      !text.includes("이름") &&
      !text.includes("차트") &&
      !text.includes("환자") &&
      !text.includes("예약")
    ) {
      text = new TextDecoder("euc-kr").decode(buffer);
    }
    const lines = text.split(/\r?\n/);
    if (lines.length < 2) return { buffer, edgeScrubbedCols: [] };

    const splitCsvLine = (line) => {
      const out = [];
      let cur = "";
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQuotes && line[i + 1] === '"') {
            cur += '"';
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (ch === "," && !inQuotes) {
          out.push(cur);
          cur = "";
        } else {
          cur += ch;
        }
      }
      out.push(cur);
      return out;
    };

    const escapeCsvCell = (cell) => {
      const s = String(cell ?? "");
      if (s.includes(",") || s.includes('"') || s.includes("\n")) {
        return `"${s.replace(/"/g, '""')}"`;
      }
      return s;
    };

    const headerCells = splitCsvLine(lines[0]);
    const dropIdx = new Set();
    const droppedNames = [];
    headerCells.forEach((h, i) => {
      const norm = String(h || "")
        .toLowerCase()
        .replace(/[\s\(\)\[\]\{\}\/_\-·.,:]+/g, "")
        .trim();
      if (DROP_PII_HEADERS.has(norm)) {
        dropIdx.add(i);
        droppedNames.push(h.trim());
      }
    });

    if (dropIdx.size === 0) return { buffer, edgeScrubbedCols: [] };

    const cleanedLines = lines.map((line) => {
      if (!line.trim()) return line;
      const cols = splitCsvLine(line);
      return cols
        .filter((_, idx) => !dropIdx.has(idx))
        .map(escapeCsvCell)
        .join(",");
    });

    return {
      buffer: Buffer.from("\uFEFF" + cleanedLines.join("\r\n"), "utf8"),
      edgeScrubbedCols: droppedNames,
    };
  } catch {
    return { buffer, edgeScrubbedCols: [] };
  }
}

// ============================================================================
// Windows Helpers (Tray Host, Browser Cockpit, Telemetry, OKChart UIA)
// ============================================================================
const pendingTrayToasts = [];
let trayChildProcess = null;

function enqueueTrayNotification(title, message, kind = "info") {
  pendingTrayToasts.push({
    id: crypto.randomBytes(4).toString("hex"),
    title: String(title || "아지트").slice(0, 60),
    message: String(message || "").slice(0, 200),
    kind,
    at: Date.now(),
  });
  if (pendingTrayToasts.length > 10) pendingTrayToasts.shift();
}

function launchPersistentTrayHost() {
  if (process.platform !== "win32") return;
  const trayScript = path.join(__dirname, "azit-tray.ps1");
  const icoPath = path.join(ASSETS_DIR, "azit-icon.ico");
  if (!fs.existsSync(trayScript)) return;
  try {
    trayChildProcess = spawn(
      "powershell.exe",
      [
        "-NoProfile",
        "-STA",
        "-WindowStyle",
        "Hidden",
        "-ExecutionPolicy",
        "Bypass",
        "-File",
        trayScript,
        "-Port",
        String(STATUS_PORT),
        "-ParentPid",
        String(process.pid),
        "-Token",
        LOCAL_CSRF_TOKEN,
        "-IconPath",
        icoPath,
      ],
      { detached: true, stdio: "ignore", windowsHide: true }
    );
    trayChildProcess.unref();
  } catch (err) {
    console.error("[아지트 PC] 트레이 실행 오류:", err?.message || err);
  }
}

function openExternalUrl(targetUrl) {
  if (process.platform !== "win32") return;
  execFile("cmd.exe", ["/c", "start", "", targetUrl], { windowsHide: true }, () => {});
}

function openFolderInExplorer(dirPath) {
  if (process.platform !== "win32") return;
  try {
    fs.mkdirSync(dirPath, { recursive: true });
  } catch {}
  execFile("explorer.exe", [dirPath], () => {});
}

function openCockpitAppWindow() {
  if (process.platform !== "win32") {
    console.log(`[아지트 PC] 조종석 주소: ${COCKPIT_URL}`);
    return;
  }

  const profileDir = path.join(
    process.env.LOCALAPPDATA || os.tmpdir(),
    "AzitHelper",
    "browser-profile"
  );
  try {
    fs.mkdirSync(profileDir, { recursive: true });
  } catch {}

  const browserCandidates = [
    path.join(
      process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)",
      "Microsoft\\Edge\\Application\\msedge.exe"
    ),
    path.join(
      process.env["ProgramFiles"] || "C:\\Program Files",
      "Microsoft\\Edge\\Application\\msedge.exe"
    ),
    path.join(
      process.env["ProgramFiles"] || "C:\\Program Files",
      "Google\\Chrome\\Application\\chrome.exe"
    ),
    path.join(
      process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)",
      "Google\\Chrome\\Application\\chrome.exe"
    ),
  ];

  const found = browserCandidates.find((p) => fs.existsSync(p));
  if (found) {
    try {
      const child = spawn(
        found,
        [
          `--app=${COCKPIT_URL}`,
          `--user-data-dir=${profileDir}`,
          "--window-size=540,840",
        ],
        { detached: true, stdio: "ignore", windowsHide: false }
      );
      child.unref();
      return;
    } catch {}
  }
  openExternalUrl(COCKPIT_URL);
}

function setWindowsStartup(enable) {
  if (process.platform !== "win32") return Promise.resolve({ ok: false, enabled: false });
  const lnkPath = getStartupShortcutPath();
  const legacyLnkPath = path.join(getStartupDir(), LEGACY_STARTUP_LNK_NAME);

  // Clean up legacy Barun Desk startup shortcut if present
  try {
    if (fs.existsSync(legacyLnkPath)) fs.unlinkSync(legacyLnkPath);
  } catch {}

  if (!enable) {
    try {
      if (fs.existsSync(lnkPath)) fs.unlinkSync(lnkPath);
    } catch {}
    return Promise.resolve({ ok: true, enabled: false });
  }

  const bootPs = path.join(__dirname, "azit-boot.ps1");
  const icoPath = path.join(ASSETS_DIR, "azit-icon.ico");
  const safeLnk = lnkPath.replace(/'/g, "''");
  const safeBoot = bootPs.replace(/'/g, "''");
  const safeDir = __dirname.replace(/'/g, "''");
  const safeIco = icoPath.replace(/'/g, "''");

  const ps = `
    $ws = New-Object -ComObject WScript.Shell
    $s = $ws.CreateShortcut('${safeLnk}')
    $s.TargetPath = 'powershell.exe'
    $s.Arguments = '-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "${safeBoot}" -Background'
    $s.WorkingDirectory = '${safeDir}'
    if (Test-Path '${safeIco}') { $s.IconLocation = '${safeIco},0' }
    $s.Description = '아지트 — 한의원 오케이차트 자동 연결'
    $s.Save()
  `;

  return new Promise((resolve) => {
    execFile(
      "powershell.exe",
      ["-NoProfile", "-WindowStyle", "Hidden", "-Command", ps],
      { windowsHide: true },
      (err) => {
        resolve({ ok: !err, enabled: fs.existsSync(lnkPath), error: err?.message });
      }
    );
  });
}

/**
 * Probe Windows PC telemetry (OKChart running?, Screen locked?, Idle seconds)
 */
function probeWindowsClinicState() {
  if (process.platform !== "win32") {
    return Promise.resolve({ okchartRunning: false, sessionLocked: false, idleSeconds: 0 });
  }
  const scriptPath = path.join(__dirname, "okchart-assist.ps1");
  if (!fs.existsSync(scriptPath)) {
    return Promise.resolve({ okchartRunning: false, sessionLocked: false, idleSeconds: 0 });
  }
  return new Promise((resolve) => {
    execFile(
      "powershell.exe",
      [
        "-NoProfile",
        "-WindowStyle",
        "Hidden",
        "-ExecutionPolicy",
        "Bypass",
        "-File",
        scriptPath,
        "-Mode",
        "probe",
      ],
      { timeout: 6000, windowsHide: true, encoding: "utf8" },
      (err, stdout) => {
        if (err) {
          resolve({ okchartRunning: false, sessionLocked: false, idleSeconds: 0 });
          return;
        }
        try {
          const parsed = JSON.parse(String(stdout || "").trim());
          resolve({
            okchartRunning: Boolean(parsed.okchartRunning),
            sessionLocked: Boolean(parsed.sessionLocked),
            idleSeconds: Number(parsed.idleSeconds || 0),
          });
        } catch {
          resolve({ okchartRunning: false, sessionLocked: false, idleSeconds: 0 });
        }
      }
    );
  });
}

function runOkchartAssistScript(mode, cfg, extraArgs = []) {
  if (process.platform !== "win32") {
    return Promise.resolve({ ok: false, code: "not_windows", message: "Windows PC에서만 지원됩니다." });
  }
  const scriptPath = path.join(__dirname, "okchart-assist.ps1");
  if (!fs.existsSync(scriptPath)) {
    return Promise.resolve({
      ok: false,
      code: "missing_script",
      message: "오케이차트 도우미 모듈이 설치되어 있지 않습니다.",
    });
  }

  const args = [
    "-NoProfile",
    "-STA",
    "-WindowStyle",
    "Hidden",
    "-ExecutionPolicy",
    "Bypass",
    "-File",
    scriptPath,
    "-Mode",
    mode,
    "-WatchDir",
    cfg.watchDir,
    "-IdleGuardSec",
    String(cfg.okchartAssist?.idleGuardSeconds || 10),
  ];
  if (cfg.okchartAssist?.buttonName) {
    args.push("-ButtonName", cfg.okchartAssist.buttonName);
  }
  args.push(...extraArgs);

  return new Promise((resolve) => {
    execFile(
      "powershell.exe",
      args,
      { timeout: 28000, windowsHide: true, encoding: "utf8" },
      (err, stdout, stderr) => {
        const rawOut = String(stdout || "").trim();
        const jsonLine = rawOut
          .split(/\r?\n/)
          .reverse()
          .find((l) => l.trim().startsWith("{"));
        if (jsonLine) {
          try {
            resolve(JSON.parse(jsonLine));
            return;
          } catch {}
        }
        resolve({
          ok: false,
          code: err ? "exec_error" : "unknown",
          message: stderr?.trim() || err?.message || "오케이차트 도우미 응답 확인 실패",
        });
      }
    );
  });
}

// ============================================================================
// Azit Cloud Server API Client
// ============================================================================
async function pingAzitServer(cfg) {
  if (!cfg.syncToken) {
    return { ok: false, status: 0, error: "연동 토큰이 설정되지 않았습니다." };
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(`${cfg.serverUrl}/api/happycall/agent-sync`, {
      method: "GET",
      headers: { Authorization: `Bearer ${cfg.syncToken}` },
      signal: controller.signal,
    });
    clearTimeout(timer);
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok && Boolean(data.ok), status: res.status, data, error: data.error };
  } catch (err) {
    return { ok: false, status: 0, error: err?.message || "서버 연결 실패" };
  }
}

async function sendHeartbeatToAzit(cfg, telemetry, acks) {
  if (!cfg.syncToken) return { ok: false, commands: [], pollHintMs: 15000 };
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    const res = await fetch(`${cfg.serverUrl}/api/happycall/agent-sync`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.syncToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        mode: "heartbeat",
        agentVersion: AGENT_VERSION,
        pcLabel: `${os.hostname()} (아지트)`,
        osInfo: `Windows ${os.release()}`,
        emrMode: cfg.emrMode || (cfg.sigma?.enabled ? "dual" : "okchart"),
        okchartRunning: Boolean(telemetry.okchartRunning),
        okchartAssistEnabled: Boolean(cfg.okchartAssist?.enabled),
        sigmaReachable: Boolean(telemetry.sigmaReachable),
        sigmaEnabled: Boolean(cfg.sigma?.enabled),
        sessionLocked: Boolean(telemetry.sessionLocked),
        idleSeconds: Number(telemetry.idleSeconds || 0),
        syncing: Boolean(telemetry.syncing),
        watchFolderName: path.basename(cfg.watchDir || "아지트"),
        watchDownloadsEnabled: Boolean(cfg.watchDownloads),
        noSleepEnabled: Boolean(cfg.noSleepEnabled),
        acks,
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      return { ok: false, commands: [], pollHintMs: 15000, error: data.error || `HTTP ${res.status}` };
    }
    return {
      ok: true,
      commands: Array.isArray(data.commands) ? data.commands : [],
      pollHintMs: Math.max(3000, Math.min(60000, Number(data.pollHintMs || 15000))),
    };
  } catch (err) {
    return { ok: false, commands: [], pollHintMs: 15000, error: err?.message };
  }
}

async function uploadExcelBufferToAzit(cfg, fileName, buffer) {
  const { buffer: cleanBuf, edgeScrubbedCols } = scrubCsvPiiOnEdge(buffer, fileName);
  const form = new FormData();
  const blob = new Blob([cleanBuf], { type: "application/octet-stream" });
  form.append("file", blob, fileName);
  form.append("source", cfg.sourceLabel);

  const res = await fetch(`${cfg.serverUrl}/api/happycall/agent-sync`, {
    method: "POST",
    headers: { Authorization: `Bearer ${cfg.syncToken}` },
    body: form,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(data.error || `HTTP ${res.status} 동기화 실패`);
  }
  return { ...data, edgeScrubbedCols };
}

async function uploadStructuredToAzit(cfg, payload) {
  const res = await fetch(`${cfg.serverUrl}/api/happycall/agent-sync`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cfg.syncToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(data.error || `HTTP ${res.status} 동기화 전송 실패`);
  }
  return data;
}

// ============================================================================
// Sigma EMR Local API Client (Secondary / Dual-Mode Clinics)
// ============================================================================
function callSigmaRaw(serverUrl, apiKey, targetPath, timeoutMs = 6000) {
  return new Promise((resolve, reject) => {
    try {
      const base = validateSigmaLanUrl(serverUrl);
      const parsed = new URL(base + targetPath);
      const headers = { Accept: "application/json" };
      if (apiKey) headers["Authorization"] = `Bearer ${apiKey.trim()}`;

      const transport = parsed.protocol === "http:" ? http : https;
      const req = transport.request(
        {
          hostname: parsed.hostname,
          port: parsed.port || (parsed.protocol === "http:" ? 80 : 443),
          path: parsed.pathname + parsed.search,
          method: "GET",
          agent: parsed.protocol === "https:" ? sigmaHttpsAgent : undefined,
          headers,
          timeout: timeoutMs,
        },
        (res) => {
          let body = "";
          res.on("data", (chunk) => {
            body += chunk;
          });
          res.on("end", () => {
            try {
              resolve({ statusCode: res.statusCode, data: JSON.parse(body), headers: res.headers });
            } catch {
              resolve({ statusCode: res.statusCode, raw: body, headers: res.headers });
            }
          });
        }
      );

      req.on("error", (err) => reject(err));
      req.on("timeout", () => {
        req.destroy();
        reject(new Error("시그마 EMR 응답 시간 초과"));
      });
      req.end();
    } catch (err) {
      reject(err);
    }
  });
}

async function callSigmaSafe(serverUrl, apiKey, targetPath, retries = 2) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const resp = await callSigmaRaw(serverUrl, apiKey, targetPath);
    if (resp.statusCode === 429 && attempt < retries) {
      const waitSec = Number(resp.headers?.["retry-after"]) || 1;
      await sleep(Math.min(waitSec * 1000, 3000) + 150);
      continue;
    }
    return resp;
  }
  return { statusCode: 429, data: null };
}

async function probeSigmaEmr(serverUrl, apiKey) {
  const result = { reachable: false, authenticated: false, serverUrl, message: "" };
  try {
    const guide = await callSigmaRaw(serverUrl, "", "/external/v1/guide", 2200);
    if (guide.statusCode === 200) result.reachable = true;
  } catch {
    result.message = "미감지 (오케이차트 기본 모드)";
    return result;
  }
  if (!apiKey) {
    result.message = "시그마 서버 감지됨 (키 입력 필요)";
    return result;
  }
  try {
    const test = await callSigmaSafe(serverUrl, apiKey, "/external/v2/patient?limit=1");
    if (test.statusCode === 200) {
      result.authenticated = true;
      result.message = "시그마 EMR 연결됨";
    } else {
      result.message = `시그마 인증 실패 (${test.statusCode})`;
    }
  } catch (err) {
    result.message = err?.message || "시그마 확인 실패";
  }
  return result;
}

async function syncFromSigmaEmr(cfg, options = {}) {
  if (!cfg.syncToken) throw new Error("먼저 아지트 연동 토큰을 연결해 주세요.");
  if (!cfg.sigma?.serverUrl || !cfg.sigma?.apiKey) {
    throw new Error("시그마 EMR 주소 또는 API 키가 설정되지 않았습니다.");
  }

  const scope = options.scope || "days";
  const lookbackDays = Number(options.lookbackDays || cfg.sigma.lookbackDays || 14);
  const futureDays = Number(cfg.sigma.futureReservationDays || 14);

  const patientsMap = new Map();
  const reservationsMap = new Map();
  const phoneCache = new Map();

  async function resolvePhone(patientUuid, fallbackPhone) {
    const cleaned = String(fallbackPhone || "").replace(/[^0-9-]/g, "").trim();
    if (cleaned) return cleaned;
    if (!patientUuid) return "";
    if (phoneCache.has(patientUuid)) return phoneCache.get(patientUuid);
    try {
      const resp = await callSigmaSafe(
        cfg.sigma.serverUrl,
        cfg.sigma.apiKey,
        `/external/v2/patient/${encodeURIComponent(patientUuid)}`
      );
      await sleep(100);
      const found = String(resp.data?.patient_phone || "").replace(/[^0-9-]/g, "").trim();
      phoneCache.set(patientUuid, found);
      return found;
    } catch {
      phoneCache.set(patientUuid, "");
      return "";
    }
  }

  if (scope === "patients_all") {
    let cursor = null;
    let pages = 0;
    while (pages < 4) {
      const qs = cursor
        ? `/external/v2/patient?limit=50&cursor=${encodeURIComponent(cursor)}`
        : `/external/v2/patient?limit=50`;
      const resp = await callSigmaSafe(cfg.sigma.serverUrl, cfg.sigma.apiKey, qs);
      if (resp.statusCode !== 200 || !Array.isArray(resp.data?.results)) break;
      for (const p of resp.data.results) {
        const chartNo = String(p.patient_id || p.chart_number || "").trim();
        const name = String(p.patient_name || "").trim();
        const lastVisit = String(p.last_visit_date || "").slice(0, 10);
        if (!name && !chartNo) continue;
        if (lastVisit) {
          patientsMap.set(`${chartNo}|${lastVisit}`, {
            name: name || `환자(${chartNo})`,
            chart_no: chartNo || name,
            phone: String(p.patient_phone || "").replace(/[^0-9-]/g, "").trim(),
            last_visit_date: lastVisit,
          });
        }
        if (p.next_reservation_dt) {
          const rDate = String(p.next_reservation_dt).slice(0, 10);
          reservationsMap.set(`${chartNo}|${rDate}`, {
            chart_no: chartNo,
            name,
            phone: String(p.patient_phone || "").replace(/[^0-9-]/g, "").trim(),
            reserved_date: rDate,
          });
        }
      }
      pages++;
      if (!resp.data?.pagination?.has_next || !resp.data?.pagination?.next_cursor) break;
      cursor = resp.data.pagination.next_cursor;
      await sleep(140);
    }
  } else {
    for (let offset = 0; offset < lookbackDays; offset++) {
      const targetDate = getKstDateString(-offset);
      const dailyResp = await callSigmaSafe(
        cfg.sigma.serverUrl,
        cfg.sigma.apiKey,
        `/external/v1/daily-patient-statuses?target_date=${targetDate}`
      );
      await sleep(110);
      if (dailyResp.statusCode !== 200 || !dailyResp.data) continue;
      const d = dailyResp.data;
      const visited = [
        ...(d.waiting_patients || []),
        ...(d.treatment_patients || []),
        ...(d.complete_patients || []),
      ];
      for (const v of visited) {
        const chartNo = String(v.chart_number || v.patient_id || "").trim();
        const name = String(v.patient_name || "").trim();
        const vDate = String(v.visit_date || targetDate).slice(0, 10);
        if (!name && !chartNo) continue;
        const phone = await resolvePhone(v.patient_uuid, v.patient_phone);
        patientsMap.set(`${chartNo || name}|${vDate}`, {
          name: name || `환자(${chartNo})`,
          chart_no: chartNo || name,
          phone,
          last_visit_date: vDate,
        });
      }
      if (offset === 0) {
        for (const rp of d.reservation_patients || []) {
          const chartNo = String(rp.chart_number || rp.patient_id || "").trim();
          const name = String(rp.patient_name || "").trim();
          if (!name && !chartNo) continue;
          const phone = await resolvePhone(rp.patient_uuid, rp.patient_phone);
          reservationsMap.set(`${chartNo || name}|${targetDate}`, {
            chart_no: chartNo,
            name,
            phone,
            reserved_date: targetDate,
          });
        }
      }
    }
  }

  const fromDate = getKstDateString(0);
  const toDate = getKstDateString(futureDays);
  try {
    const resvResp = await callSigmaSafe(
      cfg.sigma.serverUrl,
      cfg.sigma.apiKey,
      `/external/v2/reservations?from_date=${fromDate}&to_date=${toDate}&limit=200`
    );
    if (resvResp.statusCode === 200 && Array.isArray(resvResp.data?.results)) {
      for (const r of resvResp.data.results) {
        if (String(r.reservation_status || "").includes("취소")) continue;
        const rDate = String(r.reservation_date || r.reservation_dt || "").slice(0, 10);
        if (!rDate) continue;
        const chartNo = String(r.chart_number || r.patient_id || "").trim();
        const name = String(r.patient_name || "").trim();
        if (!name && !chartNo) continue;
        reservationsMap.set(`${chartNo || name}|${rDate}`, {
          chart_no: chartNo,
          name,
          phone: String(r.patient_phone || "").replace(/[^0-9-]/g, "").trim(),
          reserved_date: rDate,
        });
      }
    }
  } catch {}

  const patients = Array.from(patientsMap.values());
  const reservations = Array.from(reservationsMap.values());
  const label =
    scope === "patients_all"
      ? `시그마_전체환자동기화_${fromDate}`
      : `시그마_최근${lookbackDays}일_${fromDate}`;

  const serverRes = await uploadStructuredToAzit(cfg, {
    mode: "sigma_sync",
    detectedEmr: "시그마차트 (API)",
    source: cfg.sourceLabel,
    fileName: label,
    patients,
    reservations,
  });

  return {
    ...serverRes,
    patientsCount: patients.length,
    reservationsCount: reservations.length,
    label,
  };
}

function tryImportFromDownloads() {
  const dlDir = getDownloadsDir();
  for (const name of ["azit-config.json", "barun-desk-config.json"]) {
    const candidate = path.join(dlDir, name);
    if (fs.existsSync(candidate)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(candidate, "utf8").replace(/^\uFEFF/, ""));
        if (parsed.syncToken) {
          // Clean up plaintext token file from Downloads after importing
          try {
            fs.unlinkSync(candidate);
          } catch {}
          return parsed;
        }
      } catch {}
    }
  }
  return null;
}

// ============================================================================
// Luxury AZIT Mascot Cockpit HTML (OKChart-First + CSRF Protected)
// ============================================================================
function renderCockpitHtml() {
  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>아지트 — 한의원 오케이차트 자동 연결</title>
  <link rel="icon" type="image/x-icon" href="/favicon.ico" />
  <style>
    :root {
      --bg: #021810;
      --card: #06291D;
      --card-hi: #0A3727;
      --border: rgba(52, 211, 153, 0.2);
      --emerald: #10B981;
      --mint: #4ADE80;
      --mint-soft: #A7F3D0;
      --gold: #FBBF24;
      --text: #F0FDF4;
      --muted: #94A3B8;
      --rose: #FB7185;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0; padding: 16px;
      background: radial-gradient(circle at top right, #083B28 0%, var(--bg) 64%);
      color: var(--text);
      font-family: 'Malgun Gothic', 'Apple SD Gothic Neo', -apple-system, sans-serif;
      min-height: 100vh;
    }
    .wrap { max-width: 500px; margin: 0 auto; display: flex; flex-direction: column; gap: 12px; }
    .header {
      display: flex; align-items: center; justify-content: space-between;
      padding: 14px 16px; border-radius: 20px;
      background: linear-gradient(135deg, rgba(16,185,129,0.2), rgba(6,41,29,0.95));
      border: 1px solid rgba(74, 222, 128, 0.32);
      box-shadow: 0 12px 30px rgba(0, 0, 0, 0.35);
    }
    .brand { display: flex; align-items: center; gap: 12px; }
    .mascot-logo {
      width: 48px; height: 48px; border-radius: 14px; overflow: hidden;
      border: 1.5px solid rgba(74, 222, 128, 0.45);
      box-shadow: 0 0 22px rgba(16, 185, 129, 0.32);
      background: #EFECE6; flex-shrink: 0;
    }
    .mascot-logo img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .title { font-size: 18px; font-weight: 900; letter-spacing: -0.3px; }
    .sub { font-size: 11px; color: var(--mint-soft); opacity: 0.9; margin-top: 2px; }
    .pill {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 6px 11px; border-radius: 999px; font-size: 11px; font-weight: 800;
      border: 1px solid rgba(74, 222, 128, 0.4); background: rgba(16, 185, 129, 0.18); color: #86EFAC;
      white-space: nowrap;
    }
    .pill.warn { border-color: rgba(251, 191, 36, 0.45); background: rgba(251, 191, 36, 0.14); color: #FDE68A; }
    .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--mint); box-shadow: 0 0 8px var(--mint); animation: pulse 1.8s infinite; }
    .pill.warn .dot { background: var(--gold); box-shadow: 0 0 8px var(--gold); }
    @keyframes pulse { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.45; transform: scale(0.82); } }

    .card {
      background: var(--card); border: 1px solid var(--border);
      border-radius: 18px; padding: 14px 16px;
      box-shadow: 0 8px 20px rgba(0, 0, 0, 0.22);
    }
    .status-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .stat-box {
      background: rgba(2, 24, 16, 0.58); border: 1px solid rgba(255,255,255,0.07);
      border-radius: 14px; padding: 10px 12px;
    }
    .stat-label { font-size: 10px; color: var(--muted); font-weight: 700; margin-bottom: 4px; }
    .stat-val { font-size: 12px; font-weight: 800; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .stat-val.ok { color: #6EE7B7; }
    .stat-val.off { color: #CBD5E1; }
    .stat-val.err { color: #FDA4AF; }
    .stat-val.gold { color: #FDE68A; }

    .primary-cta {
      width: 100%; border: none; cursor: pointer;
      padding: 15px 18px; border-radius: 16px;
      background: linear-gradient(135deg, #34D399 0%, #10B981 55%, #059669 100%);
      color: #022C22; font-size: 15px; font-weight: 900; letter-spacing: -0.2px;
      display: flex; align-items: center; justify-content: center; gap: 8px;
      box-shadow: 0 10px 26px rgba(16, 185, 129, 0.36);
      transition: transform 0.12s ease, filter 0.15s ease;
    }
    .primary-cta:hover { filter: brightness(1.07); transform: translateY(-1px); }
    .primary-cta:disabled { opacity: 0.6; cursor: wait; }

    .action-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .act-btn {
      border: 1px solid rgba(255,255,255,0.1); background: var(--card-hi);
      color: #F0FDF4; border-radius: 14px; padding: 11px 10px;
      font-size: 12px; font-weight: 800; cursor: pointer;
      display: flex; align-items: center; justify-content: center; gap: 6px;
      transition: background 0.15s ease, border-color 0.15s ease;
    }
    .act-btn:hover { background: #0E4A35; border-color: rgba(74, 222, 128, 0.45); }
    .act-btn.on { border-color: rgba(74, 222, 128, 0.5); background: rgba(16, 185, 129, 0.22); color: #86EFAC; }

    .toast {
      display: none; padding: 11px 14px; border-radius: 12px; font-size: 12px; font-weight: 700; line-height: 1.45;
      background: rgba(16, 185, 129, 0.22); border: 1px solid rgba(74, 222, 128, 0.5); color: #D1FAE5;
    }
    .toast.err { background: rgba(244, 63, 94, 0.2); border-color: rgba(251, 113, 133, 0.5); color: #FFE4E6; }

    .section-title {
      font-size: 12px; font-weight: 900; color: var(--mint-soft);
      display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px;
    }
    .log-list { display: flex; flex-direction: column; gap: 7px; max-height: 185px; overflow-y: auto; }
    .log-item {
      padding: 9px 11px; border-radius: 12px; background: rgba(2, 24, 16, 0.65);
      border: 1px solid rgba(255,255,255,0.06);
    }
    .log-top { display: flex; justify-content: space-between; font-size: 11px; font-weight: 800; }
    .log-top.ok { color: #6EE7B7; }
    .log-top.err { color: #FDA4AF; }
    .log-time { color: var(--muted); font-weight: 400; font-size: 10px; }
    .log-desc { font-size: 11px; color: #CBD5E1; margin-top: 3px; line-height: 1.4; }

    .settings-panel { display: none; flex-direction: column; gap: 10px; }
    .settings-panel.open { display: flex; }
    .field label { display: block; font-size: 11px; font-weight: 700; color: var(--mint-soft); margin-bottom: 4px; }
    .field input {
      width: 100%; padding: 9px 11px; border-radius: 10px;
      background: rgba(2, 24, 16, 0.85); border: 1px solid rgba(255,255,255,0.14);
      color: #fff; font-size: 12px; outline: none;
    }
    .field input:focus { border-color: var(--mint); }
    .row { display: flex; gap: 6px; align-items: center; }
    .mini-btn {
      padding: 6px 10px; border-radius: 10px; cursor: pointer;
      background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.14);
      color: #D1FAE5; font-size: 11px; font-weight: 800;
    }
    .mini-btn:hover { background: rgba(16,185,129,0.22); border-color: rgba(74,222,128,0.5); }
    .toggle-row {
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
      padding: 10px 12px; border-radius: 12px; background: rgba(2, 24, 16, 0.55);
      border: 1px solid rgba(255,255,255,0.08); font-size: 12px; font-weight: 800;
    }
    .toggle-sub { font-size: 10px; color: var(--muted); font-weight: 400; margin-top: 2px; }
    .guide-tabs { display: flex; gap: 6px; margin-bottom: 8px; }
    .guide-tab {
      flex: 1; padding: 7px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.1);
      background: rgba(255,255,255,0.04); color: #CBD5E1; font-size: 11px; font-weight: 800; cursor: pointer;
    }
    .guide-tab.active { background: rgba(16,185,129,0.22); border-color: rgba(74,222,128,0.5); color: #86EFAC; }
    .guide-body { font-size: 11.5px; line-height: 1.65; color: #D1FAE5; background: rgba(2,24,16,0.55); padding: 10px 12px; border-radius: 12px; }
    .guide-body b { color: #4ADE80; }

    .footer {
      display: flex; justify-content: space-between; align-items: center;
      font-size: 11px; color: var(--muted); padding: 2px 4px 8px;
    }
    .link-btn {
      background: none; border: none; color: #94A3B8; font-size: 11px; cursor: pointer;
      text-decoration: underline; padding: 4px;
    }
    .link-btn.danger:hover { color: #FDA4AF; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="header">
      <div class="brand">
        <div class="mascot-logo">
          <img src="/azit-mascot.png" alt="아지트" />
        </div>
        <div>
          <div class="title">아지트</div>
          <div class="sub" id="clinicLabel">한의원 연결 확인 중...</div>
        </div>
      </div>
      <div class="pill" id="statusPill"><span class="dot"></span><span id="statusText">작동 중</span></div>
    </div>

    <div class="toast" id="toastBox"></div>

    <div class="card">
      <div class="status-grid">
        <div class="stat-box">
          <div class="stat-label">📱 휴대폰 원격 연결</div>
          <div class="stat-val" id="azitStat">확인 중...</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">🩺 오케이차트 상태</div>
          <div class="stat-val" id="okchartStat">확인 중...</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">📂 자동 감시 폴더</div>
          <div class="stat-val ok" id="folderStat">바탕화면\\아지트</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">📅 예약자 자동 제외</div>
          <div class="stat-val ok" id="resvStat">0명 활성</div>
        </div>
      </div>
    </div>

    <div class="card">
      <button class="primary-cta" id="syncNowBtn" onclick="runSyncNow()">
        <span id="syncBtnLabel">지금 바로 오케이차트 동기화</span>
      </button>
    </div>

    <div class="action-grid">
      <button class="act-btn" onclick="openWeb()">📱 아지트 웹 열기</button>
      <button class="act-btn" onclick="openFolder()">📂 바탕화면 [아지트] 열기</button>
      <button class="act-btn" id="startupBtn" onclick="toggleStartup()">⚡ 시작시 자동실행: 확인중</button>
      <button class="act-btn" onclick="toggleSettings()">⚙️ 연결 · 자동저장 설정</button>
    </div>

    <div class="card settings-panel" id="settingsPanel">
      <div class="section-title">
        <span>⚙️ 오케이차트 · 원격 연결 설정</span>
        <div class="row">
          <button class="mini-btn" onclick="learnOkchartButton()">🎯 오케이차트 버튼 학습 (3초)</button>
          <button class="mini-btn" onclick="importDownloads()">📥 설정 불러오기</button>
        </div>
      </div>

      <div class="toggle-row">
        <div>
          <div>📂 다운로드 폴더 스마트 감지</div>
          <div class="toggle-sub">오케이차트 엑셀을 다운로드에 저장해도 1초 만에 자동 수집 (통장·급여 제외)</div>
        </div>
        <input id="inpWatchDownloads" type="checkbox" style="width:18px;height:18px;accent-color:#10B981;" />
      </div>

      <div class="toggle-row">
        <div>
          <div>🤖 2단계: 오케이차트 [엑셀 저장] 자동 클릭 도우미</div>
          <div class="toggle-sub">휴대폰 요청 시 직원이 마우스를 안 쓰는 틈에 직접 버튼 클릭 (ESC 취소 가능)</div>
        </div>
        <input id="inpOkAssist" type="checkbox" style="width:18px;height:18px;accent-color:#10B981;" />
      </div>

      <div class="field">
        <label>오케이차트 엑셀 저장 버튼 이름 (비우면 자동 탐색 · 위 [버튼 학습]으로 확인)</label>
        <input id="inpOkButtonName" placeholder="예: 엑셀저장 또는 엑셀변환 (비워두면 자동)" />
      </div>

      <div class="toggle-row">
        <div>
          <div>🔋 진료시간(08:30~20:00) 컴퓨터 절전 방지</div>
          <div class="toggle-sub">모니터는 꺼져도 본체가 잠들지 않아 휴대폰 원격 연결 유지</div>
        </div>
        <input id="inpNoSleep" type="checkbox" style="width:18px;height:18px;accent-color:#10B981;" />
      </div>

      <div class="field">
        <label>감시 폴더 경로</label>
        <input id="inpWatchDir" />
      </div>

      <div class="field">
        <label>아지트 서버 주소</label>
        <input id="inpServerUrl" placeholder="https://wealthywei.vercel.app" />
      </div>
      <div class="field">
        <label>한의원 전용 연동 열쇠 (웹에서 자동 발급됨)</label>
        <input id="inpToken" type="password" placeholder="azit_pc_..." />
      </div>

      <div class="toggle-row">
        <div>
          <div>🏥 시그마 차트 함께 사용 (선택)</div>
          <div class="toggle-sub">시그마 차트도 함께 쓰는 한의원만 켜세요</div>
        </div>
        <input id="inpSigmaEnabled" type="checkbox" style="width:18px;height:18px;accent-color:#10B981;" />
      </div>
      <div id="sigmaFields" style="display:none;flex-direction:column;gap:8px;">
        <div class="field">
          <label>시그마 차트 주소</label>
          <input id="inpSigmaUrl" placeholder="https://192.168.45.146:57443" />
        </div>
        <div class="field">
          <label>시그마 연동 키</label>
          <input id="inpSigmaKey" type="password" placeholder="sigma_..." />
        </div>
      </div>

      <button class="primary-cta" style="padding:11px;font-size:13px;" onclick="saveSettings()">
        ✅ 설정 저장 & 연결 확인
      </button>
    </div>

    <div class="card">
      <div class="section-title">
        <span>📋 최근 자동 동기화 · 원격 요청 기록</span>
        <span id="nextSyncInfo" style="font-size:10px;color:#94A3B8;font-weight:400;"></span>
      </div>
      <div class="log-list" id="logList">
        <div style="text-align:center;color:#64748B;font-size:11px;padding:16px 0;">
          기록을 불러오는 중입니다...
        </div>
      </div>
    </div>

    <div class="card">
      <div class="section-title"><span>💡 오케이차트 초간단 사용법</span></div>
      <div class="guide-tabs">
        <button class="guide-tab active" id="tabOk" onclick="showGuide('ok')">🩺 오케이차트 (추천)</button>
        <button class="guide-tab" id="tabRemote" onclick="showGuide('remote')">📱 휴대폰 원격 수집</button>
      </div>
      <div class="guide-body" id="guideBody"></div>
    </div>

    <div class="footer">
      <span>창을 닫아도 시계 옆 아지트 아이콘에서 계속 켜져 있습니다.</span>
      <button class="link-btn danger" onclick="shutdownApp()">완전 종료</button>
    </div>
  </div>

  <script>
    const CSRF_TOKEN = ${JSON.stringify(LOCAL_CSRF_TOKEN)};
    let lastState = null;

    const GUIDES = {
      ok: '<b>1)</b> 오케이차트에서 <b>[엑셀 저장]</b>을 누를 때 바탕화면 <b>[아지트]</b> 폴더(또는 다운로드 폴더)에 저장하세요.<br><b>2)</b> 저장 즉시 <b>1초 만에</b> 민감한 개인정보(주민번호·보험증번호 등)는 보호 처리되고 아지트로 올라갑니다.<br><b>3)</b> 파일명에 <b>"예약"</b>이 들어가면 이미 예약된 환자분은 해피콜에서 자동으로 빠집니다.',
      remote: '<b>1)</b> 밖에서 휴대폰으로 아지트에 들어가 <b>[지금 차트 최신화하기]</b>를 누르세요.<br><b>2)</b> 이 PC의 아지트가 3초 안에 받아 <b>1단계(최근 파일) → 2단계(오케이차트 자동 저장) → 3단계(데스크 알림)</b> 순서대로 처리합니다.<br><b>3)</b> 화면이 잠겨 있어도 직원이 저장만 누르면 휴대폰에 바로 완료 보고가 뜹니다.'
    };

    function apiFetch(url, opts = {}) {
      const headers = Object.assign({ 'X-Azit-Local-Token': CSRF_TOKEN }, opts.headers || {});
      return fetch(url, Object.assign({}, opts, { headers }));
    }

    function showToast(msg, isErr = false) {
      const el = document.getElementById('toastBox');
      el.textContent = msg;
      el.className = isErr ? 'toast err' : 'toast';
      el.style.display = 'block';
      clearTimeout(window.__toastTimer);
      window.__toastTimer = setTimeout(() => { el.style.display = 'none'; }, 5500);
    }

    function showGuide(kind) {
      document.getElementById('tabOk').className = kind === 'ok' ? 'guide-tab active' : 'guide-tab';
      document.getElementById('tabRemote').className = kind === 'remote' ? 'guide-tab active' : 'guide-tab';
      document.getElementById('guideBody').innerHTML = GUIDES[kind];
    }

    document.getElementById('inpSigmaEnabled').addEventListener('change', function(e) {
      document.getElementById('sigmaFields').style.display = e.target.checked ? 'flex' : 'none';
    });

    function toggleSettings() {
      const p = document.getElementById('settingsPanel');
      p.classList.toggle('open');
      if (p.classList.contains('open')) loadEditableConfig();
    }

    async function loadEditableConfig() {
      const res = await apiFetch('/api/config');
      const d = await res.json();
      document.getElementById('inpServerUrl').value = d.serverUrl || '';
      document.getElementById('inpToken').value = d.syncToken || '';
      document.getElementById('inpWatchDir').value = d.watchDir || '';
      document.getElementById('inpWatchDownloads').checked = d.watchDownloads !== false;
      document.getElementById('inpOkAssist').checked = Boolean(d.okchartAssist?.enabled);
      document.getElementById('inpOkButtonName').value = d.okchartAssist?.buttonName || '';
      document.getElementById('inpNoSleep').checked = Boolean(d.noSleepEnabled);
      document.getElementById('inpSigmaEnabled').checked = Boolean(d.sigma?.enabled);
      document.getElementById('sigmaFields').style.display = d.sigma?.enabled ? 'flex' : 'none';
      document.getElementById('inpSigmaUrl').value = d.sigma?.serverUrl || '';
      document.getElementById('inpSigmaKey').value = d.sigma?.apiKey || '';
    }

    async function saveSettings() {
      const sigmaOn = document.getElementById('inpSigmaEnabled').checked;
      const payload = {
        serverUrl: document.getElementById('inpServerUrl').value.trim(),
        syncToken: document.getElementById('inpToken').value.trim(),
        watchDir: document.getElementById('inpWatchDir').value.trim(),
        watchDownloads: document.getElementById('inpWatchDownloads').checked,
        noSleepEnabled: document.getElementById('inpNoSleep').checked,
        emrMode: sigmaOn ? 'dual' : 'okchart',
        okchartAssist: {
          enabled: document.getElementById('inpOkAssist').checked,
          buttonName: document.getElementById('inpOkButtonName').value.trim(),
        },
        sigma: {
          enabled: sigmaOn,
          serverUrl: document.getElementById('inpSigmaUrl').value.trim(),
          apiKey: document.getElementById('inpSigmaKey').value.trim(),
        }
      };
      const res = await apiFetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const d = await res.json();
      if (d.ok) {
        showToast('✅ 저장 완료! (' + (d.azitMessage || '아지트 정상 연결') + ')');
        document.getElementById('settingsPanel').classList.remove('open');
        refreshStatus();
      } else {
        showToast('❌ ' + (d.error || '저장 실패'), true);
      }
    }

    async function learnOkchartButton() {
      showToast('🎯 열려 있는 오케이차트 창에서 [엑셀 저장] 버튼을 찾는 중입니다...');
      const res = await apiFetch('/api/okchart-learn', { method: 'POST' });
      const d = await res.json();
      if (d.ok && d.detectedButton) {
        document.getElementById('inpOkButtonName').value = d.detectedButton;
        document.getElementById('inpOkAssist').checked = true;
        showToast('✅ 버튼 찾기 성공: [' + d.detectedButton + '] — 아래 [설정 저장]을 눌러 적용하세요!');
      } else {
        showToast('ℹ️ ' + (d.message || '오케이차트를 먼저 열고 환자 검색 화면에서 다시 눌러주세요.'), true);
      }
    }

    async function importDownloads() {
      const res = await apiFetch('/api/import-downloads', { method: 'POST' });
      const d = await res.json();
      if (d.ok) {
        showToast('✅ 다운로드 폴더의 설정을 불러와 안전하게 연결했습니다!');
        loadEditableConfig();
        refreshStatus();
      } else {
        showToast('ℹ️ ' + (d.error || '다운로드 폴더에 설정 파일이 없습니다.'), true);
      }
    }

    async function runSyncNow() {
      const btn = document.getElementById('syncNowBtn');
      const lbl = document.getElementById('syncBtnLabel');
      btn.disabled = true;
      lbl.textContent = '오케이차트 확인 및 동기화 중...';
      try {
        const res = await apiFetch('/api/sync-now', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ scope: '14' })
        });
        const d = await res.json();
        if (d.ok) showToast('✅ ' + d.summary);
        else showToast('❌ ' + (d.error || '동기화 실패'), true);
      } catch (e) {
        showToast('❌ 통신 오류: ' + e.message, true);
      } finally {
        btn.disabled = false;
        lbl.textContent = '지금 바로 오케이차트 동기화';
        refreshStatus();
      }
    }

    async function openWeb() { await apiFetch('/api/open-web', { method: 'POST' }); }
    async function openFolder() { await apiFetch('/api/open-folder', { method: 'POST' }); }

    async function toggleStartup() {
      const next = !(lastState && lastState.startupEnabled);
      const res = await apiFetch('/api/startup-toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enable: next })
      });
      const d = await res.json();
      showToast(d.enabled ? '⚡ PC를 켤 때마다 아지트가 자동 실행됩니다!' : '자동 실행이 꺼졌습니다.');
      refreshStatus();
    }

    async function shutdownApp() {
      if (!confirm('한의원 PC 아지트를 완전히 종료할까요?')) return;
      await apiFetch('/api/shutdown', { method: 'POST' }).catch(() => {});
      document.body.innerHTML = '<div style="text-align:center;padding:80px 20px;color:#A7F3D0;"><h2>아지트가 안전하게 종료되었습니다.</h2><p style="color:#94A3B8;font-size:13px;">다시 켜려면 바탕화면의 [아지트] 아이콘을 더블클릭하세요.</p></div>';
    }

    function escapeHtml(s) {
      return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
    }

    async function refreshStatus() {
      try {
        const res = await fetch('/api/status');
        const st = await res.json();
        lastState = st;

        document.getElementById('clinicLabel').textContent = st.azitConnected
          ? (st.clinicEmail + ' · 휴대폰 원격 대기 중')
          : '연결 설정 필요 (⚙️ 설정 버튼)';

        const pill = document.getElementById('statusPill');
        const stTxt = document.getElementById('statusText');
        if (st.syncing) {
          pill.className = 'pill warn'; stTxt.textContent = '수집 중';
        } else if (st.azitConnected) {
          pill.className = 'pill'; stTxt.textContent = '원격 연결됨';
        } else {
          pill.className = 'pill warn'; stTxt.textContent = '연결 필요';
        }

        const azitEl = document.getElementById('azitStat');
        azitEl.textContent = st.azitConnected ? '🟢 실시간 연결됨' : (st.azitError || '미연결');
        azitEl.className = 'stat-val ' + (st.azitConnected ? 'ok' : 'err');

        const okEl = document.getElementById('okchartStat');
        if (st.okchartRunning) {
          okEl.textContent = st.okchartAssistEnabled ? '🟢 실행 중 (2단계 켜짐)' : '🟢 실행 중 (폴더 감시)';
          okEl.className = 'stat-val ok';
        } else {
          okEl.textContent = '대기 중 (폴더 감시 활성)';
          okEl.className = 'stat-val gold';
        }

        document.getElementById('folderStat').textContent = '감시 중 (' + (st.watchFolderName || '아지트') + ')';
        document.getElementById('resvStat').textContent = (st.activeReservationsCount || 0) + '명 자동 제외';

        const suBtn = document.getElementById('startupBtn');
        suBtn.textContent = st.startupEnabled ? '⚡ 시작시 자동실행: ON' : '⚡ 시작시 자동실행: OFF';
        suBtn.className = st.startupEnabled ? 'act-btn on' : 'act-btn';

        document.getElementById('nextSyncInfo').textContent = st.lastSyncTime ? ('최근: ' + st.lastSyncTime) : '';

        const listEl = document.getElementById('logList');
        if (!st.logs || st.logs.length === 0) {
          listEl.innerHTML = '<div style="text-align:center;color:#64748B;font-size:11px;padding:18px 8px;">아직 동기화 기록이 없습니다.<br>오케이차트에서 <b>[엑셀 저장]</b> 후 바탕화면 <b>[아지트]</b> 폴더에 넣어보세요.</div>';
        } else {
          listEl.innerHTML = st.logs.slice(0, 15).map(l =>
            '<div class="log-item">' +
              '<div class="log-top ' + (l.ok ? 'ok' : 'err') + '">' +
                '<span>' + (l.ok ? '✅ ' : '❌ ') + escapeHtml(l.title) + '</span>' +
                '<span class="log-time">' + escapeHtml(l.time) + '</span>' +
              '</div>' +
              '<div class="log-desc">' + escapeHtml(l.summary) + '</div>' +
            '</div>'
          ).join('');
        }
      } catch {}
    }

    showGuide('ok');
    refreshStatus();
    setInterval(refreshStatus, 3000);
  </script>
</body>
</html>`;
}

// ============================================================================
// Main Daemon Runtime
// ============================================================================
async function checkAlreadyRunning() {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 700);
    const res = await fetch(`${COCKPIT_URL}/api/status`, { signal: controller.signal });
    clearTimeout(timer);
    return res.ok;
  } catch {
    return false;
  }
}

async function main() {
  const cliArgs = parseArgs(process.argv.slice(2));
  let cfg = loadConfig(cliArgs);

  if (!cliArgs.ping && !cliArgs.once && !cliArgs.sigmaSync) {
    const already = await checkAlreadyRunning();
    if (already) {
      if (cliArgs.openApp && !cliArgs.background) {
        openCockpitAppWindow();
      }
      process.exit(0);
    }
  }

  console.log("=========================================================");
  console.log(" 🌿 아지트 PC 도우미 3.0 — 오케이차트 3단계 자동수집 + 원격 연동");
  console.log("=========================================================");
  console.log(` - 아지트 서버 : ${cfg.serverUrl}`);
  console.log(` - 감시 폴더   : ${cfg.watchDir}`);
  console.log(` - 다운로드감시: ${cfg.watchDownloads ? "ON (오케이차트 스마트 필터)" : "OFF"}`);
  console.log(` - 2단계 자동  : ${cfg.okchartAssist.enabled ? "ON (유휴 시간 UIA)" : "OFF (1·3단계 안전 모드)"}`);

  const ping = await pingAzitServer(cfg);
  if (cliArgs.ping) {
    console.log(JSON.stringify({ azit: ping, emrMode: cfg.emrMode, watchDir: cfg.watchDir }, null, 2));
    process.exit(ping.ok ? 0 : 1);
  }

  if (cliArgs.sigmaSync) {
    const res = await syncFromSigmaEmr(cfg, { scope: "days", lookbackDays: cfg.sigma.lookbackDays });
    console.log("[아지트 PC] 시그마 단발 동기화 완료:", JSON.stringify(res));
    process.exit(0);
  }

  let { doneDir, errDir } = ensureDirs(cfg.watchDir);
  const uploadedHashes = loadUploadedHashes();
  const processingFiles = new Set();
  const deferredMoves = new Map(); // fullPath -> destPath (handles Excel EBUSY lock gracefully)
  const executedCommandIds = new Set();
  const pendingAcks = [];

  const state = {
    running: true,
    syncing: false,
    azitConnected: ping.ok,
    azitError: ping.ok ? "" : ping.error || `HTTP ${ping.status}`,
    clinicEmail: ping.data?.clinicEmail || "",
    activeReservationsCount: ping.data?.activeReservationsCount || 0,
    watchDir: cfg.watchDir,
    watchFolderName: path.basename(cfg.watchDir),
    watchDownloads: cfg.watchDownloads,
    noSleepEnabled: cfg.noSleepEnabled,
    serverUrl: cfg.serverUrl,
    okchartRunning: false,
    okchartAssistEnabled: cfg.okchartAssist.enabled,
    sessionLocked: false,
    idleSeconds: 0,
    sigmaEnabled: cfg.sigma.enabled,
    sigmaConnected: false,
    sigmaDetected: false,
    sigmaMessage: "",
    sigmaIntervalMin: cfg.sigma.intervalMinutes,
    startupEnabled: fs.existsSync(getStartupShortcutPath()),
    lastSyncTime: "",
    logs: [],
  };

  function addLog(ok, title, summary) {
    const time = getKstTimeString();
    state.logs.unshift({ ok, title, summary, time });
    state.logs = state.logs.slice(0, 40);
    if (ok) state.lastSyncTime = time;
  }

  function queueAck(ack) {
    pendingAcks.push(ack);
    if (pendingAcks.length > 15) pendingAcks.shift();
  }

  async function refreshConnections() {
    const [p, winTelemetry] = await Promise.all([
      pingAzitServer(cfg),
      probeWindowsClinicState(),
    ]);
    state.azitConnected = p.ok;
    state.azitError = p.ok ? "" : p.error || `HTTP ${p.status}`;
    if (p.ok && p.data) {
      state.clinicEmail = p.data.clinicEmail || state.clinicEmail;
      state.activeReservationsCount = p.data.activeReservationsCount || 0;
    }
    state.okchartRunning = winTelemetry.okchartRunning;
    state.sessionLocked = winTelemetry.sessionLocked;
    state.idleSeconds = winTelemetry.idleSeconds;
    state.okchartAssistEnabled = cfg.okchartAssist.enabled;
    state.watchDownloads = cfg.watchDownloads;
    state.noSleepEnabled = cfg.noSleepEnabled;
    state.startupEnabled = fs.existsSync(getStartupShortcutPath());

    if (cfg.sigma.enabled) {
      const sigProbe = await probeSigmaEmr(cfg.sigma.serverUrl, cfg.sigma.apiKey);
      state.sigmaDetected = sigProbe.reachable;
      state.sigmaConnected = sigProbe.authenticated;
      state.sigmaMessage = sigProbe.message;
    }
    state.sigmaEnabled = cfg.sigma.enabled;
  }

  function flushDeferredMoves() {
    for (const [src, dest] of deferredMoves.entries()) {
      if (!fs.existsSync(src)) {
        deferredMoves.delete(src);
        continue;
      }
      try {
        fs.renameSync(src, dest);
        deferredMoves.delete(src);
      } catch {
        // Still locked by Excel — will retry on next scan without re-uploading!
      }
    }
  }

  async function processExcelFileAtPath(fullPath, options = {}) {
    const { isDownloads = false, maxAgeMs = 0 } = options;
    const fileName = path.basename(fullPath);
    if (!isTargetExcelFile(fileName)) return { uploaded: false };
    if (!cfg.syncToken) return { uploaded: false };
    if (processingFiles.has(fullPath) || !fs.existsSync(fullPath)) return { uploaded: false };

    try {
      const st = fs.statSync(fullPath);
      if (st.isDirectory() || st.size === 0) return { uploaded: false };
      if (isDownloads) {
        if (!DOWNLOADS_EMR_FILENAME_RE.test(fileName)) return { uploaded: false };
        const ageMs = Date.now() - st.mtimeMs;
        if (ageMs > (maxAgeMs || 5 * 60 * 1000)) return { uploaded: false };
      }
    } catch {
      return { uploaded: false };
    }

    processingFiles.add(fullPath);
    state.syncing = true;
    try {
      const ready = await waitForFileReadableAndStable(fullPath);
      if (!ready) return { uploaded: false };

      const buf = fs.readFileSync(fullPath);
      const sha256 = crypto.createHash("sha256").update(buf).digest("hex");
      if (uploadedHashes.has(sha256)) {
        // Already uploaded! Just move if inside watchDir and unlocked
        if (!isDownloads && !deferredMoves.has(fullPath)) {
          const destPath = path.join(doneDir, `${timestampPrefix()}_${fileName}`);
          try {
            fs.renameSync(fullPath, destPath);
          } catch {
            deferredMoves.set(fullPath, destPath);
          }
        }
        return { uploaded: false, duplicate: true };
      }

      const res = await uploadExcelBufferToAzit(cfg, fileName, buf);

      // Record SHA-256 IMMEDIATELY on HTTP 200 BEFORE renameSync (prevents EBUSY infinite loop!)
      uploadedHashes.set(sha256, Date.now());
      saveUploadedHashes(uploadedHashes);

      if (!isDownloads) {
        const destPath = path.join(doneDir, `${timestampPrefix()}_${fileName}`);
        try {
          fs.renameSync(fullPath, destPath);
        } catch {
          // Excel still has the file open — defer move cleanly without failing upload!
          deferredMoves.set(fullPath, destPath);
        }
      }

      const summary =
        res.mode === "reservations"
          ? `예약자 ${res.totalRows}명 동기화 (자동 제외 ${res.activeReservationsCount}명 활성)`
          : `${res.detectedEmr} · 환자 ${res.patientsUpserted}명 / 신규 내원 ${res.visitsInserted}건 반영`;

      state.activeReservationsCount = res.activeReservationsCount ?? state.activeReservationsCount;
      addLog(true, `📂 ${fileName}`, summary);
      console.log(`[${getKstTimeString()}] ✅ 동기화 완료: ${summary}`);

      if (!cliArgs.once) {
        enqueueTrayNotification("아지트 동기화 완료", `${fileName} — ${summary}`, "info");
      }
      return { uploaded: true, summary, res };
    } catch (err) {
      const errMsg = err?.message || String(err);
      addLog(false, `📂 ${fileName}`, errMsg);
      console.error(`[${getKstTimeString()}] ❌ 동기화 오류 (${fileName}):`, errMsg);
      if (!isDownloads) {
        try {
          if (fs.existsSync(fullPath)) {
            const errFilePath = path.join(errDir, `${timestampPrefix()}_${fileName}`);
            fs.renameSync(fullPath, errFilePath);
            fs.writeFileSync(`${errFilePath}.error.txt`, `${new Date().toISOString()}\n${errMsg}\n`, "utf8");
          }
        } catch {}
      }
      return { uploaded: false, error: errMsg };
    } finally {
      processingFiles.delete(fullPath);
      state.syncing = false;
    }
  }

  async function scanAllFolders(options = {}) {
    flushDeferredMoves();
    const { includeDownloads = cfg.watchDownloads, downloadsMaxAgeMs = 5 * 60 * 1000 } = options;
    let uploadedCount = 0;
    const summaries = [];

    const dirsToScan = [cfg.watchDir];
    const legacyDir = getLegacyWatchDir();
    if (legacyDir.toLowerCase() !== cfg.watchDir.toLowerCase() && fs.existsSync(legacyDir)) {
      dirsToScan.push(legacyDir);
    }

    for (const dir of dirsToScan) {
      let entries = [];
      try {
        entries = fs.readdirSync(dir);
      } catch {
        continue;
      }
      for (const f of entries) {
        const r = await processExcelFileAtPath(path.join(dir, f), { isDownloads: false });
        if (r.uploaded) {
          uploadedCount++;
          if (r.summary) summaries.push(r.summary);
        }
      }
    }

    if (includeDownloads) {
      const dlDir = getDownloadsDir();
      try {
        const dlEntries = fs.readdirSync(dlDir);
        for (const f of dlEntries) {
          const r = await processExcelFileAtPath(path.join(dlDir, f), {
            isDownloads: true,
            maxAgeMs: downloadsMaxAgeMs,
          });
          if (r.uploaded) {
            uploadedCount++;
            if (r.summary) summaries.push(r.summary);
          }
        }
      } catch {}
    }

    return { uploadedCount, summaries };
  }

  let activeSigmaPromise = null;
  async function runSigmaSync(scopeOpt = "14", silent = false) {
    if (!cfg.sigma.enabled || !cfg.sigma.apiKey || !cfg.syncToken) return null;
    if (activeSigmaPromise) return activeSigmaPromise;
    activeSigmaPromise = (async () => {
      state.syncing = true;
      try {
        const opts =
          scopeOpt === "all"
            ? { scope: "patients_all" }
            : { scope: "days", lookbackDays: Number(scopeOpt) || cfg.sigma.lookbackDays || 14 };
        const res = await syncFromSigmaEmr(cfg, opts);
        state.sigmaConnected = true;
        state.azitConnected = true;
        state.activeReservationsCount = res.activeReservationsCount ?? state.activeReservationsCount;
        const summary =
          res.patientsCount === 0 && res.reservationsCount === 0
            ? `시그마 정상 연결 (신규 내원 0건 · 예약 0건)`
            : `내원 ${res.patientsCount}건 (신규 ${res.visitsInserted}건) · 예약 ${res.reservationsCount}건 반영`;
        addLog(true, `🏥 ${res.label}`, summary);
        if (!silent && (res.visitsInserted > 0 || res.reservationsCount > 0)) {
          enqueueTrayNotification("아지트 시그마 동기화", summary, "info");
        }
        return { ok: true, summary, res };
      } catch (err) {
        const errMsg = err?.message || String(err);
        addLog(false, "🏥 시그마 동기화", errMsg);
        return { ok: false, error: errMsg };
      } finally {
        state.syncing = false;
        activeSigmaPromise = null;
      }
    })();
    return activeSigmaPromise;
  }

  /**
   * 3-Tier OKChart Collection Orchestrator (Called by Remote Phone Command or Local Button)
   */
  async function runOkchartThreeTierCollect(params = {}, fromRemote = false) {
    // Tier 1: Scan watch folder + legacy folder + smart-filtered recent Downloads (last 10m)
    const tier1 = await scanAllFolders({
      includeDownloads: true,
      downloadsMaxAgeMs: 10 * 60 * 1000,
    });
    if (tier1.uploadedCount > 0) {
      const msg = `[1단계 즉시 수집] ${tier1.summaries.join(" / ")}`;
      addLog(true, "📱 원격 차트 수집 완료", msg);
      return { status: "completed", resultSummary: msg };
    }

    // Check current Windows state for Tier 2 eligibility
    const winState = await probeWindowsClinicState();
    state.okchartRunning = winState.okchartRunning;
    state.sessionLocked = winState.sessionLocked;
    state.idleSeconds = winState.idleSeconds;

    // Tier 2: Opt-in Semantic UI Automation (ONLY if enabled, OKChart open, unlocked, not promptOnly)
    if (
      cfg.okchartAssist.enabled &&
      !params.promptOnly &&
      winState.okchartRunning &&
      !winState.sessionLocked
    ) {
      const uiaRes = await runOkchartAssistScript("export", cfg, [
        "-Target",
        params.target === "reservations" ? "reservations" : "visits",
      ]);

      if (uiaRes.ok) {
        // Wait up to 10s for Tier 1 to detect and upload the saved file
        for (let i = 0; i < 6; i++) {
          await sleep(1600);
          const caught = await scanAllFolders({ includeDownloads: true, downloadsMaxAgeMs: 3 * 60 * 1000 });
          if (caught.uploadedCount > 0) {
            const msg = `[2단계 자동 저장 완료] ${caught.summaries.join(" / ")}`;
            addLog(true, "🤖 오케이차트 자동 저장", msg);
            return { status: "completed", resultSummary: msg };
          }
        }
      } else if (uiaRes.code === "user_active" || uiaRes.code === "user_cancelled") {
        const msg =
          uiaRes.code === "user_cancelled"
            ? "데스크에서 취소를 눌러 자동 저장을 멈췄습니다."
            : "직원이 진료 업무 중이어서 방해하지 않고 대기 알림만 보냈습니다.";
        enqueueTrayNotification(
          "원장님 차트 업데이트 요청",
          "진료 틈에 오케이차트 [엑셀 저장] → 바탕화면 [아지트] 폴더에 저장해 주세요.",
          "info"
        );
        addLog(true, "🔔 3단계 데스크 안내 전환", msg);
        return { status: "awaiting_user_save", resultSummary: msg, errorCode: uiaRes.code };
      }
    }

    // Tier 3: 100% Reliable Graceful Fallback — Desk Nudge + Instant Auto-Catch on Save
    let reason = "바탕화면 [아지트] 폴더에 새 엑셀이 없어 데스크 PC에 저장 알림을 보냈습니다.";
    if (winState.sessionLocked) {
      reason = "한의원 PC 화면이 잠겨 있습니다. 잠금 해제 후 엑셀 저장 시 1초 만에 자동 수집됩니다.";
    } else if (!winState.okchartRunning) {
      reason = "오케이차트가 꺼져 있어 데스크 PC에 알림을 띄웠습니다. 엑셀 저장 시 즉시 자동 수집됩니다.";
    } else if (!cfg.okchartAssist.enabled) {
      reason = "데스크 PC에 알림을 보냈습니다. 오케이차트에서 [엑셀 저장]만 누르면 1초 만에 자동 수집됩니다.";
    }

    enqueueTrayNotification(
      "원장님이 차트 최신화를 요청했어요",
      "오케이차트에서 [엑셀 저장] 후 바탕화면 [아지트] 폴더에 저장해 주세요!",
      "info"
    );
    addLog(true, fromRemote ? "🔔 원격 요청 → 3단계 안내" : "🔔 오케이차트 저장 안내", reason);
    return {
      status: "awaiting_user_save",
      resultSummary: reason,
      errorCode: winState.sessionLocked ? "screen_locked" : !winState.okchartRunning ? "okchart_closed" : "manual_save_prompted",
    };
  }

  /**
   * Strict Whitelist Remote Command Executor (ZERO arbitrary shell/string execution)
   */
  async function executeWhitelistedRemoteCommand(cmd) {
    if (!cmd || !cmd.id || !ALLOWED_REMOTE_COMMANDS.has(cmd.type)) return;
    if (executedCommandIds.has(cmd.id)) return;
    if (cmd.expiresAt && Date.now() > Date.parse(cmd.expiresAt)) return;

    executedCommandIds.add(cmd.id);
    if (executedCommandIds.size > 100) {
      const first = executedCommandIds.values().next().value;
      if (first) executedCommandIds.delete(first);
    }

    console.log(`[${getKstTimeString()}] 📱 원격 명령 수신: ${cmd.type} (${cmd.id})`);

    try {
      switch (cmd.type) {
        case "ping":
        case "status_report": {
          const w = await probeWindowsClinicState();
          state.okchartRunning = w.okchartRunning;
          state.sessionLocked = w.sessionLocked;
          state.idleSeconds = w.idleSeconds;
          const summary = `PC 정상 연결됨 · 오케이차트 ${w.okchartRunning ? "실행 중" : "대기"} · ${
            w.sessionLocked ? "화면 잠김" : "화면 열림"
          }`;
          addLog(true, "📱 휴대폰 연결 확인", summary);
          queueAck({ id: cmd.id, status: "completed", resultSummary: summary });
          break;
        }

        case "scan_folders": {
          const r = await scanAllFolders({
            includeDownloads: cmd.params?.includeDownloads !== false,
            downloadsMaxAgeMs: 15 * 60 * 1000,
          });
          const summary =
            r.uploadedCount > 0
              ? `폴더 파일 ${r.uploadedCount}건 수집 완료 (${r.summaries.join(" / ")})`
              : "감시 폴더에 새 엑셀 파일이 없습니다. 오케이차트에서 엑셀 저장 시 바로 수집됩니다.";
          addLog(true, "📱 원격 폴더 점검", summary);
          queueAck({ id: cmd.id, status: "completed", resultSummary: summary });
          break;
        }

        case "okchart_assist_export": {
          const res = await runOkchartThreeTierCollect(cmd.params || {}, true);
          queueAck({
            id: cmd.id,
            status: res.status,
            resultSummary: res.resultSummary,
            errorCode: res.errorCode,
          });
          break;
        }

        case "sigma_sync": {
          if (!cfg.sigma.enabled || !cfg.sigma.apiKey) {
            queueAck({
              id: cmd.id,
              status: "failed",
              errorCode: "sigma_disabled",
              resultSummary: "이 PC는 오케이차트 모드입니다 (시그마 차트 미사용).",
            });
            break;
          }
          const sigRes = await runSigmaSync(String(cmd.params?.scope || "14"), false);
          queueAck({
            id: cmd.id,
            status: sigRes?.ok ? "completed" : "failed",
            resultSummary: sigRes?.summary || sigRes?.error || "시그마 동기화 결과 없음",
          });
          break;
        }
      }
    } catch (err) {
      queueAck({
        id: cmd.id,
        status: "failed",
        errorCode: "exec_exception",
        resultSummary: String(err?.message || "원격 명령 처리 중 오류").slice(0, 180),
      });
    }
  }

  // Initial boot sequence
  await refreshConnections();
  await scanAllFolders();
  if (cliArgs.once) {
    if (cfg.sigma.enabled) await runSigmaSync("14", true);
    process.exit(0);
  }

  // Folder watcher
  let folderWatcher = null;
  function attachFolderWatcher() {
    if (folderWatcher) {
      try {
        folderWatcher.close();
      } catch {}
    }
    const dirs = ensureDirs(cfg.watchDir);
    doneDir = dirs.doneDir;
    errDir = dirs.errDir;
    state.watchDir = cfg.watchDir;
    state.watchFolderName = path.basename(cfg.watchDir);
    try {
      folderWatcher = fs.watch(cfg.watchDir, (_eventType, fileName) => {
        if (fileName) {
          setTimeout(
            () => processExcelFileAtPath(path.join(cfg.watchDir, String(fileName)), { isDownloads: false }),
            350
          );
        }
      });
    } catch {}
  }

  function readJsonBody(req) {
    return new Promise((resolve) => {
      let body = "";
      req.on("data", (c) => {
        body += c;
        if (body.length > 256 * 1024) req.destroy();
      });
      req.on("end", () => {
        try {
          resolve(JSON.parse(body || "{}"));
        } catch {
          resolve({});
        }
      });
    });
  }

  // Localhost-Only Cockpit HTTP Server with Strict Host + Origin + CSRF Token Guard
  const server = http.createServer(async (req, res) => {
    const hostHeader = String(req.headers.host || "").toLowerCase();
    if (hostHeader !== `127.0.0.1:${STATUS_PORT}` && hostHeader !== `localhost:${STATUS_PORT}`) {
      res.writeHead(403, { "Content-Type": "text/plain" });
      res.end("Forbidden Host");
      return;
    }

    const originHeader = String(req.headers.origin || "");
    if (
      originHeader &&
      originHeader !== `http://127.0.0.1:${STATUS_PORT}` &&
      originHeader !== `http://localhost:${STATUS_PORT}`
    ) {
      res.writeHead(403, { "Content-Type": "text/plain" });
      res.end("Forbidden Origin");
      return;
    }

    const reqUrl = new URL(req.url || "/", COCKPIT_URL);
    const p = reqUrl.pathname;

    // Public static assets for cockpit & favicon
    if (p === "/favicon.ico") {
      const icoPath = path.join(ASSETS_DIR, "azit-icon.ico");
      if (fs.existsSync(icoPath)) {
        res.writeHead(200, { "Content-Type": "image/x-icon" });
        res.end(fs.readFileSync(icoPath));
        return;
      }
    }
    if (p === "/azit-mascot.png") {
      const pngPath = path.join(ASSETS_DIR, "azit-mascot.png");
      if (fs.existsSync(pngPath)) {
        res.writeHead(200, { "Content-Type": "image/png" });
        res.end(fs.readFileSync(pngPath));
        return;
      }
    }

    // Read-only non-secret status (used by single-instance check + UI polling)
    if (p === "/api/status" && req.method === "GET") {
      state.startupEnabled = fs.existsSync(getStartupShortcutPath());
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify(state));
      return;
    }

    // All sensitive GETs (/api/config, /api/tray-next) & ALL POSTs require per-boot X-Azit-Local-Token
    if (p.startsWith("/api/")) {
      const supplied = String(req.headers["x-azit-local-token"] || "");
      if (supplied !== LOCAL_CSRF_TOKEN) {
        res.writeHead(403, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: "Invalid local security token" }));
        return;
      }
    }

    if (p === "/api/tray-next" && req.method === "GET") {
      const toast = pendingTrayToasts.shift() || null;
      const kstHour = new Date(Date.now() + 9 * 60 * 60 * 1000).getUTCHours();
      const kstMin = new Date(Date.now() + 9 * 60 * 60 * 1000).getUTCMinutes();
      const inClinicHours = (kstHour > 8 || (kstHour === 8 && kstMin >= 30)) && kstHour < 20;
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(
        JSON.stringify({
          toast,
          keepAwake: Boolean(cfg.noSleepEnabled && inClinicHours),
          connected: state.azitConnected,
          okchartRunning: state.okchartRunning,
        })
      );
      return;
    }

    if (p === "/api/config" && req.method === "GET") {
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify(cfg));
      return;
    }

    if (p === "/api/config" && req.method === "POST") {
      const body = await readJsonBody(req);
      cfg = {
        ...cfg,
        serverUrl: validateServerUrl(body.serverUrl || cfg.serverUrl),
        syncToken: String(body.syncToken ?? cfg.syncToken).trim(),
        emrMode: String(body.emrMode || cfg.emrMode),
        watchDir: String(body.watchDir || cfg.watchDir).trim() || getDefaultWatchDir(),
        watchDownloads:
          body.watchDownloads !== undefined ? Boolean(body.watchDownloads) : cfg.watchDownloads,
        noSleepEnabled:
          body.noSleepEnabled !== undefined ? Boolean(body.noSleepEnabled) : cfg.noSleepEnabled,
        okchartAssist: {
          ...cfg.okchartAssist,
          enabled:
            body.okchartAssist?.enabled !== undefined
              ? Boolean(body.okchartAssist.enabled)
              : cfg.okchartAssist.enabled,
          buttonName: String(
            body.okchartAssist?.buttonName ?? cfg.okchartAssist.buttonName
          ).trim(),
        },
        sigma: {
          ...cfg.sigma,
          enabled:
            body.sigma?.enabled !== undefined ? Boolean(body.sigma.enabled) : cfg.sigma.enabled,
          serverUrl: validateSigmaLanUrl(body.sigma?.serverUrl || cfg.sigma.serverUrl),
          apiKey: String(body.sigma?.apiKey ?? cfg.sigma.apiKey).trim(),
        },
      };
      saveConfig(cfg);
      attachFolderWatcher();
      await refreshConnections();
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(
        JSON.stringify({
          ok: state.azitConnected,
          azitMessage: state.azitConnected ? `${state.clinicEmail} 연결됨` : state.azitError,
          error: state.azitConnected ? "" : state.azitError,
        })
      );
      return;
    }

    if (p === "/api/okchart-learn" && req.method === "POST") {
      const resLearn = await runOkchartAssistScript("learn", cfg);
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify(resLearn));
      return;
    }

    if (p === "/api/import-downloads" && req.method === "POST") {
      const dlCfg = tryImportFromDownloads();
      if (!dlCfg) {
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: false, error: "다운로드 폴더에서 설정 파일을 찾지 못했습니다." }));
        return;
      }
      cfg = {
        ...cfg,
        serverUrl: validateServerUrl(dlCfg.serverUrl || cfg.serverUrl),
        syncToken: String(dlCfg.syncToken || cfg.syncToken).trim(),
        sourceLabel: String(dlCfg.sourceLabel || cfg.sourceLabel),
      };
      saveConfig(cfg);
      await refreshConnections();
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ ok: state.azitConnected, clinicEmail: state.clinicEmail }));
      return;
    }

    if (p === "/api/sync-now" && req.method === "POST") {
      const body = await readJsonBody(req);
      const resCollect = await runOkchartThreeTierCollect({ promptOnly: false }, false);
      let summaryParts = [resCollect.resultSummary];
      if (cfg.sigma.enabled && cfg.sigma.apiKey) {
        const sigRes = await runSigmaSync(String(body.scope || "14"), true);
        if (sigRes?.ok) summaryParts.push(sigRes.summary);
      }
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ ok: true, summary: summaryParts.filter(Boolean).join(" · ") }));
      return;
    }

    if (p === "/api/open-app" && req.method === "POST") {
      openCockpitAppWindow();
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (p === "/api/open-folder" && req.method === "POST") {
      openFolderInExplorer(cfg.watchDir);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (p === "/api/open-web" && req.method === "POST") {
      openExternalUrl(`${cfg.serverUrl}/ai-partner`);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (p === "/api/startup-toggle" && req.method === "POST") {
      const body = await readJsonBody(req);
      const result = await setWindowsStartup(Boolean(body.enable));
      state.startupEnabled = result.enabled;
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(result));
      return;
    }

    if (p === "/api/shutdown" && req.method === "POST") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
      setTimeout(() => process.exit(0), 250);
      return;
    }

    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(renderCockpitHtml());
  });

  if (!cliArgs.noHud) {
    server.on("error", (err) => {
      console.error("[아지트 PC] 상태창 포트 오류:", err.message);
    });
    server.listen(STATUS_PORT, "127.0.0.1", () => {
      console.log(`[아지트 PC] 🌿 아지트 조종석 실행됨: ${COCKPIT_URL}`);
      if (!cliArgs.noTray) launchPersistentTrayHost();
      if (cliArgs.openApp && !cliArgs.background) {
        openCockpitAppWindow();
      }
    });
  }

  attachFolderWatcher();

  // Folder watch backup polling
  setInterval(() => {
    scanAllFolders();
  }, cfg.pollIntervalMs);

  // Adaptive Outbound Heartbeat & Remote Command Loop (15s clinic hours, 3s burst, 60s overnight)
  let nextPollMs = 15000;
  let burstUntilMs = 0;

  async function heartbeatLoop() {
    try {
      if (cfg.syncToken) {
        const winTelemetry = await probeWindowsClinicState();
        state.okchartRunning = winTelemetry.okchartRunning;
        state.sessionLocked = winTelemetry.sessionLocked;
        state.idleSeconds = winTelemetry.idleSeconds;

        const acksToSend = pendingAcks.splice(0, 10);
        const hb = await sendHeartbeatToAzit(
          cfg,
          {
            ...winTelemetry,
            sigmaReachable: state.sigmaConnected,
            syncing: state.syncing,
          },
          acksToSend
        );
        if (hb.ok) {
          state.azitConnected = true;
          state.azitError = "";
          nextPollMs = hb.pollHintMs;
          if (hb.commands.length > 0) {
            burstUntilMs = Date.now() + 60_000;
            for (const cmd of hb.commands) {
              await executeWhitelistedRemoteCommand(cmd);
            }
            // Immediately flush ACKs in burst mode
            if (pendingAcks.length > 0) {
              const immediateAcks = pendingAcks.splice(0, 10);
              await sendHeartbeatToAzit(
                cfg,
                { ...winTelemetry, sigmaReachable: state.sigmaConnected, syncing: state.syncing },
                immediateAcks
              );
            }
          }
        } else if (acksToSend.length > 0) {
          // Put unsent ACKs back for retry
          pendingAcks.unshift(...acksToSend);
        }
      }
    } catch {}

    const delay = Date.now() < burstUntilMs ? 3000 : nextPollMs;
    setTimeout(heartbeatLoop, delay);
  }
  setTimeout(heartbeatLoop, 2500);

  // Optional Sigma EMR background sync timer (if dual-mode enabled)
  let lastSigmaRunAt = 0;
  setInterval(() => {
    if (!cfg.sigma.enabled || !cfg.sigma.apiKey || !cfg.syncToken) return;
    const intervalMs = Math.max(2, cfg.sigma.intervalMinutes) * 60 * 1000;
    if (Date.now() - lastSigmaRunAt >= intervalMs) {
      lastSigmaRunAt = Date.now();
      runSigmaSync("14", false);
    }
  }, 30 * 1000);
}

main().catch((err) => {
  console.error("[아지트 PC] 치명적 오류:", err);
  process.exit(1);
});
