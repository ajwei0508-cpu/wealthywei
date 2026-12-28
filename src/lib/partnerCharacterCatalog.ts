import type {
  PartnerAvatarAuraColor,
  PartnerAvatarConfig,
  PartnerCharacterConfig,
  PartnerVoiceCategory,
  PartnerVoiceEngine,
  PartnerVoicePresetId,
} from "@/types/aiPartner";

export interface PartnerVoicePreset {
  id: PartnerVoicePresetId;
  category: PartnerVoiceCategory;
  label: string;
  tagline: string;
  badge: string;
  sampleLine: string;
  geminiVoice: string;
  geminiStyle: string;
  browserGender: "female" | "male";
  browserPitch: number;
  browserRate: number;
  promptPersonaGuide: string;
  recommendedName: string;
  recommendedAvatar: PartnerAvatarConfig;
}

export const AZIT_OFFICIAL_MASCOT = {
  name: "아지트",
  imageUrl: "/avatars/azit-mascot.jpg",
  videoUrl: "/avatars/azit-wink-motion.mp4",
  thinkingVideoUrl: "/avatars/azit-thinking-motion.mp4",
} as const;

export const AZIT_SIGNATURE_VOICE: PartnerVoicePreset = {
  id: "azit_signature",
  category: "아지트 공식",
  label: "아지트 전용 목소리",
  tagline: "맑고 따뜻하며 자신감을 불어넣는 한의원 전담 파트너 톤",
  badge: "아지트 공식",
  sampleLine:
    "안녕하세요 원장님! 아지트입니다. 오늘 우리 한의원에서 가장 먼저 챙길 핵심만 깔끔하게 정리해 두었어요!",
  geminiVoice: "Zephyr",
  geminiStyle:
    "Warm, bright, clear, reassuring Korean AI companion mascot voice with gentle uplifting confidence, crisp modern Seoul cadence, friendly and trustworthy without being overly stiff or childish",
  browserGender: "female",
  browserPitch: 1.08,
  browserRate: 1.03,
  promptPersonaGuide:
    "따뜻하고 명쾌하며 원장님께 자신감을 불어넣는 한의원 전담 파트너 '아지트'로서, 친근하면서도 단정한 존댓말로 핵심 숫자와 바로 실행할 1가지를 깔끔하게 정리하세요.",
  recommendedName: "아지트",
  recommendedAvatar: {
    imageUrl: AZIT_OFFICIAL_MASCOT.imageUrl,
    videoUrl: AZIT_OFFICIAL_MASCOT.videoUrl,
    thinkingVideoUrl: AZIT_OFFICIAL_MASCOT.thinkingVideoUrl,
    auraColor: "emerald",
  },
};

export const VOICE_PRESETS: PartnerVoicePreset[] = [AZIT_SIGNATURE_VOICE];

export const AVATAR_OPTIONS = {
  auraColors: [
    { id: "emerald" as PartnerAvatarAuraColor, label: "에메랄드 (기본)", hex: "#10B981" },
    { id: "amber" as PartnerAvatarAuraColor, label: "골드", hex: "#F59E0B" },
    { id: "sky" as PartnerAvatarAuraColor, label: "스카이 블루", hex: "#38BDF8" },
    { id: "rose" as PartnerAvatarAuraColor, label: "로즈 핑크", hex: "#EC4899" },
    { id: "violet" as PartnerAvatarAuraColor, label: "바이올렛", hex: "#A78BFA" },
    { id: "sunset" as PartnerAvatarAuraColor, label: "선셋 코랄", hex: "#FB7185" },
  ],
};

export const AURA_HEX_MAP: Record<PartnerAvatarAuraColor, { primary: string; glow: string }> = {
  emerald: { primary: "#10B981", glow: "rgba(16,185,129,0.42)" },
  amber: { primary: "#F59E0B", glow: "rgba(245,158,11,0.42)" },
  sunset: { primary: "#FB7185", glow: "rgba(251,113,133,0.44)" },
  sky: { primary: "#38BDF8", glow: "rgba(56,189,248,0.42)" },
  rose: { primary: "#EC4899", glow: "rgba(236,72,153,0.42)" },
  violet: { primary: "#A78BFA", glow: "rgba(167,139,250,0.42)" },
};

