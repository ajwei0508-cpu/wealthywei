#!/usr/bin/env node
/**
 * 아지트 통합 폐쇄 루프 검증기 (npm run verify)
 * 1) 보안·의료법 자동 감사 (scripts/security-audit.mjs)
 * 2) TypeScript 전체 타입 검사 (tsc --noEmit)
 * 3) 핵심 단위 테스트 일괄 실행 (scripts/tests/test-*.ts)
 * 4) 선택 옵션(--build): 프로덕션 빌드까지 검증
 */

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const ROOT = process.cwd();
const args = new Set(process.argv.slice(2));
const testsOnly = args.has("--tests-only");
const withBuild = args.has("--build");

const isWin = process.platform === "win32";
const npmCmd = isWin ? "npm.cmd" : "npm";
const npxCmd = isWin ? "npx.cmd" : "npx";

const results = [];

function runStep(label, cmd, cmdArgs) {
  const start = Date.now();
  console.log(`\n=== [VERIFY] ${label} ===`);
  const res = isWin && (cmd.endsWith(".cmd") || cmd.endsWith(".bat"))
    ? spawnSync("cmd.exe", ["/d", "/s", "/c", cmd, ...cmdArgs], {
        cwd: ROOT,
        stdio: "inherit",
      })
    : spawnSync(cmd, cmdArgs, {
        cwd: ROOT,
        stdio: "inherit",
      });
  const elapsedSec = ((Date.now() - start) / 1000).toFixed(1);
  const ok = res.status === 0;
  results.push({ label, ok, elapsedSec });
  if (!ok) {
    console.error(`❌ FAILED: ${label} (${elapsedSec}s)`);
    process.exit(res.status || 1);
  }
}

const totalStart = Date.now();

if (!testsOnly) {
  runStep("1. Security & Compliance Audit", npmCmd, ["run", "audit:security"]);
  runStep("2. TypeScript Type Check", npxCmd, ["tsc", "--noEmit"]);
}

const testsDir = path.join(ROOT, "scripts", "tests");
if (fs.existsSync(testsDir)) {
  const testFiles = fs
    .readdirSync(testsDir)
    .filter((f) => f.startsWith("test-") && (f.endsWith(".ts") || f.endsWith(".mjs")))
    .sort();

  for (const file of testFiles) {
    const fullPath = path.join(testsDir, file);
    if (file.endsWith(".mjs")) {
      runStep(`Test: ${file}`, process.execPath, [fullPath]);
    } else {
      runStep(`Test: ${file}`, npxCmd, ["--yes", "tsx", fullPath]);
    }
  }
}

if (withBuild) {
  runStep("Production Build", npmCmd, ["run", "build"]);
}

const totalSec = ((Date.now() - totalStart) / 1000).toFixed(1);
console.log("\n========================================");
console.log(`✅ ALL VERIFICATION GATES PASSED (${results.length} steps in ${totalSec}s)`);
for (const r of results) {
  console.log(`   ✓ ${r.label} (${r.elapsedSec}s)`);
}
console.log("========================================");
