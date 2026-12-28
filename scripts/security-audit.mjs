#!/usr/bin/env node
/**
 * Permanent Security & Compliance Regression Gate for wealthywei (Azit 2.0)
 * Executed automatically before every `npm run build` (`prebuild`).
 * Exit code 1 blocks build/deployment if any P0/compliance regression is reintroduced.
 */

import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, "src");
const API_DIR = path.join(SRC_DIR, "app", "api");

// Explicit allowlist of API routes that do NOT use standard NextAuth session guards directly
const PUBLIC_OR_CUSTOM_AUTH_ROUTES = new Map([
  ["auth/[...nextauth]/route.ts", "NextAuth handler"],
  ["happycall/agent-sync/route.ts", "Bearer token via verifyBarunDeskToken"],
  ["cron/backup-logs/route.ts", "CRON_SECRET fail-closed check"],
  ["analytics/route.ts", "Session-checked with anonymous action allowlist"],
]);

const AUTH_GUARD_RE =
  /(requireClinicAuth|requireMaster|getServerSession|verifyFirstVisitAccess|verifyCareerFinderAccess|verifyBarunDeskToken|CRON_SECRET)/;

const FORBIDDEN_PATTERNS = [
  {
    name: "Hardcoded Supabase JWT",
    re: /eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/,
    dirs: [SRC_DIR],
  },
  {
    name: "Wildcard CORS header",
    re: /Access-Control-Allow-Origin['"]?\s*[:=]\s*['"]\*/,
    dirs: [API_DIR],
  },
  {
    name: "Dangerous email account linking",
    re: /allowDangerousEmailAccountLinking\s*:\s*true/,
    dirs: [SRC_DIR],
  },
  {
    name: "Clinical safety violation (diarrhea = detox / continue drinking)",
    re: /(설사를\s*많이\s*할\s*수\s*록|노폐물\s*배출하는\s*과정|불편해도\s*꾸준히\s*복용)/,
    dirs: [SRC_DIR],
  },
  {
    name: "Unlawful refund blocking script",
    re: /(무조건\s*환불을\s*막아라|어떤\s*사유로도\s*환불이\s*되지\s*않습니다)/,
    dirs: [SRC_DIR],
  },
  {
    name: "Exposed legacy patient names in client source",
    re: /(최재헌\s*약상담|이양자불면|이미영\s*람세이|백영순\s*(내장지방|약상담))/,
    dirs: [SRC_DIR],
  },
  {
    name: "Local filesystem write in serverless code (fs.writeFileSync)",
    re: /\b(writeFileSync|appendFileSync)\s*\(/,
    dirs: [API_DIR, path.join(SRC_DIR, "lib")],
  },
  {
    name: "Direct browser Supabase table/storage access",
    re: /\bsupabase\s*\.\s*(from|storage)\s*\(/,
    dirs: [
      path.join(SRC_DIR, "app"),
      path.join(SRC_DIR, "components"),
      path.join(SRC_DIR, "context"),
    ],
    excludeSubpath: `${path.sep}app${path.sep}api${path.sep}`,
  },
  {
    name: "Public Supabase Storage bucket creation (public: true)",
    re: /createBucket\s*\([\s\S]{0,120}public\s*:\s*true/,
    dirs: [SRC_DIR],
  },
];

function walkFiles(dir) {
  let results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results = results.concat(walkFiles(full));
    } else if (/\.(ts|tsx|js|jsx|mjs)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

const failures = [];

// 1. Check next.config.ts does not silence TypeScript errors
const nextConfigPath = path.join(ROOT, "next.config.ts");
if (fs.existsSync(nextConfigPath)) {
  const cfg = fs.readFileSync(nextConfigPath, "utf8");
  if (/ignoreBuildErrors\s*:\s*true/.test(cfg)) {
    failures.push("[next.config.ts] ignoreBuildErrors: true is forbidden.");
  }
}

// 2. Check all API routes have authentication guards & no broken orphan filenames
const apiFiles = walkFiles(API_DIR).filter((f) => path.basename(f) === "route.ts" || f.includes("route.ts"));
for (const full of apiFiles) {
  const rel = path.relative(API_DIR, full).replace(/\\/g, "/");
  if (rel.includes("\\") || rel.includes("]route.ts")) {
    failures.push(`[API orphan] Malformed route filename detected: ${rel}`);
    continue;
  }
  if (!rel.endsWith("route.ts")) continue;
  if (PUBLIC_OR_CUSTOM_AUTH_ROUTES.has(rel)) {
    const content = fs.readFileSync(full, "utf8");
    if (rel === "cron/backup-logs/route.ts" && !/if\s*\(\s*!cronSecret\s*\)/.test(content)) {
      failures.push(`[API auth] ${rel} must fail closed when CRON_SECRET is missing.`);
    }
    continue;
  }
  const content = fs.readFileSync(full, "utf8");
  if (!AUTH_GUARD_RE.test(content)) {
    failures.push(`[API auth] Missing authentication guard in src/app/api/${rel}`);
  }
}

// 3. Check happycall/contact explicitly scopes by user_email
const contactPath = path.join(API_DIR, "happycall", "contact", "route.ts");
if (fs.existsSync(contactPath)) {
  const content = fs.readFileSync(contactPath, "utf8");
  if (!/\.eq\(\s*["']user_email["']/.test(content)) {
    failures.push("[IDOR guard] happycall/contact/route.ts must scope patient query by user_email.");
  }
}

// 4. Check staff DELETE / happycall upload DELETE disallow staff
for (const rel of ["happycall/upload/route.ts", "happycall/reset/route.ts"]) {
  const p = path.join(API_DIR, rel);
  if (fs.existsSync(p)) {
    const content = fs.readFileSync(p, "utf8");
    if (!/allowStaff\s*:\s*false/.test(content)) {
      failures.push(`[RBAC guard] ${rel} must enforce allowStaff: false for destructive actions.`);
    }
  }
}

// 5. Scan forbidden patterns
for (const rule of FORBIDDEN_PATTERNS) {
  for (const dir of rule.dirs) {
    for (const full of walkFiles(dir)) {
      if (rule.excludeSubpath && full.includes(rule.excludeSubpath)) continue;
      const content = fs.readFileSync(full, "utf8");
      if (rule.re.test(content)) {
        const rel = path.relative(ROOT, full).replace(/\\/g, "/");
        failures.push(`[${rule.name}] ${rel}`);
      }
    }
  }
}

// 6. Strict per-director secret isolation for all /api/ai-partner routes (no staff, no viewAs)
const aiPartnerApiDir = path.join(API_DIR, "ai-partner");
for (const full of walkFiles(aiPartnerApiDir)) {
  if (path.basename(full) !== "route.ts") continue;
  const rel = path.relative(ROOT, full).replace(/\\/g, "/");
  const content = fs.readFileSync(full, "utf8");
  if (!/requireClinicAuth\s*\(\s*\{\s*allowStaff\s*:\s*false\s*\}\s*\)/.test(content)) {
    failures.push(`[Director privacy] ${rel} must enforce requireClinicAuth({ allowStaff: false }).`);
  }
  if (/\bviewAs\b/.test(content)) {
    failures.push(`[Director privacy] ${rel} must never allow cross-account viewAs sharing.`);
  }
}

// 7. Encrypted per-director storage enforcement
for (const rel of ["src/lib/aiPartnerEngine.ts", "src/lib/cardStorage.ts"]) {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) continue;
  const content = fs.readFileSync(full, "utf8");
  if (!/writeDirectorEncryptedJson/.test(content)) {
    failures.push(`[Director encryption] ${rel} must use writeDirectorEncryptedJson.`);
  }
}

if (failures.length > 0) {
  console.error("\n❌ SECURITY & COMPLIANCE AUDIT FAILED:");
  for (const f of failures) {
    console.error("  - " + f);
  }
  console.error(`\nTotal violations: ${failures.length}\n`);
  process.exit(1);
}

console.log(
  `✅ SECURITY AUDIT PASSED (${apiFiles.length} API routes scanned, 0 critical violations)`
);