const VALID_AURA = new Set<string>(AVATAR_OPTIONS.auraColors.map((v) => v.id));

export const DEFAULT_PARTNER_CHARACTER: PartnerCharacterConfig = {
  name: AZIT_OFFICIAL_MASCOT.name,
  voicePresetId: "azit_signature",
  voiceEngine: "gemini_tts",
  autoSpeakInVoiceMode: true,
  applySpeechStyle: true,
  avatar: {
    imageUrl: AZIT_OFFICIAL_MASCOT.imageUrl,
    videoUrl: AZIT_OFFICIAL_MASCOT.videoUrl,
    thinkingVideoUrl: AZIT_OFFICIAL_MASCOT.thinkingVideoUrl,
    auraColor: "emerald",
  },
  updatedAt: new Date(0).toISOString(),
};

export function getVoicePreset(_id?: string | null): PartnerVoicePreset {
  return AZIT_SIGNATURE_VOICE;
}

/**
 * 아지트 공식 단일 마스코트·전용 목소리 정규화
 * (기존 저장된 구 마스코트/구 이름도 모두 공식 '아지트' 마스코트와 전용 목소리로 자동 통일)
 */
export function normalizeCharacterConfig(
  raw?: Partial<PartnerCharacterConfig> | null
): PartnerCharacterConfig {
  const voiceEngine: PartnerVoiceEngine =
    raw?.voiceEngine === "browser_free" ? "browser_free" : "gemini_tts";

  const a = (raw?.avatar || {}) as Partial<PartnerAvatarConfig>;
  const auraColor: PartnerAvatarAuraColor =
    a.auraColor && VALID_AURA.has(a.auraColor) ? a.auraColor : "emerald";

  return {
    name: AZIT_OFFICIAL_MASCOT.name,
    voicePresetId: "azit_signature",
    voiceEngine,
    autoSpeakInVoiceMode: raw?.autoSpeakInVoiceMode !== false,
    applySpeechStyle: raw?.applySpeechStyle !== false,
    avatar: {
      imageUrl: AZIT_OFFICIAL_MASCOT.imageUrl,
      videoUrl: AZIT_OFFICIAL_MASCOT.videoUrl,
      thinkingVideoUrl: AZIT_OFFICIAL_MASCOT.thinkingVideoUrl,
      auraColor,
    },
    updatedAt:
      typeof raw?.updatedAt === "string" && raw.updatedAt
        ? raw.updatedAt
        : new Date().toISOString(),
  };
}

/**
 * TTS 음성 합성 전 마크다운 기호·내부 태그·URL·이모지 정리 (최대 420자)
 */
export function cleanTextForSpeech(raw: unknown, maxLen = 420): string {
  return String(raw ?? "")
    .replace(/\[\[[\s\S]*?\]\]/g, " ")
    .replace(/\[현재 보는 화면:[^\]]+\]/g, " ")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[#*_`~>|]/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

/**
 * Gemini Interactions REST 응답에서 마지막 audio base64 데이터 추출
 */
export function extractAudioBase64FromInteraction(json: any): string | null {
  if (!json || typeof json !== "object") return null;
  if (typeof json?.output_audio?.data === "string" && json.output_audio.data) {
    return json.output_audio.data;
  }
  const steps = Array.isArray(json?.steps) ? json.steps : [];
  for (let i = steps.length - 1; i >= 0; i--) {
    const step = steps[i];
    if (step?.type !== "model_output") continue;
    const contents = Array.isArray(step?.content) ? step.content : [];
    for (let j = contents.length - 1; j >= 0; j--) {
      const part = contents[j];
      if (part?.type === "audio" && typeof part?.data === "string" && part.data) {
        return part.data;
      }
    }
  }
  return null;
}
