import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import manifestFn from "@/app/manifest";

const ROOT = process.cwd();

function readPngSize(filePath: string): { width: number; height: number } {
  const buf = fs.readFileSync(filePath);
  // PNG signature: 89 50 4E 47 0D 0A 1A 0A
  assert.equal(buf.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", `Not a valid PNG: ${filePath}`);
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

// 1. Web App Manifest (PWA / Android TWA core)
const manifest = manifestFn();
assert.equal(manifest.display, "standalone");
assert.equal(manifest.theme_color, "#031C13");
assert.equal(manifest.background_color, "#031C13");
assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 3);
assert.ok(manifest.icons.some((i) => i.sizes === "192x192"));
assert.ok(manifest.icons.some((i) => i.sizes === "512x512" && i.purpose === "maskable"));
assert.ok(Array.isArray(manifest.shortcuts) && manifest.shortcuts.length >= 2);

// 2. Real PNG icons in public/icons/ with exact pixel dimensions
assert.deepEqual(readPngSize(path.join(ROOT, "public/icons/icon-192.png")), { width: 192, height: 192 });
assert.deepEqual(readPngSize(path.join(ROOT, "public/icons/icon-512.png")), { width: 512, height: 512 });
assert.deepEqual(readPngSize(path.join(ROOT, "public/icons/icon-maskable-512.png")), { width: 512, height: 512 });

// 3. Offline fallback & Service Worker (Google Play Policy 4.3 defense, zero /api caching)
const swSrc = fs.readFileSync(path.join(ROOT, "public/sw.js"), "utf8");
assert.ok(swSrc.includes("/offline.html"), "sw.js must precache branded offline.html");
assert.ok(swSrc.includes('url.pathname.startsWith("/api/")'), "sw.js must never cache private /api/* routes");
assert.ok(fs.existsSync(path.join(ROOT, "public/offline.html")));

// 4. Digital Asset Links JSON valid structure
const assetLinksRaw = fs.readFileSync(path.join(ROOT, "public/.well-known/assetlinks.json"), "utf8");
const assetLinks = JSON.parse(assetLinksRaw);
assert.ok(Array.isArray(assetLinks) && assetLinks.length >= 1);
assert.equal(assetLinks[0].target.namespace, "android_app");
assert.equal(assetLinks[0].target.package_name, "com.barunconsulting.azit");

// 5. Public Legal & Account Deletion pages exist and contain mandatory disclosures
const privacySrc = fs.readFileSync(path.join(ROOT, "src/app/privacy/page.tsx"), "utf8");
assert.ok(privacySrc.includes("개인정보처리방침"));
assert.ok(privacySrc.includes("/account-deletion"));
assert.ok(privacySrc.includes("AES-256-GCM"));

const termsSrc = fs.readFileSync(path.join(ROOT, "src/app/terms/page.tsx"), "utf8");
assert.ok(termsSrc.includes("의료기기"));
assert.ok(termsSrc.includes("제56조"));

const delPageSrc = fs.readFileSync(path.join(ROOT, "src/app/account-deletion/page.tsx"), "utf8");
assert.ok(delPageSrc.includes("/api/account/deletion-request"));
assert.ok(delPageSrc.includes("영구 파기"));

const delApiSrc = fs.readFileSync(path.join(ROOT, "src/app/api/account/deletion-request/route.ts"), "utf8");
assert.ok(delApiSrc.includes("requireClinicAuth"));
assert.ok(delApiSrc.includes("writeDirectorEncryptedJson"));

// Login screen publicly links to all 3 legal URLs
const homeSrc = fs.readFileSync(path.join(ROOT, "src/app/page.tsx"), "utf8");
assert.ok(homeSrc.includes('href="/privacy"'));
assert.ok(homeSrc.includes('href="/terms"'));
assert.ok(homeSrc.includes('href="/account-deletion"'));

// 6. Google Play Store exact graphic assets & TWA manifest
assert.deepEqual(readPngSize(path.join(ROOT, "play-store/assets/app-icon-512.png")), {
  width: 512,
  height: 512,
});
assert.deepEqual(
  readPngSize(path.join(ROOT, "play-store/assets/feature-graphic-1024x500.png")),
  { width: 1024, height: 500 }
);

const shotsDir = path.join(ROOT, "play-store/assets/screenshots");
const shotFiles = fs.readdirSync(shotsDir).filter((f) => f.endsWith(".png"));
assert.ok(shotFiles.length >= 4, "Need at least 4 phone screenshots");
for (const sf of shotFiles) {
  const sz = readPngSize(path.join(shotsDir, sf));
  assert.equal(sz.width, 1080, `${sf} width must be 1080`);
  assert.equal(sz.height, 1920, `${sf} height must be 1920`);
}

const twaManifest = JSON.parse(
  fs.readFileSync(path.join(ROOT, "android-twa/twa-manifest.json"), "utf8")
);
assert.equal(twaManifest.packageId, "com.barunconsulting.azit");
assert.equal(twaManifest.host, "wealthywei.vercel.app");

// 7. Submission kit compliance: zero medical-law banned claims, Business category enforced
const kitText = fs.readFileSync(path.join(ROOT, "play-store/PLAY_STORE_SUBMISSION_KIT.md"), "utf8");
assert.ok(kitText.includes("비즈니스 (Business)"));
for (const banned of ["100% 완치", "부작용 없음", "무조건 낫"]) {
  assert.ok(!kitText.includes(banned), `Banned medical claim found in submission kit: ${banned}`);
}

console.log(
  `PASS: test-play-store-ready (manifest, icons 192/512/maskable, feature graphic 1024x500, ${shotFiles.length} screenshots 1080x1920, legal pages, TWA & compliance verified)`
);
