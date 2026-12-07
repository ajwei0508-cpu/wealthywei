#!/usr/bin/env node
/**
 * Barun Desk — 5-Second EMR Folder Auto-Sync Agent (Zero external dependencies)
 * Watches a local folder (default: Desktop\바른자동동기화) for OKChart / Hanisarang Excel/CSV exports
 * and uploads them automatically to wealthywei (/api/happycall/agent-sync) within 1 second.
 */

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import http from "node:http";
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_EXTS = new Set([".xlsx", ".xls", ".csv"]);
const CONFIG_PATH = path.join(__dirname, "barun-desk-config.json");
const STATUS_PORT = Number(process.env.BARUN_DESK_PORT || 4770);

function parseArgs(argv) {
  const args = { once: false, ping: false, dir: "", noHud: false };
  for (const a of argv) {
    if (a === "--once") args.once = true;
    else if (a === "--ping") args.ping = true;
    else if (a === "--no-hud") args.noHud = true;
    else if (a.startsWith("--dir=")) args.dir = a.slice(6).replace(/^["']|["']$/g, "");
  }
  return args;
}

function loadConfig(cliArgs) {
  let fileCfg = {};
  if (fs.existsSync(CONFIG_PATH)) {
    try {
      fileCfg = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8"));
    } catch (err) {
      console.error(`[Barun Desk] 설정 파일 파싱 오류 (${CONFIG_PATH}):`, err.message);
    }
  }

  const desktopDefault = path.join(os.homedir(), "Desktop", "바른자동동기화");
  const serverUrl = (
    process.env.BARUN_SERVER_URL ||
    fileCfg.serverUrl ||
    "http://localhost:3000"
  ).replace(/\/+$/, "");
  const syncToken = (process.env.BARUN_SYNC_TOKEN || fileCfg.syncToken || "").trim();
  const watchDir = (
    cliArgs.dir ||
    process.env.BARUN_WATCH_DIR ||
    fileCfg.watchDir ||
    desktopDefault
  ).trim();
  const pollIntervalMs = Number(fileCfg.pollIntervalMs || 2000);
  const sourceLabel = String(fileCfg.sourceLabel || `Barun Desk (${os.hostname()})`);

  return { serverUrl, syncToken, watchDir, pollIntervalMs, sourceLabel };
}

function ensureDirs(watchDir) {
  const doneDir = path.join(watchDir, "처리완료");
  const errDir = path.join(watchDir, "오류");
  fs.mkdirSync(watchDir, { recursive: true });
  fs.mkdirSync(doneDir, { recursive: true });
  fs.mkdirSync(errDir, { recursive: true });
  return { doneDir, errDir };
}

function timestampPrefix() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(
    d.getMinutes()
  )}${p(d.getSeconds())}`;
}

function isTargetExcelFile(fileName) {
  if (!fileName) return false;
  if (fileName.startsWith("~$") || fileName.startsWith(".")) return false;
  const ext = path.extname(fileName).toLowerCase();
  return ALLOWED_EXTS.has(ext);
}

async function waitForFileStable(filePath, retries = 8, delayMs = 400) {
  let prevSize = -1;
  for (let i = 0; i < retries; i++) {
    try {
      const st = fs.statSync(filePath);
      if (st.size > 0 && st.size === prevSize) {
        return true;
      }
      prevSize = st.size;
    } catch {
      return false;
    }
    await new Promise((r) => setTimeout(r, delayMs));
  }
  return fs.existsSync(filePath);
}

function showWindowsNotification(title, message) {
  if (process.platform !== "win32") return;
  const safeTitle = String(title).replace(/'/g, "''");
  const safeMsg = String(message).replace(/'/g, "''");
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

async function pingServer(cfg) {
  const res = await fetch(`${cfg.serverUrl}/api/happycall/agent-sync`, {
    method: "GET",
    headers: { Authorization: `Bearer ${cfg.syncToken}` },
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok && data.ok, status: res.status, data };
}

async function uploadExcelFile(cfg, filePath) {
  const fileName = path.basename(filePath);
  const buffer = fs.readFileSync(filePath);
  const form = new FormData();
  const blob = new Blob([buffer], { type: "application/octet-stream" });
  form.append("file", blob, fileName);
  form.append("source", cfg.sourceLabel);

  const res = await fetch(`${cfg.serverUrl}/api/happycall/agent-sync`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cfg.syncToken}`,
    },
    body: form,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(data.error || `HTTP ${res.status} 동기화 실패`);
  }
  return data;
}

