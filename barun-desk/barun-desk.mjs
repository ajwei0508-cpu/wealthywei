#!/usr/bin/env node
/**
 * ============================================================================
 * Barun Desk 2.0 — 바른 데스크 (Dual-Mode 1-Click EMR Sync Agent)
 * ----------------------------------------------------------------------------
 * Zero external npm dependencies (Pure Node.js 18+)
 *   1) Mode A (시그마 EMR): 공식 외부 API(v1/v2) 무클릭 자동 동기화 (내원 + 예약)
 *   2) Mode B (타사 차트): 오케이차트·한의사랑·한차트 5초 폴더 자동 감시
 *   3) Local Cockpit App: http://127.0.0.1:4770 (127.0.0.1 localhost-only)
 * ============================================================================
 */

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import http from "node:http";
import https from "node:https";
import { execFile, spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_EXTS = new Set([".xlsx", ".xls", ".csv"]);
const CONFIG_PATH = path.join(__dirname, "barun-desk-config.json");
const ASSETS_DIR = path.join(__dirname, "assets");
const STATUS_PORT = Number(process.env.BARUN_DESK_PORT || 4770);
const COCKPIT_URL = `http://127.0.0.1:${STATUS_PORT}`;
const STARTUP_LNK_NAME = "바른 데스크.lnk";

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
    openApp: false,
    background: false,
    sigmaSync: false,
    dir: "",
  };
  for (const a of argv) {
    if (a === "--once") args.once = true;
    else if (a === "--ping") args.ping = true;
    else if (a === "--no-hud") args.noHud = true;
    else if (a === "--open-app") args.openApp = true;
    else if (a === "--background") args.background = true;
    else if (a === "--sigma-sync") args.sigmaSync = true;
    else if (a.startsWith("--dir=")) args.dir = a.slice(6).replace(/^["']|["']$/g, "");
  }
  return args;
}

function getDefaultWatchDir() {
  return path.join(os.homedir(), "Desktop", "바른자동동기화");
}

function getStartupShortcutPath() {
  const appData = process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming");
  return path.join(appData, "Microsoft", "Windows", "Start Menu", "Programs", "Startup", STARTUP_LNK_NAME);
}

function loadConfig(cliArgs = {}) {
  let fileCfg = {};
  if (fs.existsSync(CONFIG_PATH)) {
    try {
      fileCfg = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8").replace(/^\uFEFF/, ""));
    } catch (err) {
      console.error(`[Barun Desk] 설정 파일 파싱 오류 (${CONFIG_PATH}):`, err.message);
    }
  }

  const sigmaRaw = fileCfg.sigma || {};
  return {
    serverUrl: String(
      process.env.BARUN_SERVER_URL || fileCfg.serverUrl || "https://wealthywei.vercel.app"
    )
      .trim()
      .replace(/\/+$/, ""),
    syncToken: String(process.env.BARUN_SYNC_TOKEN || fileCfg.syncToken || "").trim(),
    mode: String(fileCfg.mode || "dual"),
    watchDir: String(
      cliArgs.dir || process.env.BARUN_WATCH_DIR || fileCfg.watchDir || getDefaultWatchDir()
    ).trim(),
    pollIntervalMs: Math.max(1500, Number(fileCfg.pollIntervalMs || 2000)),
    sourceLabel: String(fileCfg.sourceLabel || `바른 데스크 (${os.hostname()})`),
    sigma: {
      enabled: Boolean(sigmaRaw.enabled),
      serverUrl: String(sigmaRaw.serverUrl || "https://192.168.45.146:57443")
        .trim()
        .replace(/\/+$/, ""),
      apiKey: String(sigmaRaw.apiKey || "").trim(),
      lookbackDays: Math.max(1, Math.min(60, Number(sigmaRaw.lookbackDays || 14))),
      futureReservationDays: Math.max(1, Math.min(60, Number(sigmaRaw.futureReservationDays || 14))),
      intervalMinutes: Math.max(2, Math.min(180, Number(sigmaRaw.intervalMinutes || 10))),
    },
  };
}

function saveConfig(cfg) {
  const toSave = {
    serverUrl: cfg.serverUrl,
    syncToken: cfg.syncToken,
    mode: cfg.mode || "dual",
    watchDir: cfg.watchDir,
    pollIntervalMs: cfg.pollIntervalMs || 2000,
    sourceLabel: cfg.sourceLabel || `바른 데스크 (${os.hostname()})`,
    sigma: {
      enabled: Boolean(cfg.sigma?.enabled),
      serverUrl: cfg.sigma?.serverUrl || "https://192.168.45.146:57443",
      apiKey: cfg.sigma?.apiKey || "",
      lookbackDays: Number(cfg.sigma?.lookbackDays || 14),
      futureReservationDays: Number(cfg.sigma?.futureReservationDays || 14),
      intervalMinutes: Number(cfg.sigma?.intervalMinutes || 10),
    },
  };
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(toSave, null, 2) + "\n", "utf8");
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
  if (fileName.startsWith("~$") || fileName.startsWith(".")) return false;
  return ALLOWED_EXTS.has(path.extname(fileName).toLowerCase());
}

async function waitForFileStable(filePath, retries = 8, delayMs = 350) {
  let prevSize = -1;
  for (let i = 0; i < retries; i++) {
    try {
      const st = fs.statSync(filePath);
      if (st.size > 0 && st.size === prevSize) return true;
      prevSize = st.size;
    } catch {
      return false;
    }
    await sleep(delayMs);
  }
  return fs.existsSync(filePath);
}

