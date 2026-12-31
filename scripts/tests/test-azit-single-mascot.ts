import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  AZIT_OFFICIAL_MASCOT,
  AZIT_SIGNATURE_VOICE,
  DEFAULT_PARTNER_CHARACTER,
  VOICE_PRESETS,
  buildVoiceSampleLine,
  formatKoreanSubject,
  getVoicePreset,
  normalizeCharacterConfig,
} from "@/lib/partnerCharacterCatalog";

const ROOT = process.cwd();

assert.equal(DEFAULT_PARTNER_CHARACTER.name, "아지트");
assert.equal(VOICE_PRESETS.length, 1);
assert.equal(VOICE_PRESETS[0].id, "azit_signature");
assert.equal(AZIT_SIGNATURE_VOICE.geminiVoice, "Zephyr");

const avatarsDir = path.join(ROOT, "public", "avatars");
const files = fs.readdirSync(avatarsDir).sort();
assert.deepEqual(files, [
  "azit-listening-motion.mp4",
  "azit-mascot.jpg",
  "azit-speaking-motion.mp4",
  "azit-thinking-motion.mp4",
  "azit-wink-motion.mp4",
]);

const customNamed = normalizeCharacterConfig({
  name: "  바른이  ",
  voicePresetId: "motif_shinchan" as any,
  voiceEngine: "browser_free" as any,
  avatar: {
    imageUrl: "/avatars/gold-tiger-3d.jpg",
    auraColor: "amber",
  } as any,
});
assert.equal(customNamed.name, "바른이");
assert.equal(customNamed.voicePresetId, "azit_signature");
assert.equal(customNamed.voiceEngine, "gemini_tts");
assert.equal(customNamed.avatar.imageUrl, AZIT_OFFICIAL_MASCOT.imageUrl);
assert.equal(getVoicePreset("anything_old").id, "azit_signature");

assert.equal(normalizeCharacterConfig({ name: "   " }).name, "아지트");
assert.equal(normalizeCharacterConfig({ name: "가나다라마바사아자차카타파하거너더" }).name.length, 16);
assert.equal(formatKoreanSubject("아지트"), "아지트가");
assert.equal(formatKoreanSubject("도둠"), "도둠이");
assert.ok(buildVoiceSampleLine("바른이").includes("바른이입니다."));

console.log("PASS: test-azit-single-mascot (custom name, 4 motions, single voice verified)");