function startStatusHud(cfg, state) {
  const server = http.createServer((req, res) => {
    if (req.url === "/api/status") {
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify(state));
      return;
    }
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    const rowsHtml = state.logs
      .slice(0, 15)
      .map(
        (l) =>
          `<div style="padding:10px 12px;border-radius:12px;background:#0B3A28;margin-bottom:8px;border:1px solid rgba(255,255,255,0.08)">
            <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:700;color:${
              l.ok ? "#6ee7b7" : "#fda4af"
            }">
              <span>${l.ok ? "✅" : "❌"} ${l.fileName}</span>
              <span style="color:#94a3b8;font-weight:400">${l.time}</span>
            </div>
            <div style="font-size:11px;color:#cbd5e1;margin-top:4px">${l.summary}</div>
          </div>`
      )
      .join("");

    res.end(`<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta http-equiv="refresh" content="5">
<title>Barun Desk 자동동기화</title></head>
<body style="margin:0;padding:16px;background:#031C13;color:#fff;font-family:'Malgun Gothic',sans-serif;">
  <div style="max-width:440px;margin:0 auto;">
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">
      <strong style="font-size:16px;color:#fbbf24;">⚡ Barun Desk 5초 자동동기화</strong>
      <span style="font-size:11px;padding:4px 10px;border-radius:99px;background:rgba(16,185,129,0.2);color:#6ee7b7;border:1px solid rgba(16,185,129,0.4);">감시 중</span>
    </div>
    <div style="background:#083021;border:1px solid rgba(255,255,255,0.1);border-radius:16px;padding:12px;font-size:12px;line-height:1.7;margin-bottom:14px;">
      <div><strong>감시 폴더:</strong> <span style="color:#67e8f9">${cfg.watchDir}</span></div>
      <div><strong>연동 서버:</strong> <span style="color:#a7f3d0">${cfg.serverUrl}</span></div>
      <div><strong>연결 계정:</strong> ${state.clinicEmail || "확인 중"}</div>
    </div>
    <div style="font-size:12px;font-weight:700;margin-bottom:8px;color:#cbd5e1;">최근 동기화 이력</div>
    ${rowsHtml || '<div style="font-size:12px;color:#64748b;padding:20px;text-align:center;">감시 폴더에 오케이차트·한의사랑 엑셀을 저장하면 1초 만에 자동 반영됩니다.</div>'}
  </div>
</body></html>`);
  });

  server.on("error", () => {
    // Ignore if port already in use
  });
  server.listen(STATUS_PORT, "127.0.0.1", () => {
    console.log(`[Barun Desk] 미니 상태창: http://localhost:${STATUS_PORT}`);
  });
}

