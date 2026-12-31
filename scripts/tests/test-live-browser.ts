import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  detectLiveBrowserChatIntent,
  validatePublicBrowserUrl,
} from "@/lib/liveBrowserUrl";

const ROOT = process.cwd();

assert.equal(validatePublicBrowserUrl("https://www.naver.com").ok, true);
assert.equal(validatePublicBrowserUrl("map.naver.com").url, "https://map.naver.com/");
assert.equal(validatePublicBrowserUrl("https://www.saramin.co.kr/zf_user/").ok, true);

for (const bad of [
  "http://localhost:3000",
  "http://127.0.0.1:8080/admin",
  "http://10.0.0.1/internal",
  "http://192.168.0.1/router",
  "http://172.16.0.5/",
  "http://169.254.169.254/latest/meta-data/",
  "file:///C:/Windows/System32/drivers/etc/hosts",
  "javascript:alert(1)",
  "data:text/html,<script>alert(1)</script>",
]) {
  assert.equal(validatePublicBrowserUrl(bad).ok, false, `Should block ${bad}`);
}

const naverPlace = detectLiveBrowserChatIntent(
  "네이버 플레이스 들어가서 대전 바른한의원 리뷰 확인해줘"
);
assert.equal(naverPlace.trigger, true);
assert.equal(naverPlace.url, "https://map.naver.com");
assert.equal(naverPlace.autoRun, true);

const justOpen = detectLiveBrowserChatIntent("라이브 브라우저 열어줘");
assert.equal(justOpen.trigger, true);
assert.equal(justOpen.autoRun, false);

for (const normal of [
  "오늘 재내원 이탈 환자 몇 명이야?",
  "오케이차트 열어줘",
  "VIP 환자 문자 초안 만들어줘",
  "이번 달 매출 분석해줘",
]) {
  assert.equal(detectLiveBrowserChatIntent(normal).trigger, false);
}

const engineSrc = fs.readFileSync(path.join(ROOT, "src/lib/liveBrowserEngine.ts"), "utf8");
assert.ok(!/failoverRegions\s*:/.test(engineSrc));
assert.ok(engineSrc.includes("google-chrome"));

const sidebarSrc = fs.readFileSync(path.join(ROOT, "src/components/AzitUnifiedSidebar.tsx"), "utf8");
assert.ok(!sidebarSrc.includes("handlePartnerNav('browser')"));

const routeSrc = fs.readFileSync(
  path.join(ROOT, "src/app/api/ai-partner/browser/route.ts"),
  "utf8"
);
assert.ok(routeSrc.includes("requireClinicAuth({ allowStaff: false })"));
assert.ok(routeSrc.includes("if (!auth.isMaster)"));

console.log("PASS: test-live-browser (Hobby-safe, Chrome-ready, SSRF & Master lock verified)");