function showWindowsNotification(title, message) {
  if (process.platform !== "win32") return;
  const safeTitle = String(title).replace(/'/g, "''").replace(/\r?\n/g, " ");
  const safeMsg = String(message).replace(/'/g, "''").replace(/\r?\n/g, " | ");
  const psScript = `
    Add-Type -AssemblyName System.Windows.Forms
    $n = New-Object System.Windows.Forms.NotifyIcon
    $n.Icon = [System.Drawing.SystemIcons]::Information
    $n.BalloonTipTitle = '${safeTitle}'
    $n.BalloonTipText = '${safeMsg}'
    $n.Visible = $true
    $n.ShowBalloonTip(4000)
    Start-Sleep -Seconds 4
    $n.Dispose()
  `;
  execFile(
    "powershell.exe",
    ["-NoProfile", "-WindowStyle", "Hidden", "-Command", psScript],
    () => {}
  );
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
    console.log(`[Barun Desk] 조종석 주소: ${COCKPIT_URL}`);
    return;
  }

  const browserCandidates = [
    path.join(process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)", "Microsoft\\Edge\\Application\\msedge.exe"),
    path.join(process.env["ProgramFiles"] || "C:\\Program Files", "Microsoft\\Edge\\Application\\msedge.exe"),
    path.join(process.env["ProgramFiles"] || "C:\\Program Files", "Google\\Chrome\\Application\\chrome.exe"),
    path.join(process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)", "Google\\Chrome\\Application\\chrome.exe"),
  ];

  const found = browserCandidates.find((p) => fs.existsSync(p));
  if (found) {
    try {
      const child = spawn(
        found,
        [`--app=${COCKPIT_URL}`, "--window-size=540,820"],
        { detached: true, stdio: "ignore", windowsHide: false }
      );
      child.unref();
      return;
    } catch {}
  }
  openExternalUrl(COCKPIT_URL);
}

function setWindowsStartup(enable) {
  if (process.platform !== "win32") return { ok: false, enabled: false };
  const lnkPath = getStartupShortcutPath();
  if (!enable) {
    try {
      if (fs.existsSync(lnkPath)) fs.unlinkSync(lnkPath);
    } catch {}
    return { ok: true, enabled: false };
  }

  const vbsPath = path.join(__dirname, "BarunDesk_실행.vbs");
  const icoPath = path.join(ASSETS_DIR, "barun-heart.ico");
  const safeLnk = lnkPath.replace(/'/g, "''");
  const safeVbs = vbsPath.replace(/'/g, "''");
  const safeDir = __dirname.replace(/'/g, "''");
  const safeIco = icoPath.replace(/'/g, "''");

  const ps = `
    $ws = New-Object -ComObject WScript.Shell
    $s = $ws.CreateShortcut('${safeLnk}')
    $s.TargetPath = 'wscript.exe'
    $s.Arguments = '"${safeVbs}" --background'
    $s.WorkingDirectory = '${safeDir}'
    if (Test-Path '${safeIco}') { $s.IconLocation = '${safeIco},0' }
    $s.Description = '바른 데스크 자동 동기화'
    $s.Save()
  `;

  return new Promise((resolve) => {
    execFile(
      "powershell.exe",
      ["-NoProfile", "-WindowStyle", "Hidden", "-Command", ps],
      (err) => {
        resolve({ ok: !err, enabled: fs.existsSync(lnkPath), error: err?.message });
      }
    );
  });
}

// ============================================================================
// Azit Server API Client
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

async function uploadExcelToAzit(cfg, filePath) {
  const fileName = path.basename(filePath);
  const buffer = fs.readFileSync(filePath);
  const form = new FormData();
  const blob = new Blob([buffer], { type: "application/octet-stream" });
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
  return data;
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
    throw new Error(data.error || `HTTP ${res.status} 시그마 동기화 전송 실패`);
  }
  return data;
}

// ============================================================================
// Sigma EMR Local API Client (Official External API v1 / v2)
// ============================================================================
function callSigmaRaw(serverUrl, apiKey, targetPath, timeoutMs = 6000) {
  return new Promise((resolve, reject) => {
    try {
      const base = String(serverUrl || "").replace(/\/+$/, "");
      const parsed = new URL(base + targetPath);
      const headers = { Accept: "application/json" };
      if (apiKey) headers["Authorization"] = `Bearer ${apiKey.trim()}`;

      const req = https.request(
        {
          hostname: parsed.hostname,
          port: parsed.port || 443,
          path: parsed.pathname + parsed.search,
          method: "GET",
          agent: sigmaHttpsAgent,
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
  const result = {
    reachable: false,
    authenticated: false,
    serverUrl,
    message: "",
  };
  try {
    const guide = await callSigmaRaw(serverUrl, "", "/external/v1/guide", 2500);
    if (guide.statusCode === 200) {
      result.reachable = true;
    }
  } catch (err) {
    result.message = `시그마 서버 미응답 (${err?.code || err?.message || "오프라인"})`;
    return result;
  }

  if (!apiKey) {
    result.message = "시그마 서버 감지됨 (API 키 입력 필요)";
    return result;
  }

  try {
    const test = await callSigmaSafe(serverUrl, apiKey, "/external/v2/patient?limit=1");
    if (test.statusCode === 200) {
      result.authenticated = true;
      result.message = "시그마 EMR 정상 연결됨";
    } else {
      result.message = `시그마 인증 실패 (HTTP ${test.statusCode})`;
    }
  } catch (err) {
    result.message = err?.message || "시그마 인증 확인 실패";
  }
  return result;
}

/**
 * Pull real visits + upcoming reservations from Sigma EMR (v1/v2) and sync directly to Azit
 */
async function syncFromSigmaEmr(cfg, options = {}) {
  if (!cfg.syncToken) throw new Error("먼저 아지트 연동 토큰을 연결해 주세요.");
  if (!cfg.sigma?.serverUrl || !cfg.sigma?.apiKey) {
    throw new Error("시그마 EMR 주소 또는 API 키가 설정되지 않았습니다.");
  }

  const scope = options.scope || "days"; // "days" | "patients_all"
  const lookbackDays = Number(options.lookbackDays || cfg.sigma.lookbackDays || 14);
  const futureDays = Number(cfg.sigma.futureReservationDays || 14);

  const patientsMap = new Map();
  const reservationsMap = new Map();
  const phoneCache = new Map();

  // Helper to enrich missing phone from /external/v2/patient/{uuid}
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
    // Pull up to 200 recent patient records via cursor pagination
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
          const key = `${chartNo}|${lastVisit}`;
          patientsMap.set(key, {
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
    // Pull daily-patient-statuses for the last N days (today down to today - (lookbackDays - 1))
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
        const key = `${chartNo || name}|${vDate}`;
        patientsMap.set(key, {
          name: name || `환자(${chartNo})`,
          chart_no: chartNo || name,
          phone,
          last_visit_date: vDate,
        });
      }

      // Today or future reservation patients inside daily statuses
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

  // Pull upcoming reservations for next `futureDays` days (for auto-excluding already booked patients)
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
  } catch {
    // Non-fatal: continue with visits even if reservations endpoint fails
  }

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

// ============================================================================
// Auto-detect helper for local Sigma config & Downloads barun-desk-config.json
// ============================================================================
function tryReadLocalSigmaConfig() {
  const candidates = [
    path.join(__dirname, "..", "..", "sigma-widget", "config.json"),
    path.join(os.homedir(), ".gemini", "antigravity", "scratch", "sigma-widget", "config.json"),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(p, "utf8").replace(/^\uFEFF/, ""));
        if (parsed.serverUrl || parsed.apiKey) {
          return {
            serverUrl: String(parsed.serverUrl || "https://192.168.45.146:57443").trim(),
            apiKey: String(parsed.apiKey || "").trim(),
          };
        }
      } catch {}
    }
  }
  return null;
}

function tryImportFromDownloads() {
  const dlDir = path.join(os.homedir(), "Downloads");
  const candidate = path.join(dlDir, "barun-desk-config.json");
  if (!fs.existsSync(candidate)) return null;
  try {
    const parsed = JSON.parse(fs.readFileSync(candidate, "utf8").replace(/^\uFEFF/, ""));
    if (parsed.syncToken) return parsed;
  } catch {}
  return null;
}

// ============================================================================
// Luxury Emerald-Green Heart Cockpit UI HTML
// ============================================================================
function renderCockpitHtml() {
  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>바른 데스크 2.0 — 원클릭 EMR 자동동기화</title>
  <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
  <style>
    :root {
      --bg: #021810;
      --card: #06291D;
      --card-hi: #0A3727;
      --border: rgba(52, 211, 153, 0.18);
      --emerald: #10B981;
      --mint: #4ADE80;
      --mint-soft: #A7F3D0;
      --text: #F0FDF4;
      --muted: #94A3B8;
      --amber: #FBBF24;
      --rose: #FB7185;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 16px;
      background: radial-gradient(circle at top right, #083B28 0%, var(--bg) 62%);
      color: var(--text);
      font-family: 'Malgun Gothic', 'Apple SD Gothic Neo', -apple-system, sans-serif;
      min-height: 100vh;
    }
    .wrap { max-width: 500px; margin: 0 auto; display: flex; flex-direction: column; gap: 12px; }
    .header {
      display: flex; align-items: center; justify-content: space-between;
      padding: 14px 16px; border-radius: 20px;
      background: linear-gradient(135deg, rgba(16,185,129,0.18), rgba(6,41,29,0.92));
      border: 1px solid rgba(74, 222, 128, 0.28);
      box-shadow: 0 12px 30px rgba(0, 0, 0, 0.35);
    }
    .brand { display: flex; align-items: center; gap: 12px; }
    .heart-logo {
      width: 44px; height: 44px; border-radius: 14px;
      background: rgba(16, 185, 129, 0.14);
      border: 1px solid rgba(74, 222, 128, 0.35);
      display: flex; align-items: center; justify-content: center;
      box-shadow: 0 0 20px rgba(16, 185, 129, 0.3);
    }
    .heart-logo img { width: 32px; height: 32px; }
    .title { font-size: 17px; font-weight: 900; letter-spacing: -0.3px; }
    .sub { font-size: 11px; color: var(--mint-soft); opacity: 0.85; margin-top: 2px; }
    .pill {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 6px 11px; border-radius: 999px; font-size: 11px; font-weight: 800;
      border: 1px solid rgba(74, 222, 128, 0.4); background: rgba(16, 185, 129, 0.18); color: #86EFAC;
    }
    .pill.warn { border-color: rgba(251, 191, 36, 0.45); background: rgba(251, 191, 36, 0.14); color: #FDE68A; }
    .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--mint); box-shadow: 0 0 8px var(--mint); animation: pulse 1.8s infinite; }
    .pill.warn .dot { background: var(--amber); box-shadow: 0 0 8px var(--amber); }
    @keyframes pulse { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.45; transform: scale(0.82); } }

    .card {
      background: var(--card); border: 1px solid var(--border);
      border-radius: 18px; padding: 14px 16px;
      box-shadow: 0 8px 20px rgba(0, 0, 0, 0.22);
    }
    .status-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .stat-box {
      background: rgba(2, 24, 16, 0.55); border: 1px solid rgba(255,255,255,0.07);
      border-radius: 14px; padding: 10px 12px;
    }
    .stat-label { font-size: 10px; color: var(--muted); font-weight: 700; margin-bottom: 4px; }
    .stat-val { font-size: 12px; font-weight: 800; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .stat-val.ok { color: #6EE7B7; }
    .stat-val.off { color: #CBD5E1; }
    .stat-val.err { color: #FDA4AF; }

    .primary-cta {
      width: 100%; border: none; cursor: pointer;
      padding: 15px 18px; border-radius: 16px;
      background: linear-gradient(135deg, #22C55E 0%, #10B981 55%, #059669 100%);
      color: #022C22; font-size: 15px; font-weight: 900; letter-spacing: -0.2px;
      display: flex; align-items: center; justify-content: center; gap: 8px;
      box-shadow: 0 10px 26px rgba(16, 185, 129, 0.38);
      transition: transform 0.12s ease, filter 0.15s ease;
    }
    .primary-cta:hover { filter: brightness(1.07); transform: translateY(-1px); }
    .primary-cta:active { transform: translateY(0); }
    .primary-cta:disabled { opacity: 0.6; cursor: wait; }

    .scope-row { display: flex; gap: 6px; margin-top: 8px; }
    .scope-btn {
      flex: 1; padding: 7px 6px; border-radius: 10px; cursor: pointer;
      background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1);
      color: #CBD5E1; font-size: 11px; font-weight: 700;
    }
    .scope-btn.active {
      background: rgba(16, 185, 129, 0.22); border-color: rgba(74, 222, 128, 0.55); color: #86EFAC;
    }

    .action-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .act-btn {
      border: 1px solid rgba(255,255,255,0.1); background: var(--card-hi);
      color: #F0FDF4; border-radius: 14px; padding: 11px 10px;
      font-size: 12px; font-weight: 800; cursor: pointer;
      display: flex; align-items: center; justify-content: center; gap: 6px;
      transition: background 0.15s ease, border-color 0.15s ease;
    }
    .act-btn:hover { background: #0E4A35; border-color: rgba(74, 222, 128, 0.4); }
    .act-btn.on { border-color: rgba(74, 222, 128, 0.5); background: rgba(16, 185, 129, 0.2); color: #86EFAC; }

    .toast {
      display: none; padding: 10px 14px; border-radius: 12px; font-size: 12px; font-weight: 700;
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
    .row { display: flex; gap: 8px; align-items: center; }
    .toggle-row {
      display: flex; align-items: center; justify-content: space-between;
      padding: 10px 12px; border-radius: 12px; background: rgba(2, 24, 16, 0.55);
      border: 1px solid rgba(255,255,255,0.08); font-size: 12px; font-weight: 800;
    }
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
    <!-- Header -->
    <div class="header">
      <div class="brand">
        <div class="heart-logo">
          <img src="/barun-heart.png" alt="바른 데스크" />
        </div>
        <div>
          <div class="title">바른 데스크 2.0</div>
          <div class="sub" id="clinicLabel">연결 상태 확인 중...</div>
        </div>
      </div>
      <div class="pill" id="statusPill"><span class="dot"></span><span id="statusText">작동 중</span></div>
    </div>

    <div class="toast" id="toastBox"></div>

    <!-- Live Status Grid -->
    <div class="card">
      <div class="status-grid">
        <div class="stat-box">
          <div class="stat-label">🌐 아지트 실서버</div>
          <div class="stat-val" id="azitStat">확인 중...</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">🏥 시그마 EMR (무클릭)</div>
          <div class="stat-val" id="sigmaStat">확인 중...</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">📂 타사 차트 폴더 감시</div>
          <div class="stat-val ok" id="folderStat">감시 중</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">📅 예약자 자동 제외</div>
          <div class="stat-val ok" id="resvStat">0명 활성</div>
        </div>
      </div>
    </div>

    <!-- Primary 1-Click Sync CTA -->
    <div class="card">
      <button class="primary-cta" id="syncNowBtn" onclick="runSyncNow()">
        <span>💚</span><span id="syncBtnLabel">지금 바로 원클릭 동기화</span>
      </button>
      <div class="scope-row" id="sigmaScopeRow" style="display:none;">
        <button class="scope-btn active" id="scope14" onclick="setScope('14')">최근 14일</button>
        <button class="scope-btn" id="scope30" onclick="setScope('30')">최근 30일</button>
        <button class="scope-btn" id="scopeAll" onclick="setScope('all')">최근 환자 전체(200명)</button>
      </div>
    </div>

    <!-- 4 Quick Action Buttons -->
    <div class="action-grid">
      <button class="act-btn" onclick="openWeb()">🌐 아지트 해피콜 열기</button>
      <button class="act-btn" onclick="openFolder()">📂 동기화 폴더 열기</button>
      <button class="act-btn" id="startupBtn" onclick="toggleStartup()">⚡ 시작시 자동실행: 확인중</button>
      <button class="act-btn" onclick="toggleSettings()">⚙️ 간편 연결 설정</button>
    </div>

    <!-- Collapsible 1-Click Setup Panel -->
    <div class="card settings-panel" id="settingsPanel">
      <div class="section-title">
        <span>⚙️ 원클릭 연결 설정</span>
        <div class="row">
          <button class="scope-btn" onclick="importDownloads()">📥 다운로드 설정 불러오기</button>
          <button class="scope-btn" onclick="detectSigma()">🔍 시그마 자동감지</button>
        </div>
      </div>

      <div class="field">
        <label>아지트 서버 주소</label>
        <input id="inpServerUrl" placeholder="https://wealthywei.vercel.app" />
      </div>
      <div class="field">
        <label>한의원 전용 연동 토큰 (웹에서 발급된 값)</label>
        <input id="inpToken" type="password" placeholder="barun_desk_..." />
      </div>

      <div class="toggle-row">
        <span>🏥 시그마 EMR 완전 자동 연동 사용</span>
        <input id="inpSigmaEnabled" type="checkbox" style="width:18px;height:18px;accent-color:#10B981;" />
      </div>
      <div class="field">
        <label>시그마 EMR 주소 (본원 PC 자동 감지)</label>
        <input id="inpSigmaUrl" placeholder="https://192.168.45.146:57443" />
      </div>
      <div class="field">
        <label>시그마 API 키</label>
        <input id="inpSigmaKey" type="password" placeholder="sigma_..." />
      </div>
      <div class="field">
        <label>타사 차트 감시 폴더 경로 (오케이차트·한의사랑)</label>
        <input id="inpWatchDir" />
      </div>
      <button class="primary-cta" style="padding:11px;font-size:13px;" onclick="saveSettings()">
        ✅ 설정 저장 & 연결 테스트
      </button>
    </div>

    <!-- Recent Logs -->
    <div class="card">
      <div class="section-title">
        <span>📋 최근 자동 동기화 이력</span>
        <span id="nextSyncInfo" style="font-size:10px;color:#94A3B8;font-weight:400;"></span>
      </div>
      <div class="log-list" id="logList">
        <div style="text-align:center;color:#64748B;font-size:11px;padding:16px 0;">
          동기화 기록을 불러오는 중입니다...
        </div>
      </div>
    </div>

    <!-- Built-in 30-second Guide -->
    <div class="card">
      <div class="section-title"><span>💡 초간단 사용법 (30초)</span></div>
      <div class="guide-tabs">
        <button class="guide-tab active" id="tabSigma" onclick="showGuide('sigma')">🏥 시그마 차트 (본원)</button>
        <button class="guide-tab" id="tabOther" onclick="showGuide('other')">📂 오케이·한의사랑 (타사)</button>
      </div>
      <div class="guide-body" id="guideBody"></div>
    </div>

    <div class="footer">
      <span>창을 닫아도 초록 하트 엔진은 백그라운드에서 계속 작동합니다.</span>
      <button class="link-btn danger" onclick="shutdownApp()">완전 종료</button>
    </div>
  </div>

  <script>
    let selectedScope = '14';
    let currentGuide = 'sigma';
    let lastState = null;

    const GUIDES = {
      sigma: '<b>1)</b> PC를 켜면 초록 하트 바른 데스크가 백그라운드에서 자동 실행됩니다.<br><b>2)</b> 10분마다 시그마 EMR의 내원·예약 환자를 <b>클릭 0번으로 자동 동기화</b>합니다.<br><b>3)</b> 지금 당장 최신 명단이 필요하면 위 <b>[💚 지금 바로 원클릭 동기화]</b> 버튼만 한 번 누르세요.',
      other: '<b>1)</b> 오케이차트·한의사랑·한차트에서 하루 1번 <b>[엑셀 저장]</b>을 누르세요.<br><b>2)</b> 저장 위치를 바탕화면 <b>[바른자동동기화]</b> 폴더로 고르기만 하면 <b>1초 만에 자동 업로드</b>됩니다.<br><b>3)</b> 파일명에 <b>"예약"</b>이 들어가면 이미 예약된 환자는 해피콜에서 자동 제외됩니다.'
    };

    function showToast(msg, isErr = false) {
      const el = document.getElementById('toastBox');
      el.textContent = msg;
      el.className = isErr ? 'toast err' : 'toast';
      el.style.display = 'block';
      clearTimeout(window.__toastTimer);
      window.__toastTimer = setTimeout(() => { el.style.display = 'none'; }, 4500);
    }

    function showGuide(kind) {
      currentGuide = kind;
      document.getElementById('tabSigma').className = kind === 'sigma' ? 'guide-tab active' : 'guide-tab';
      document.getElementById('tabOther').className = kind === 'other' ? 'guide-tab active' : 'guide-tab';
      document.getElementById('guideBody').innerHTML = GUIDES[kind];
    }

    function setScope(s) {
      selectedScope = s;
      ['14', '30', 'all'].forEach(k => {
        document.getElementById('scope' + (k === 'all' ? 'All' : k)).className =
          s === k ? 'scope-btn active' : 'scope-btn';
      });
    }

    function toggleSettings() {
      const p = document.getElementById('settingsPanel');
      p.classList.toggle('open');
      if (p.classList.contains('open')) loadEditableConfig();
    }

    async function loadEditableConfig() {
      const res = await fetch('/api/config');
      const d = await res.json();
      document.getElementById('inpServerUrl').value = d.serverUrl || '';
      document.getElementById('inpToken').value = d.syncToken || '';
      document.getElementById('inpSigmaEnabled').checked = Boolean(d.sigma?.enabled);
      document.getElementById('inpSigmaUrl').value = d.sigma?.serverUrl || '';
      document.getElementById('inpSigmaKey').value = d.sigma?.apiKey || '';
      document.getElementById('inpWatchDir').value = d.watchDir || '';
    }

    async function saveSettings() {
      const payload = {
        serverUrl: document.getElementById('inpServerUrl').value.trim(),
        syncToken: document.getElementById('inpToken').value.trim(),
        watchDir: document.getElementById('inpWatchDir').value.trim(),
        sigma: {
          enabled: document.getElementById('inpSigmaEnabled').checked,
          serverUrl: document.getElementById('inpSigmaUrl').value.trim(),
          apiKey: document.getElementById('inpSigmaKey').value.trim(),
        }
      };
      const res = await fetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const d = await res.json();
      if (d.ok) {
        showToast('✅ 설정 저장 및 연결 확인 완료! (' + (d.azitMessage || '정상') + ')');
        document.getElementById('settingsPanel').classList.remove('open');
        refreshStatus();
      } else {
        showToast('❌ ' + (d.error || '저장 실패'), true);
      }
    }

    async function detectSigma() {
      showToast('🔍 본원 시그마 EMR 서버를 자동 감지하는 중...');
      const res = await fetch('/api/sigma-detect', { method: 'POST' });
      const d = await res.json();
      if (d.reachable) {
        document.getElementById('inpSigmaEnabled').checked = true;
        if (d.serverUrl) document.getElementById('inpSigmaUrl').value = d.serverUrl;
        if (d.apiKey) document.getElementById('inpSigmaKey').value = d.apiKey;
        showToast('✅ ' + d.message + ' — [설정 저장]을 눌러 적용하세요!');
      } else {
        showToast('ℹ️ ' + (d.message || '시그마 EMR 서버가 이 PC에서 응답하지 않습니다.'), true);
      }
    }

    async function importDownloads() {
      const res = await fetch('/api/import-downloads', { method: 'POST' });
      const d = await res.json();
      if (d.ok) {
        showToast('✅ 다운로드 폴더의 설정을 자동으로 불러와 연결했습니다!');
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
      lbl.textContent = '동기화 진행 중... 잠시만 기다려 주세요';
      try {
        const res = await fetch('/api/sync-now', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ scope: selectedScope })
        });
        const d = await res.json();
        if (d.ok) {
          showToast('✅ ' + d.summary);
        } else {
          showToast('❌ ' + (d.error || '동기화 실패'), true);
        }
      } catch (e) {
        showToast('❌ 통신 오류: ' + e.message, true);
      } finally {
        btn.disabled = false;
        lbl.textContent = '지금 바로 원클릭 동기화';
        refreshStatus();
      }
    }

    async function openWeb() { await fetch('/api/open-web', { method: 'POST' }); }
    async function openFolder() { await fetch('/api/open-folder', { method: 'POST' }); }

    async function toggleStartup() {
      const next = !(lastState && lastState.startupEnabled);
      const res = await fetch('/api/startup-toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enable: next })
      });
      const d = await res.json();
      showToast(d.enabled ? '⚡ PC를 켜면 바른 데스크가 자동 실행됩니다!' : '자동 실행이 해제되었습니다.');
      refreshStatus();
    }

    async function shutdownApp() {
      if (!confirm('바른 데스크 자동 동기화 엔진을 완전히 종료할까요?')) return;
      await fetch('/api/shutdown', { method: 'POST' }).catch(() => {});
      document.body.innerHTML = '<div style="text-align:center;padding:80px 20px;color:#A7F3D0;"><h2>💚 바른 데스크가 안전하게 종료되었습니다.</h2><p style="color:#94A3B8;font-size:13px;">다시 켜려면 바탕화면 초록 하트 아이콘을 더블클릭하세요.</p></div>';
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
          ? (st.clinicEmail + ' · 연결됨')
          : '연동 토큰 설정 필요 (⚙️ 간편 연결 설정)';

        const pill = document.getElementById('statusPill');
        const stTxt = document.getElementById('statusText');
        if (st.syncing) {
          pill.className = 'pill warn';
          stTxt.textContent = '동기화 중';
        } else if (st.azitConnected) {
          pill.className = 'pill';
          stTxt.textContent = '정상 작동 중';
        } else {
          pill.className = 'pill warn';
          stTxt.textContent = '연결 필요';
        }

        const azitEl = document.getElementById('azitStat');
        azitEl.textContent = st.azitConnected ? '정상 연결됨' : (st.azitError || '미연결');
        azitEl.className = 'stat-val ' + (st.azitConnected ? 'ok' : 'err');

        const sigEl = document.getElementById('sigmaStat');
        if (st.sigmaEnabled) {
          sigEl.textContent = st.sigmaConnected ? ('자동 ON (' + st.sigmaIntervalMin + '분)') : (st.sigmaMessage || '확인 필요');
          sigEl.className = 'stat-val ' + (st.sigmaConnected ? 'ok' : 'err');
          document.getElementById('sigmaScopeRow').style.display = 'flex';
        } else {
          sigEl.textContent = st.sigmaDetected ? '감지됨 (설정에서 켜기)' : '미사용 (폴더 모드)';
          sigEl.className = 'stat-val off';
          document.getElementById('sigmaScopeRow').style.display = 'none';
        }

        document.getElementById('folderStat').textContent = '감시 중 (' + (st.watchFolderName || '바른자동동기화') + ')';
        document.getElementById('resvStat').textContent = (st.activeReservationsCount || 0) + '명 자동 제외';

        const suBtn = document.getElementById('startupBtn');
        suBtn.textContent = st.startupEnabled ? '⚡ PC 자동실행: ON' : '⚡ PC 자동실행: OFF';
        suBtn.className = st.startupEnabled ? 'act-btn on' : 'act-btn';

        document.getElementById('nextSyncInfo').textContent = st.lastSyncTime
          ? ('최근: ' + st.lastSyncTime)
          : '';

        const listEl = document.getElementById('logList');
        if (!st.logs || st.logs.length === 0) {
          listEl.innerHTML = '<div style="text-align:center;color:#64748B;font-size:11px;padding:18px 8px;">아직 동기화 이력이 없습니다.<br>위 <b>[💚 지금 바로 원클릭 동기화]</b>를 누르거나 감시 폴더에 엑셀을 저장해 보세요.</div>';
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

    showGuide('sigma');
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

  // Single-instance check for normal / app-open launch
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
  console.log(" 💚 Barun Desk 2.0 — 바른 데스크 듀얼 자동동기화 에이전트");
  console.log("=========================================================");
  console.log(` - 아지트 서버 : ${cfg.serverUrl}`);
  console.log(` - 감시 폴더   : ${cfg.watchDir}`);
  console.log(` - 시그마 자동 : ${cfg.sigma.enabled ? `ON (${cfg.sigma.serverUrl})` : "OFF (폴더 감시 모드)"}`);

  const ping = await pingAzitServer(cfg);
  if (cliArgs.ping) {
    console.log(JSON.stringify({ azit: ping, sigmaEnabled: cfg.sigma.enabled }, null, 2));
    process.exit(ping.ok ? 0 : 1);
  }

  // CLI one-shot Sigma sync
  if (cliArgs.sigmaSync) {
    const res = await syncFromSigmaEmr(cfg, { scope: "days", lookbackDays: cfg.sigma.lookbackDays });
    console.log("[Barun Desk] 시그마 단발 동기화 완료:", JSON.stringify(res));
    process.exit(0);
  }

  let { doneDir, errDir } = ensureDirs(cfg.watchDir);
  const processingFiles = new Set();

  const state = {
    running: true,
    syncing: false,
    azitConnected: ping.ok,
    azitError: ping.ok ? "" : ping.error || `HTTP ${ping.status}`,
    clinicEmail: ping.data?.clinicEmail || "",
    activeReservationsCount: ping.data?.activeReservationsCount || 0,
    watchDir: cfg.watchDir,
    watchFolderName: path.basename(cfg.watchDir),
    serverUrl: cfg.serverUrl,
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

  // Probe Sigma EMR status on boot (non-blocking)
  async function refreshConnections() {
    const p = await pingAzitServer(cfg);
    state.azitConnected = p.ok;
    state.azitError = p.ok ? "" : p.error || `HTTP ${p.status}`;
    if (p.ok && p.data) {
      state.clinicEmail = p.data.clinicEmail || state.clinicEmail;
      state.activeReservationsCount = p.data.activeReservationsCount || 0;
    }

    const sigProbe = await probeSigmaEmr(cfg.sigma.serverUrl, cfg.sigma.apiKey);
    state.sigmaDetected = sigProbe.reachable;
    state.sigmaConnected = sigProbe.authenticated;
    state.sigmaMessage = sigProbe.message;
    state.sigmaEnabled = cfg.sigma.enabled;
    state.sigmaIntervalMin = cfg.sigma.intervalMinutes;
    state.startupEnabled = fs.existsSync(getStartupShortcutPath());
  }

  async function processExcelFile(fileName) {
    if (!isTargetExcelFile(fileName)) return false;
    if (!cfg.syncToken) return false;
    const fullPath = path.join(cfg.watchDir, fileName);
    if (processingFiles.has(fullPath) || !fs.existsSync(fullPath)) return false;
    try {
      if (fs.statSync(fullPath).isDirectory()) return false;
    } catch {
      return false;
    }

    processingFiles.add(fullPath);
    state.syncing = true;
    try {
      const stable = await waitForFileStable(fullPath);
      if (!stable) return false;

      const res = await uploadExcelToAzit(cfg, fullPath);
      const destPath = path.join(doneDir, `${timestampPrefix()}_${fileName}`);
      fs.renameSync(fullPath, destPath);

      const summary =
        res.mode === "reservations"
          ? `예약자 ${res.totalRows}명 동기화 (자동 제외 ${res.activeReservationsCount}명 활성)`
          : `${res.detectedEmr} · 환자 ${res.patientsUpserted}명 / 신규 내원 ${res.visitsInserted}건 반영`;

      state.activeReservationsCount = res.activeReservationsCount ?? state.activeReservationsCount;
      addLog(true, `📂 ${fileName}`, summary);
      console.log(`[${getKstTimeString()}] ✅ 폴더 동기화 완료: ${summary}`);

      if (!cliArgs.once) {
        showWindowsNotification("💚 바른 데스크 동기화 완료", `${fileName} — ${summary}`);
      }
      return true;
    } catch (err) {
      const errMsg = err?.message || String(err);
      addLog(false, `📂 ${fileName}`, errMsg);
      console.error(`[${getKstTimeString()}] ❌ 폴더 동기화 오류 (${fileName}):`, errMsg);
      try {
        if (fs.existsSync(fullPath)) {
          const errFilePath = path.join(errDir, `${timestampPrefix()}_${fileName}`);
          fs.renameSync(fullPath, errFilePath);
          fs.writeFileSync(`${errFilePath}.error.txt`, `${new Date().toISOString()}\n${errMsg}\n`, "utf8");
        }
      } catch {}
      return false;
    } finally {
      processingFiles.delete(fullPath);
      state.syncing = false;
    }
  }

  async function scanFolder() {
    let entries = [];
    try {
      entries = fs.readdirSync(cfg.watchDir);
    } catch {
      return 0;
    }
    let processedCount = 0;
    for (const f of entries) {
      const ok = await processExcelFile(f);
      if (ok) processedCount++;
    }
    return processedCount;
  }

  async function runSigmaSync(scopeOpt = "14", silent = false) {
    if (!cfg.sigma.enabled || !cfg.sigma.apiKey || !cfg.syncToken) return null;
    if (state.syncing) return null;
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
          ? `시그마 정상 연결 확인 (해당 기간 신규 내원 0건 · 예약 0건)`
          : `내원 ${res.patientsCount}건 (신규 ${res.visitsInserted}건) · 예약 ${res.reservationsCount}건 자동 반영`;

      addLog(true, `🏥 ${res.label}`, summary);
      console.log(`[${getKstTimeString()}] ✅ 시그마 자동동기화: ${summary}`);
      if (!silent && (res.visitsInserted > 0 || res.reservationsCount > 0)) {
        showWindowsNotification("💚 바른 데스크 시그마 자동동기화", summary);
      }
      return { ok: true, summary, res };
    } catch (err) {
      const errMsg = err?.message || String(err);
      addLog(false, "🏥 시그마 자동동기화", errMsg);
      console.error(`[${getKstTimeString()}] ❌ 시그마 동기화 오류:`, errMsg);
      return { ok: false, error: errMsg };
    } finally {
      state.syncing = false;
    }
  }

  // Initial checks
  await refreshConnections();
  await scanFolder();
  if (cliArgs.once) {
    if (cfg.sigma.enabled) await runSigmaSync("14", true);
    process.exit(0);
  }

  // Start Localhost-Only Cockpit HTTP Server (127.0.0.1:4770)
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
        if (fileName) setTimeout(() => processExcelFile(String(fileName)), 300);
      });
    } catch {}
  }

  function readJsonBody(req) {
    return new Promise((resolve) => {
      let body = "";
      req.on("data", (c) => (body += c));
      req.on("end", () => {
        try {
          resolve(JSON.parse(body || "{}"));
        } catch {
          resolve({});
        }
      });
    });
  }

  const server = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || "/", COCKPIT_URL);
    const p = reqUrl.pathname;

    if (p === "/favicon.svg" || p === "/barun-heart.svg") {
      const svgPath = path.join(ASSETS_DIR, "barun-heart.svg");
      if (fs.existsSync(svgPath)) {
        res.writeHead(200, { "Content-Type": "image/svg+xml" });
        res.end(fs.readFileSync(svgPath));
        return;
      }
    }

    if (p === "/barun-heart.png") {
      const pngPath = path.join(ASSETS_DIR, "barun-heart.png");
      if (fs.existsSync(pngPath)) {
        res.writeHead(200, { "Content-Type": "image/png" });
        res.end(fs.readFileSync(pngPath));
        return;
      }
    }

    if (p === "/api/status" && req.method === "GET") {
      state.startupEnabled = fs.existsSync(getStartupShortcutPath());
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify(state));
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
        serverUrl: String(body.serverUrl || cfg.serverUrl).trim().replace(/\/+$/, ""),
        syncToken: String(body.syncToken ?? cfg.syncToken).trim(),
        watchDir: String(body.watchDir || cfg.watchDir).trim() || getDefaultWatchDir(),
        sigma: {
          ...cfg.sigma,
          enabled: body.sigma?.enabled !== undefined ? Boolean(body.sigma.enabled) : cfg.sigma.enabled,
          serverUrl: String(body.sigma?.serverUrl || cfg.sigma.serverUrl).trim().replace(/\/+$/, ""),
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
          sigmaMessage: state.sigmaMessage,
          error: state.azitConnected ? "" : state.azitError,
        })
      );
      return;
    }

    if (p === "/api/sigma-detect" && req.method === "POST") {
      const localSigma = tryReadLocalSigmaConfig();
      const targetUrl = localSigma?.serverUrl || cfg.sigma.serverUrl || "https://192.168.45.146:57443";
      const targetKey = localSigma?.apiKey || cfg.sigma.apiKey || "";
      const probe = await probeSigmaEmr(targetUrl, targetKey);
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(
        JSON.stringify({
          ...probe,
          apiKey: targetKey,
        })
      );
      return;
    }

    if (p === "/api/import-downloads" && req.method === "POST") {
      const dlCfg = tryImportFromDownloads();
      if (!dlCfg) {
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: false, error: "다운로드 폴더에서 barun-desk-config.json을 찾지 못했습니다." }));
        return;
      }
      cfg = {
        ...cfg,
        serverUrl: String(dlCfg.serverUrl || cfg.serverUrl).trim().replace(/\/+$/, ""),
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
      const scope = String(body.scope || "14");
      const folderCount = await scanFolder();
      let summaryParts = [];
      if (folderCount > 0) summaryParts.push(`폴더 엑셀 ${folderCount}개 반영`);

      if (cfg.sigma.enabled && cfg.sigma.apiKey) {
        const sigRes = await runSigmaSync(scope, true);
        if (sigRes?.ok) {
          summaryParts.push(sigRes.summary);
        } else if (sigRes?.error) {
          res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({ ok: false, error: sigRes.error }));
          return;
        }
      }

      if (summaryParts.length === 0) {
        await refreshConnections();
        if (!state.azitConnected) {
          res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({ ok: false, error: state.azitError || "아지트 연동 토큰을 먼저 설정해 주세요." }));
          return;
        }
        summaryParts.push("폴더 스캔 완료 (새 엑셀 파일 없음 · 아지트 정상 연결됨)");
      }

      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ ok: true, summary: summaryParts.join(" · ") }));
      return;
    }

    if (p === "/api/open-folder" && req.method === "POST") {
      openFolderInExplorer(cfg.watchDir);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (p === "/api/open-web" && req.method === "POST") {
      openExternalUrl(`${cfg.serverUrl}/happycall`);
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

    // Default: Cockpit App HTML
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(renderCockpitHtml());
  });

  if (!cliArgs.noHud) {
    server.on("error", (err) => {
      console.error("[Barun Desk] 상태창 포트 오류:", err.message);
    });
    server.listen(STATUS_PORT, "127.0.0.1", () => {
      console.log(`[Barun Desk] 💚 초록 하트 조종석 실행됨: ${COCKPIT_URL}`);
      if (cliArgs.openApp && !cliArgs.background) {
        openCockpitAppWindow();
      }
    });
  }

  attachFolderWatcher();

  // Polling backup for folder watch
  setInterval(() => {
    scanFolder();
  }, cfg.pollIntervalMs);

  // Automatic Sigma EMR background sync timer
  let lastSigmaRunAt = 0;
  setInterval(() => {
    if (!cfg.sigma.enabled || !cfg.sigma.apiKey || !cfg.syncToken) return;
    const intervalMs = Math.max(2, cfg.sigma.intervalMinutes) * 60 * 1000;
    if (Date.now() - lastSigmaRunAt >= intervalMs) {
      lastSigmaRunAt = Date.now();
      runSigmaSync("14", false);
    }
  }, 30 * 1000);

  // Run one initial Sigma background sync 3 seconds after startup if enabled
  if (cfg.sigma.enabled && cfg.sigma.apiKey && cfg.syncToken) {
    setTimeout(() => {
      lastSigmaRunAt = Date.now();
      runSigmaSync("14", true);
    }, 3000);
  }
}

main().catch((err) => {
  console.error("[Barun Desk] 치명적 오류:", err);
  process.exit(1);
});