async function main() {
  const cliArgs = parseArgs(process.argv.slice(2));
  const cfg = loadConfig(cliArgs);

  console.log("====================================================");
  console.log(" ⚡ Barun Desk — 5초 EMR 폴더 자동동기화 에이전트");
  console.log("====================================================");
  console.log(` - 연동 서버 : ${cfg.serverUrl}`);
  console.log(` - 감시 폴더 : ${cfg.watchDir}`);

  if (!cfg.syncToken) {
    console.error("\n[오류] 연동 토큰이 설정되지 않았습니다.");
    console.error("1. 웹 재내원 시스템(/happycall) → [Barun Desk 토큰 · 설정 파일 받기] 클릭");
    console.error(`2. 다운로드한 barun-desk-config.json을 아래 폴더에 복사하세요:\n   ${__dirname}`);
    process.exit(1);
  }

  const ping = await pingServer(cfg);
  if (!ping.ok) {
    console.error(`\n[연결 실패] 서버 인증 오류 (HTTP ${ping.status}): ${ping.data?.error || "토큰 확인 필요"}`);
    process.exit(1);
  }
  console.log(` - 인증 완료 : ${ping.data.clinicEmail} (예약자 ${ping.data.activeReservationsCount || 0}명 활성)\n`);

  if (cliArgs.ping) {
    process.exit(0);
  }

  const { doneDir, errDir } = ensureDirs(cfg.watchDir);
  const processing = new Set();
  const state = {
    running: true,
    clinicEmail: ping.data.clinicEmail,
    watchDir: cfg.watchDir,
    serverUrl: cfg.serverUrl,
    logs: [],
  };

  async function processFile(fileName) {
    if (!isTargetExcelFile(fileName)) return;
    const fullPath = path.join(cfg.watchDir, fileName);
    if (processing.has(fullPath) || !fs.existsSync(fullPath)) return;

    // Skip directories
    try {
      if (fs.statSync(fullPath).isDirectory()) return;
    } catch {
      return;
    }

    processing.add(fullPath);
    const timeStr = new Date().toLocaleTimeString("ko-KR");
    try {
      const stable = await waitForFileStable(fullPath);
      if (!stable) return;

      console.log(`[${timeStr}] 감지됨: ${fileName} → 자동 동기화 중...`);
      const res = await uploadExcelFile(cfg, fullPath);

      const destPath = path.join(doneDir, `${timestampPrefix()}_${fileName}`);
      fs.renameSync(fullPath, destPath);

      const summary =
        res.mode === "reservations"
          ? `예약자 ${res.totalRows}명 동기화 (자동 제외 ${res.activeReservationsCount}명 활성)`
          : `${res.detectedEmr} · 환자 ${res.patientsUpserted}명 / 신규 내원 ${res.visitsInserted}건 반영`;

      console.log(`[${timeStr}] ✅ 완료: ${summary}`);
      state.logs.unshift({ ok: true, fileName, time: timeStr, summary });
      state.logs = state.logs.slice(0, 30);

      if (!cliArgs.once) {
        showWindowsNotification("Barun Desk 자동동기화 완료", `${fileName}\n${summary}`);
      }
    } catch (err) {
      const errMsg = err?.message || String(err);
      console.error(`[${timeStr}] ❌ 오류 (${fileName}): ${errMsg}`);
      state.logs.unshift({ ok: false, fileName, time: timeStr, summary: errMsg });
      state.logs = state.logs.slice(0, 30);
      try {
        if (fs.existsSync(fullPath)) {
          const errFilePath = path.join(errDir, `${timestampPrefix()}_${fileName}`);
          fs.renameSync(fullPath, errFilePath);
          fs.writeFileSync(`${errFilePath}.error.txt`, `${new Date().toISOString()}\n${errMsg}\n`, "utf8");
        }
      } catch {}
    } finally {
      processing.delete(fullPath);
    }
  }

  async function scanFolder() {
    let entries = [];
    try {
      entries = fs.readdirSync(cfg.watchDir);
    } catch {
      return;
    }
    for (const f of entries) {
      await processFile(f);
    }
  }

  // Initial scan
  await scanFolder();
  if (cliArgs.once) {
    console.log("[Barun Desk] --once 단발 동기화 완료. 종료합니다.");
    process.exit(0);
  }

  if (!cliArgs.noHud) {
    startStatusHud(cfg, state);
  }

  console.log(`[Barun Desk] 폴더 감시 시작! 오케이차트·한의사랑에서 엑셀을 저장하세요.`);
  console.log(`             감시 경로: ${cfg.watchDir}\n`);

  try {
    fs.watch(cfg.watchDir, (_eventType, fileName) => {
      if (fileName) {
        setTimeout(() => processFile(String(fileName)), 300);
      }
    });
  } catch (err) {
    console.warn("[Barun Desk] fs.watch 폴백 -> 폴링 모드로 동작:", err.message);
  }

  setInterval(() => {
    scanFolder();
  }, Math.max(1000, cfg.pollIntervalMs));
}

main().catch((err) => {
  console.error("[Barun Desk] 치명적 오류:", err);
  process.exit(1);
});
