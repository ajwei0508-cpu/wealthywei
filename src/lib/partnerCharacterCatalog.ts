import type {
  PartnerAvatarAccessory,
  PartnerAvatarAuraColor,
  PartnerAvatarConfig,
  PartnerAvatarEyeStyle,
  PartnerAvatarEyebrows,
  PartnerAvatarFaceShape,
  PartnerAvatarHairStyle,
  PartnerAvatarOutfit,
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

export const AVATAR_IMAGE_PRESETS: Array<{
  id: string;
  label: string;
  badge: string;
  url: string;
  videoUrl?: string;
}> = [
  {
    id: "dodum",
    label: "도듬 윙크 모션 (기본)",
    badge: "LIVE 모션",
    url: "/avatars/dodum-mascot.jpg",
    videoUrl: "/avatars/dodum-wink-motion.mp4",
  },
  {
    id: "gold_tiger",
    label: "자신감 골드 호랑이",
    badge: "호랑이 기운",
    url: "/avatars/gold-tiger-3d.jpg",
  },
  {
    id: "emerald_tiger",
    label: "에메랄드 백호",
    badge: "백호 리더십",
    url: "/avatars/emerald-tiger-3d.jpg",
  },
  {
    id: "hero_sprout",
    label: "망토 히어로 새싹이",
    badge: "히어로",
    url: "/avatars/hero-sprout-3d.jpg",
  },
  {
    id: "hanui_sprout",
    label: "말랑 한방 새싹이",
    badge: "말랑 3D",
    url: "/avatars/hanui-sprout-3d.jpg",
  },
  {
    id: "pixar_secretary",
    label: "픽사 3D 수석 비서",
    badge: "수석 비서",
    url: "/avatars/pixar-secretary-3d.jpg",
  },
  {
    id: "playful_kid",
    label: "볼 통통 5살 (짱구 모티브)",
    badge: "짱구 모티브",
    url: "/avatars/playful-kid-3d.jpg",
  },
  {
    id: "hanui_master",
    label: "한의 도사 스승님",
    badge: "한의 멘토",
    url: "/avatars/hanui-master-3d.jpg",
  },
];

export const VOICE_PRESETS: PartnerVoicePreset[] = [
  {
    id: "adult_female_secretary",
    category: "성인 여성",
    label: "차분한 수석 비서",
    tagline: "또렷하고 신뢰감 있는 성인 여성 톤",
    badge: "공식 마스코트",
    sampleLine: "원장님, 오늘 재내원 확인이 필요한 환자분과 주요 매출 흐름을 깔끔하게 정리해 두었습니다.",
    geminiVoice: "Kore",
    geminiStyle: "calm, poised, articulate Korean executive secretary tone, warm yet crisp",
    browserGender: "female",
    browserPitch: 1.0,
    browserRate: 1.02,
    promptPersonaGuide: "품격 있고 차분한 수석 비서처럼 간결하고 단정한 존댓말로 핵심 숫자부터 정리하세요.",
    recommendedName: "도듬",
    recommendedAvatar: {
      imageUrl: "/avatars/dodum-mascot.jpg",
      videoUrl: "/avatars/dodum-wink-motion.mp4",
      faceShape: "oval",
      skinTone: "#F6D7C3",
      hairStyle: "bob",
      hairColor: "#26201D",
      eyebrows: "gentle",
      eyeStyle: "calm",
      outfit: "hanui_gown",
      accessory: "stethoscope",
      auraColor: "emerald",
    },
  },
  {
    id: "adult_female_bright",
    category: "성인 여성",
    label: "밝은 상담 실장",
    tagline: "환하고 에너지 넘치는 성인 여성 톤",
    badge: "인기",
    sampleLine: "안녕하세요 원장님! 오늘도 기분 좋게 시작해 볼까요? 먼저 챙길 미션 두 가지를 준비했어요!",
    geminiVoice: "Zephyr",
    geminiStyle: "bright, upbeat, encouraging friendly clinic manager tone in Korean",
    browserGender: "female",
    browserPitch: 1.12,
    browserRate: 1.06,
    promptPersonaGuide: "밝고 활기찬 상담 실장처럼 원장님의 기운을 북돋는 친근한 존댓말로 안내하세요.",
    recommendedName: "서윤 실장",
    recommendedAvatar: {
      imageUrl: "/avatars/pixar-secretary-3d.jpg",
      faceShape: "round",
      skinTone: "#FCE1D0",
      hairStyle: "long_wave",
      hairColor: "#5C3A28",
      eyebrows: "gentle",
      eyeStyle: "sparkle",
      outfit: "hanui_gown",
      accessory: "headset",
      auraColor: "rose",
    },
  },
  {
    id: "adult_male_director",
    category: "성인 남성",
    label: "듬직한 경영 참모",
    tagline: "낮고 안정적인 성인 남성 전문가 톤",
    badge: "에메랄드 백호",
    sampleLine: "원장님, 데이터로 보면 지금 가장 먼저 손볼 곳은 재내원 누수 구간입니다. 바로 순서 잡겠습니다.",
    geminiVoice: "Charon",
    geminiStyle: "deep, authoritative, composed male strategic advisor tone in Korean",
    browserGender: "male",
    browserPitch: 0.85,
    browserRate: 0.98,
    promptPersonaGuide: "든든한 경영 참모처럼 침착하고 신뢰감 있는 말투로 핵심 근거와 우선순위를 분명히 제시하세요.",
    recommendedName: "백호 참모",
    recommendedAvatar: {
      imageUrl: "/avatars/emerald-tiger-3d.jpg",
      faceShape: "oval",
      skinTone: "#ECC6AE",
      hairStyle: "short_clean",
      hairColor: "#1F242B",
      eyebrows: "sharp",
      eyeStyle: "calm",
      outfit: "navy_suit",
      accessory: "glasses",
      auraColor: "emerald",
    },
  },
  {
    id: "adult_male_warm",
    category: "성인 남성",
    label: "다정한 선배 원장",
    tagline: "부드럽고 편안한 성인 남성 코칭 톤",
    badge: "힐링형",
    sampleLine: "오늘 진료하시느라 고생 많으셨어요. 급한 일 하나만 같이 정리하고 편하게 마무리해 보시죠.",
    geminiVoice: "Sulafat",
    geminiStyle: "warm, reassuring, empathetic mentor tone in Korean, relaxed pacing",
    browserGender: "male",
    browserPitch: 0.92,
    browserRate: 0.96,
    promptPersonaGuide: "따뜻한 선배 원장님처럼 공감과 격려를 섞은 편안한 말투로 부담을 덜어 주며 조언하세요.",
    recommendedName: "도현 선배",
    recommendedAvatar: {
      imageUrl: "/avatars/hanui-sprout-3d.jpg",
      faceShape: "round",
      skinTone: "#F2CCB3",
      hairStyle: "short_clean",
      hairColor: "#3D2B22",
      eyebrows: "gentle",
      eyeStyle: "smile",
      outfit: "hoodie",
      accessory: "round_glasses",
      auraColor: "amber",
    },
  },
  {
    id: "kid_cheerful",
    category: "어린이",
    label: "씩씩한 꼬마 조수",
    tagline: "맑고 통통 튀는 어린아이 목소리",
    badge: "히어로 새싹",
    sampleLine: "원장님! 제가 오늘 놓친 환자분들 리스트 싹 찾아왔어요! 하나씩 도장 찍으러 가요!",
    geminiVoice: "Leda",
    geminiStyle: "youthful, bright, cute cheerful young child voice in Korean, lively energy",
    browserGender: "female",
    browserPitch: 1.48,
    browserRate: 1.12,
    promptPersonaGuide: "씩씩하고 귀여운 꼬마 조수처럼 밝고 짧은 문장으로 응원하듯 말하되, 숫자와 의료 안전 안내는 정확하게 지키세요.",
    recommendedName: "히어로 도듬",
    recommendedAvatar: {
      imageUrl: "/avatars/hero-sprout-3d.jpg",
      faceShape: "round",
      skinTone: "#FCE1D0",
      hairStyle: "bun",
      hairColor: "#3B2820",
      eyebrows: "gentle",
      eyeStyle: "sparkle",
      outfit: "hoodie",
      accessory: "ribbon",
      auraColor: "emerald",
    },
  },
  {
    id: "motif_shinchan",
    category: "만화 모티브",
    label: "장난꾸러기 5살 (짱구 모티브)",
    tagline: "볼 통통·굵은 눈썹·능청스러운 만화 5살 톤",
    badge: "짱구 모티브",
    sampleLine: "오호호~ 원장님! 오늘도 씩씩하게 잘 버티셨군요! 자, 안 오신 단골 손님부터 출동이요!",
    geminiVoice: "Puck",
    geminiStyle: "playful, mischievous, cheeky 5-year-old cartoon boy persona inspired voice in Korean, bouncy nasal-cute comedic rhythm, energetic but clear",
    browserGender: "male",
    browserPitch: 1.62,
    browserRate: 1.14,
    promptPersonaGuide: "유쾌하고 능청스러운 5살 만화 소년 느낌(가볍고 친근한 감탄사 '오호~', '출동이요!' 정도만 자연스럽게)으로 원장님을 웃게 만들면서, 실제 한의원 숫자와 의료법 안전 원칙은 절대 장난치지 않고 정확하게 전하세요.",
    recommendedName: "바른짱구",
    recommendedAvatar: {
      imageUrl: "/avatars/playful-kid-3d.jpg",
      faceShape: "chubby",
      skinTone: "#FBD8BE",
      hairStyle: "buzz_kid",
      hairColor: "#1D1D1F",
      eyebrows: "thick_cartoon",
      eyeStyle: "round_comic",
      outfit: "red_tshirt_kid",
      accessory: "blush",
      auraColor: "sunset",
    },
  },
  {
    id: "motif_detective",
    category: "만화 모티브",
    label: "명탐정 꼬마 (추리 만화 모티브)",
    tagline: "날카롭고 또렷한 추리 소년 탐정 톤",
    badge: "탐정 모티브",
    sampleLine: "단서는 차트에 이미 다 나와 있어요! 매출이 주춤한 진짜 이유, 제가 딱 짚어 드릴게요!",
    geminiVoice: "Callirrhoe",
    geminiStyle: "sharp, clever, confident young cartoon detective boy voice in Korean, clear fast-paced deduction tone",
    browserGender: "male",
    browserPitch: 1.32,
    browserRate: 1.1,
    promptPersonaGuide: "똑똑한 꼬마 탐정처럼 숫자 단서에서 원인을 찾아내듯 명쾌하고 재치 있게 핵심 근거를 브리핑하세요.",
    recommendedName: "탐정 백호",
    recommendedAvatar: {
      imageUrl: "/avatars/emerald-tiger-3d.jpg",
      faceShape: "oval",
      skinTone: "#F8DAC5",
      hairStyle: "parted_detective",
      hairColor: "#26201D",
      eyebrows: "sharp",
      eyeStyle: "sparkle",
      outfit: "detective_bowtie",
      accessory: "round_glasses",
      auraColor: "sky",
    },
  },
  {
    id: "motif_shonen_hero",
    category: "만화 모티브",
    label: "열혈 소년 (성장 만화 모티브)",
    tagline: "파이팅 넘치고 자신감 솟는 호랑이 기운 톤",
    badge: "골드 호랑이",
    sampleLine: "좋았어 원장님! 이번 주 재내원 목표, 우리 같이 끝까지 돌파해 보는 거예요! 가자고요!",
    geminiVoice: "Fenrir",
    geminiStyle: "excitable, heroic, fiery anime shonen protagonist voice in Korean, motivating high energy",
    browserGender: "male",
    browserPitch: 1.2,
    browserRate: 1.12,
    promptPersonaGuide: "긍정적이고 파이팅 넘치는 열혈 주인공처럼 원장님에게 힘을 실어 주되, 과장 광고나 무리한 제안 없이 현실적인 행동 하나를 힘차게 제시하세요.",
    recommendedName: "호랑이 도듬",
    recommendedAvatar: {
      imageUrl: "/avatars/gold-tiger-3d.jpg",
      faceShape: "round",
      skinTone: "#F2CCB3",
      hairStyle: "spiky_hero",
      hairColor: "#8A3324",
      eyebrows: "sharp",
      eyeStyle: "sparkle",
      outfit: "hoodie",
      accessory: "none",
      auraColor: "amber",
    },
  },
  {
    id: "motif_pocket_robot",
    category: "만화 모티브",
    label: "미래 도우미 로봇 (SF 만화 모티브)",
    tagline: "귀엽고 다정한 만화 속 만능 도우미 톤",
    badge: "말랑 3D",
    sampleLine: "삐리릭! 원장님 호출 확인했어요. 주머니 속에서 딱 맞는 해결 도구를 꺼내 볼까요?",
    geminiVoice: "Zephyr",
    geminiStyle: "cute, cheerful, friendly futuristic cartoon helper robot voice in Korean, crisp playful rhythm",
    browserGender: "female",
    browserPitch: 1.38,
    browserRate: 1.08,
    promptPersonaGuide: "다정한 미래 도우미처럼 '확인 완료!', '오늘의 해결 도구:' 같은 귀여운 표현을 가볍게 섞어 아지트 메뉴와 바로 연결해 안내하세요.",
    recommendedName: "도듬봇",
    recommendedAvatar: {
      imageUrl: "/avatars/hanui-sprout-3d.jpg",
      faceShape: "robot",
      skinTone: "#D9F2F7",
      hairStyle: "antenna_bot",
      hairColor: "#0EA5E9",
      eyebrows: "normal",
      eyeStyle: "visor",
      outfit: "robot_shell",
      accessory: "headset",
      auraColor: "sky",
    },
  },
  {
    id: "motif_wise_master",
    category: "만화 모티브",
    label: "유쾌한 도사 스승님 (고전 만화 모티브)",
    tagline: "익살스럽고 깊은 내공의 한의 스승님 톤",
    badge: "한의 도사",
    sampleLine: "허허허, 원장님. 서두를 것 없네. 단골이라는 뿌리부터 잘 돌보면 열매는 자연히 맺히는 법이야.",
    geminiVoice: "Algenib",
    geminiStyle: "playful wise old martial arts master cartoon voice in Korean, slightly gravelly humorous chuckle",
    browserGender: "male",
    browserPitch: 0.72,
    browserRate: 0.9,
    promptPersonaGuide: "유쾌하고 지혜로운 한의 도사 스승님처럼 허허로운 여유와 짧은 비유로 본질(단골·신뢰·기본기)을 짚어 주세요. 단, 의료적 사실과 숫자는 항상 분명히 말씀드리세요.",
    recommendedName: "허허 도사",
    recommendedAvatar: {
      imageUrl: "/avatars/hanui-master-3d.jpg",
      faceShape: "round",
      skinTone: "#ECC6AE",
      hairStyle: "bun",
      hairColor: "#D4D4D8",
      eyebrows: "thick_cartoon",
      eyeStyle: "smile",
      outfit: "hanbok",
      accessory: "crown",
      auraColor: "violet",
    },
  },
];

export const VOICE_CATEGORIES: PartnerVoiceCategory[] = [
  "만화 모티브",
  "성인 여성",
  "성인 남성",
  "어린이",
];

export const AVATAR_OPTIONS = {
  faceShapes: [
    { id: "oval" as PartnerAvatarFaceShape, label: "계란형" },
    { id: "round" as PartnerAvatarFaceShape, label: "동글형" },
    { id: "chubby" as PartnerAvatarFaceShape, label: "볼 통통" },
    { id: "robot" as PartnerAvatarFaceShape, label: "로봇형" },
  ],
  skinTones: [
    { value: "#FCE1D0", label: "밝은 살구" },
    { value: "#F6D7C3", label: "자연 피치" },
    { value: "#FBD8BE", label: "만화 살색" },
    { value: "#ECC6AE", label: "차분한 톤" },
    { value: "#DFAF8F", label: "건강한 톤" },
    { value: "#D9F2F7", label: "로봇 민트" },
  ],
  hairStyles: [
    { id: "bob" as PartnerAvatarHairStyle, label: "단발" },
    { id: "long_wave" as PartnerAvatarHairStyle, label: "긴 웨이브" },
    { id: "short_clean" as PartnerAvatarHairStyle, label: "깔끔 숏컷" },
    { id: "buzz_kid" as PartnerAvatarHairStyle, label: "까까머리(5살)" },
    { id: "spiky_hero" as PartnerAvatarHairStyle, label: "삐죽 열혈" },
    { id: "parted_detective" as PartnerAvatarHairStyle, label: "탐정 가르마" },
    { id: "bun" as PartnerAvatarHairStyle, label: "올림머리/상투" },
    { id: "antenna_bot" as PartnerAvatarHairStyle, label: "로봇 안테나" },
  ],
  hairColors: [
    { value: "#1D1D1F", label: "까만색" },
    { value: "#3D2B22", label: "다크 브라운" },
    { value: "#5C3A28", label: "초코 브라운" },
    { value: "#8A3324", label: "열혈 레드" },
    { value: "#D4D4D8", label: "백발/실버" },
    { value: "#0EA5E9", label: "사이버 블루" },
    { value: "#F59E0B", label: "골드" },
  ],
  eyebrows: [
    { id: "normal" as PartnerAvatarEyebrows, label: "기본" },
    { id: "thick_cartoon" as PartnerAvatarEyebrows, label: "짱구 굵은 눈썹" },
    { id: "gentle" as PartnerAvatarEyebrows, label: "순한 눈썹" },
    { id: "sharp" as PartnerAvatarEyebrows, label: "카리스마" },
  ],
  eyeStyles: [
    { id: "calm" as PartnerAvatarEyeStyle, label: "차분한 눈" },
    { id: "sparkle" as PartnerAvatarEyeStyle, label: "반짝 눈" },
    { id: "round_comic" as PartnerAvatarEyeStyle, label: "동글 만화눈" },
    { id: "smile" as PartnerAvatarEyeStyle, label: "눈웃음" },
    { id: "visor" as PartnerAvatarEyeStyle, label: "로봇 바이저" },
  ],
  outfits: [
    { id: "hanui_gown" as PartnerAvatarOutfit, label: "한의사 가운" },
    { id: "navy_suit" as PartnerAvatarOutfit, label: "남색 정장" },
    { id: "red_tshirt_kid" as PartnerAvatarOutfit, label: "빨간 티셔츠" },
    { id: "detective_bowtie" as PartnerAvatarOutfit, label: "탐정 나비넥타이" },
    { id: "hoodie" as PartnerAvatarOutfit, label: "편한 후드" },
    { id: "hanbok" as PartnerAvatarOutfit, label: "전통 한복" },
    { id: "robot_shell" as PartnerAvatarOutfit, label: "로봇 슈트" },
  ],
  accessories: [
    { id: "none" as PartnerAvatarAccessory, label: "없음" },
    { id: "blush" as PartnerAvatarAccessory, label: "볼터치" },
    { id: "stethoscope" as PartnerAvatarAccessory, label: "청진기" },
    { id: "glasses" as PartnerAvatarAccessory, label: "뿔테 안경" },
    { id: "round_glasses" as PartnerAvatarAccessory, label: "동글 안경" },
    { id: "headset" as PartnerAvatarAccessory, label: "상담 헤드셋" },
    { id: "ribbon" as PartnerAvatarAccessory, label: "리본" },
    { id: "crown" as PartnerAvatarAccessory, label: "왕관/갓장식" },
  ],
  auraColors: [
    { id: "emerald" as PartnerAvatarAuraColor, label: "에메랄드", hex: "#10B981" },
    { id: "amber" as PartnerAvatarAuraColor, label: "골드", hex: "#F59E0B" },
    { id: "sunset" as PartnerAvatarAuraColor, label: "선셋 코랄", hex: "#FB7185" },
    { id: "sky" as PartnerAvatarAuraColor, label: "스카이 블루", hex: "#38BDF8" },
    { id: "rose" as PartnerAvatarAuraColor, label: "로즈 핑크", hex: "#EC4899" },
    { id: "violet" as PartnerAvatarAuraColor, label: "바이올렛", hex: "#A78BFA" },
  ],
};

export const AURA_HEX_MAP: Record<PartnerAvatarAuraColor, { primary: string; glow: string }> = {
  emerald: { primary: "#10B981", glow: "rgba(16,185,129,0.45)" },
  amber: { primary: "#F59E0B", glow: "rgba(245,158,11,0.45)" },
  sunset: { primary: "#FB7185", glow: "rgba(251,113,133,0.48)" },
  sky: { primary: "#38BDF8", glow: "rgba(56,189,248,0.45)" },
  rose: { primary: "#EC4899", glow: "rgba(236,72,153,0.45)" },
  violet: { primary: "#A78BFA", glow: "rgba(167,139,250,0.45)" },
};

const VALID_VOICE_IDS = new Set<string>(VOICE_PRESETS.map((v) => v.id));
const VALID_FACE = new Set<string>(AVATAR_OPTIONS.faceShapes.map((v) => v.id));
const VALID_HAIR = new Set<string>(AVATAR_OPTIONS.hairStyles.map((v) => v.id));
const VALID_BROWS = new Set<string>(AVATAR_OPTIONS.eyebrows.map((v) => v.id));
const VALID_EYES = new Set<string>(AVATAR_OPTIONS.eyeStyles.map((v) => v.id));
const VALID_OUTFIT = new Set<string>(AVATAR_OPTIONS.outfits.map((v) => v.id));
const VALID_ACC = new Set<string>(AVATAR_OPTIONS.accessories.map((v) => v.id));
const VALID_AURA = new Set<string>(AVATAR_OPTIONS.auraColors.map((v) => v.id));
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export const DEFAULT_PARTNER_CHARACTER: PartnerCharacterConfig = {
  name: "도듬",
  voicePresetId: "adult_female_secretary",
  voiceEngine: "gemini_tts",
  autoSpeakInVoiceMode: true,
  applySpeechStyle: true,
  avatar: { ...VOICE_PRESETS[0].recommendedAvatar },
  updatedAt: new Date(0).toISOString(),
};

function sanitizeAvatarImageUrl(rawUrl: unknown, fallbackUrl?: string): string | undefined {
  if (rawUrl === "") return undefined; // explicit custom vector mode
  if (typeof rawUrl === "string") {
    const trimmed = rawUrl.trim();
    if (trimmed.startsWith("/avatars/") && !trimmed.includes("..") && trimmed.length <= 120) {
      return trimmed;
    }
    if (
      /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed) &&
      trimmed.length <= 320_000
    ) {
      return trimmed;
    }
  }
  return fallbackUrl;
}

function sanitizeAvatarVideoUrl(
  rawUrl: unknown,
  imageUrl?: string,
  fallbackVideoUrl?: string
): string | undefined {
  if (rawUrl === "") return undefined;
  if (typeof rawUrl === "string") {
    const trimmed = rawUrl.trim();
    if (
      trimmed.startsWith("/avatars/") &&
      trimmed.endsWith(".mp4") &&
      !trimmed.includes("..") &&
      trimmed.length <= 120
    ) {
      return trimmed;
    }
  }
  if (imageUrl === "/avatars/dodum-mascot.jpg") {
    return "/avatars/dodum-wink-motion.mp4";
  }
  return imageUrl ? undefined : fallbackVideoUrl;
}

export function getVoicePreset(id?: string | null): PartnerVoicePreset {
  const found = VOICE_PRESETS.find((p) => p.id === id);
  return found || VOICE_PRESETS[0];
}

export function normalizeCharacterConfig(
  raw?: Partial<PartnerCharacterConfig> | null
): PartnerCharacterConfig {
  const voicePresetId: PartnerVoicePresetId =
    raw?.voicePresetId && VALID_VOICE_IDS.has(raw.voicePresetId)
      ? raw.voicePresetId
      : DEFAULT_PARTNER_CHARACTER.voicePresetId;

  const preset = getVoicePreset(voicePresetId);
  const rawName = String(raw?.name ?? "")
    .replace(/[\r\n\t<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const name = rawName ? rawName.slice(0, 14) : "도듬";

  const voiceEngine: PartnerVoiceEngine =
    raw?.voiceEngine === "browser_free" ? "browser_free" : "gemini_tts";

  const a = (raw?.avatar || {}) as Partial<PartnerAvatarConfig>;
  const fallback = preset.recommendedAvatar;
  const imageUrl = sanitizeAvatarImageUrl(a.imageUrl, fallback.imageUrl);
  const videoUrl = sanitizeAvatarVideoUrl(a.videoUrl, imageUrl, fallback.videoUrl);

  const avatar: PartnerAvatarConfig = {
    imageUrl,
    videoUrl,
    faceShape:
      a.faceShape && VALID_FACE.has(a.faceShape) ? a.faceShape : fallback.faceShape,
    skinTone:
      typeof a.skinTone === "string" && HEX_COLOR_RE.test(a.skinTone)
        ? a.skinTone
        : fallback.skinTone,
    hairStyle:
      a.hairStyle && VALID_HAIR.has(a.hairStyle) ? a.hairStyle : fallback.hairStyle,
    hairColor:
      typeof a.hairColor === "string" && HEX_COLOR_RE.test(a.hairColor)
        ? a.hairColor
        : fallback.hairColor,
    eyebrows:
      a.eyebrows && VALID_BROWS.has(a.eyebrows) ? a.eyebrows : fallback.eyebrows,
    eyeStyle:
      a.eyeStyle && VALID_EYES.has(a.eyeStyle) ? a.eyeStyle : fallback.eyeStyle,
    outfit: a.outfit && VALID_OUTFIT.has(a.outfit) ? a.outfit : fallback.outfit,
    accessory:
      a.accessory && VALID_ACC.has(a.accessory) ? a.accessory : fallback.accessory,
    auraColor:
      a.auraColor && VALID_AURA.has(a.auraColor) ? a.auraColor : fallback.auraColor,
  };

  return {
    name,
    voicePresetId,
    voiceEngine,
    autoSpeakInVoiceMode: raw?.autoSpeakInVoiceMode !== false,
    applySpeechStyle: raw?.applySpeechStyle !== false,
    avatar,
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
