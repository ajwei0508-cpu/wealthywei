import type { StoredPatientProfile } from "@/types/happycall";

export type OkchartColumnPolicy = "core" | "enriched" | "drop_pii";

export interface OkchartColumnSpec {
  key: string;
  canonicalHeader: string;
  aliases: string[];
  policy: OkchartColumnPolicy;
  profileField?: keyof StoredPatientProfile;
  note: string;
}

/**
 * 오케이차트(OKChart) 실제 추출 22개 컬럼 레지스트리 (향후 컬럼 추가 시 이 배열에만 등록)
 *
 * - core: 해피콜 기본 매칭·재내원 계산용 필수 컬럼
 * - enriched: 비식별·최소화하여 patientProfiles에 누적 병합하는 경영/임상 활용 컬럼
 * - drop_pii: 개인정보보호법(PIPA) 및 의료보안상 서버 저장·LLM 전송을 원천 차단하는 폐기 컬럼
 */
export const OKCHART_COLUMN_REGISTRY: OkchartColumnSpec[] = [
  // Core (4)
  {
    key: "name",
    canonicalHeader: "이름",
    aliases: ["이름", "환자명", "수진자명", "성명", "고객명", "예약자"],
    policy: "core",
    note: "환자 식별 및 호칭용",
  },
  {
    key: "chartNo",
    canonicalHeader: "차트번호",
    aliases: ["차트번호", "챠트번호", "등록번호", "병록번호", "환자번호", "고객번호"],
    policy: "core",
    note: "다중 엑셀 비파괴 병합(스티칭) 고유 키",
  },
  {
    key: "phone",
    canonicalHeader: "휴대폰",
    aliases: ["휴대폰", "휴대번호", "핸드폰", "연락처", "전화번호", "모바일"],
    policy: "core",
    note: "문자/해피콜 발송용 (빈값 업로드 시 기존 번호 보존)",
  },
  {
    key: "lastVisit",
    canonicalHeader: "최근내원",
    aliases: [
      "최근내원",
      "최근내원일",
      "최근방문일",
      "최종내원",
      "최종내원일",
      "내원일",
      "진료일",
      "수진일",
      "방문일",
    ],
    policy: "core",
    note: "재내원 골든타임(4일/7일/8일+) 경과일 계산 기준",
  },

  // Enriched (12)
  {
    key: "age",
    canonicalHeader: "나이",
    aliases: ["나이", "만나이", "연령"],
    policy: "enriched",
    profileField: "age",
    note: "연령대 분석용",
  },
  {
    key: "gender",
    canonicalHeader: "성별",
    aliases: ["성별", "남녀", "남여", "sex", "gender"],
    policy: "enriched",
    profileField: "gender",
    note: "성별 분포 분석용",
  },
  {
    key: "birthday",
    canonicalHeader: "생일",
    aliases: ["생일", "생년월일"],
    policy: "enriched",
    profileField: "birthday_md",
    note: "출생연도 제거 후 MM-DD만 보관 (생일 케어 트리거)",
  },
  {
    key: "registeredDate",
    canonicalHeader: "등록일",
    aliases: ["등록일", "최초등록일", "초진일", "최초내원일"],
    policy: "enriched",
    profileField: "registered_date",
    note: "등록일===최근내원 시 초진 자동 판별",
  },
  {
    key: "address",
    canonicalHeader: "주소",
    aliases: ["주소", "거주지", "지역"],
    policy: "enriched",
    profileField: "district",
    note: "시/구/동까지만 추출 (도로명·아파트·호수 상세주소 자동 폐기)",
  },
  {
    key: "vip",
    canonicalHeader: "VIP",
    aliases: ["vip", "등급", "고객등급", "회원등급"],
    policy: "enriched",
    profileField: "vip",
    note: "핵심 VIP 고객 우선 관리 배지",
  },
  {
    key: "doctor",
    canonicalHeader: "주치의",
    aliases: ["주치의", "담당의", "담당원장", "진료의", "원장"],
    policy: "enriched",
    profileField: "doctor",
    note: "담당 원장별 재내원/리텐션 분류",
  },
  {
    key: "visitRoute",
    canonicalHeader: "유입경로",
    aliases: ["유입경로", "내원경로", "방문경로", "인지경로", "내원동기"],
    policy: "enriched",
    profileField: "visit_route",
    note: "마케팅 채널별 효율 분석",
  },
  {
    key: "occupation",
    canonicalHeader: "직업",
    aliases: ["직업"],
    policy: "enriched",
    profileField: "occupation",
    note: "생활 패턴 참고(선택)",
  },
  {
    key: "activeTreatment",
    canonicalHeader: "진행치료",
    aliases: ["진행치료", "진행중치료", "치료중", "현재치료"],
    policy: "enriched",
    profileField: "active_treatment",
    note: "현재 진행 중인 치료 흐름 파악 및 안부 멘트 맥락",
  },
  {
    key: "plannedTreatment",
    canonicalHeader: "예정치료",
    aliases: ["예정치료", "향후치료", "치료계획", "권유치료"],
    policy: "enriched",
    profileField: "planned_treatment",
    note: "미진행 예정치료 이탈 방지 핵심 신호",
  },
  {
    key: "insuranceCode",
    canonicalHeader: "보험기호",
    aliases: ["보험기호", "보험구분", "보험유형", "보험종별", "환자구분"],
    policy: "enriched",
    profileField: "insurance_type",
    note: "원본 기호 대신 일반화된 보험유형(건강보험/자동차보험/의료급여/산재/일반)으로 변환",
  },

  // Strictly Dropped PII (6)
  {
    key: "insuranceCertNo",
    canonicalHeader: "보험증번호",
    aliases: ["보험증번호", "증번호"],
    policy: "drop_pii",
    note: "민감 고유번호 — 저장·전송 전면 차단",
  },
  {
    key: "rrnPrefix",
    canonicalHeader: "주민등록(앞자리)",
    aliases: ["주민등록앞자리", "주민등록번호", "주민번호"],
    policy: "drop_pii",
    note: "나이 컬럼이 비어 있을 때만 메모리에서 나이 계산 후 즉시 폐기",
  },
  {
    key: "insuredPerson",
    canonicalHeader: "피보험자",
    aliases: ["피보험자", "세대주"],
    policy: "drop_pii",
    note: "제3자 개인정보 — 저장·전송 전면 차단",
  },
  {
    key: "email",
    canonicalHeader: "EMail",
    aliases: ["email", "이메일", "메일"],
    policy: "drop_pii",
    note: "불필요 연락처 PII — 저장·전송 전면 차단",
  },
  {
    key: "zipCode",
    canonicalHeader: "우편번호",
    aliases: ["우편번호", "우편"],
    policy: "drop_pii",
    note: "세부 거주지 식별 보조값 — 저장·전송 전면 차단",
  },
  {
    key: "url",
    canonicalHeader: "URL",
    aliases: ["url", "홈페이지", "링크"],
    policy: "drop_pii",
    note: "외부 링크/메모 — 저장·전송 전면 차단",
  },
];

const OKCHART_SIGNATURE_KEYS = new Set([
  "activeTreatment",
  "plannedTreatment",
  "visitRoute",
  "insuranceCode",
  "insuranceCertNo",
  "doctor",
  "insuredPerson",
  "rrnPrefix",
  "vip",
]);

export function normalizeOkchartHeader(raw: unknown): string {
  return String(raw ?? "")
    .toLowerCase()
    .replace(/[\s\(\)\[\]\{\}\/_\-·.,:]+/g, "")
    .trim();
}

export interface OkchartHeaderMapResult {
  colIndex: Record<string, number>;
  recognizedHeaders: string[];
  droppedPiiHeaders: string[];
  unknownHeaders: string[];
  hasEnrichedColumns: boolean;
}

/**
 * 헤더 배열을 오케이차트 컬럼 레지스트리에 매칭합니다.
 * 1차: 정확 일치(정규화 기준) -> 2차: 안전한 부분 일치
 * ("피보험자", "보험증번호"가 "보험기호"에 오매칭되는 사고를 원천 차단)
 */
export function mapOkchartHeaders(rawHeaders: unknown[]): OkchartHeaderMapResult {
  const normalizedHeaders = rawHeaders.map(normalizeOkchartHeader);
  const colIndex: Record<string, number> = {};
  const matchedColPositions = new Set<number>();
  const recognizedHeaders: string[] = [];
  const droppedPiiHeaders: string[] = [];

  // Pass 1: exact normalized alias match
  for (const spec of OKCHART_COLUMN_REGISTRY) {
    const aliasSet = new Set(spec.aliases.map(normalizeOkchartHeader));
    const idx = normalizedHeaders.findIndex(
      (h, i) => Boolean(h) && !matchedColPositions.has(i) && aliasSet.has(h)
    );
    if (idx !== -1) {
      colIndex[spec.key] = idx;
      matchedColPositions.add(idx);
      const rawLabel = String(rawHeaders[idx] ?? "").trim() || spec.canonicalHeader;
      if (spec.policy === "drop_pii") {
        droppedPiiHeaders.push(rawLabel);
      } else {
        recognizedHeaders.push(rawLabel);
      }
    }
  }

  // Pass 2: safe substring match only for unmatched specs and unmatched columns
  for (const spec of OKCHART_COLUMN_REGISTRY) {
    if (colIndex[spec.key] !== undefined) continue;
    const normAliases = spec.aliases
      .map(normalizeOkchartHeader)
      .filter((a) => a.length >= 2);
    const idx = normalizedHeaders.findIndex((h, i) => {
      if (!h || matchedColPositions.has(i)) return false;
      // Avoid cross-matching collisions
      if (spec.key === "insuranceCode" && (h.includes("피보험") || h.includes("증번호"))) {
        return false;
      }
      if (spec.key === "lastVisit" && (h.includes("등록") || h.includes("예약") || h.includes("생일") || h.includes("생년"))) {
        return false;
      }
      if (spec.key === "registeredDate" && (h.includes("최근") || h.includes("최종") || h.includes("등록번호") || h.includes("주민등록"))) {
        return false;
      }
      if (spec.key === "name" && (h.includes("주치의") || h.includes("피보험") || h.includes("원장") || h.includes("의사") || h.includes("보호자"))) {
        return false;
      }
      if (spec.key === "age" && (h.includes("생년") || h.includes("생일"))) {
        return false;
      }
      if (spec.key === "vip" && h.length > 10) {
        return false;
      }
      return normAliases.some((alias) => h.includes(alias));
    });
    if (idx !== -1) {
      colIndex[spec.key] = idx;
      matchedColPositions.add(idx);
      const rawLabel = String(rawHeaders[idx] ?? "").trim() || spec.canonicalHeader;
      if (spec.policy === "drop_pii") {
        droppedPiiHeaders.push(rawLabel);
      } else {
        recognizedHeaders.push(rawLabel);
      }
    }
  }

  const unknownHeaders: string[] = [];
  rawHeaders.forEach((raw, idx) => {
    const label = String(raw ?? "").trim();
    if (label && !matchedColPositions.has(idx)) {
      unknownHeaders.push(label);
    }
  });

  const hasEnrichedColumns = OKCHART_COLUMN_REGISTRY.some(
    (spec) => spec.policy === "enriched" && colIndex[spec.key] !== undefined
  );

  return {
    colIndex,
    recognizedHeaders,
    droppedPiiHeaders,
    unknownHeaders,
    hasEnrichedColumns,
  };
}

/**
 * 오케이차트 22개(또는 유사) 환자목록 엑셀인지 헤더 지문으로 판별합니다.
 */
export function detectOkchartPatientExport(rawHeaders: unknown[]): boolean {
  const { colIndex } = mapOkchartHeaders(rawHeaders);
  const hasChart = colIndex.chartNo !== undefined;
  const hasVisitOrReg = colIndex.lastVisit !== undefined || colIndex.registeredDate !== undefined;
  if (!hasChart || !hasVisitOrReg) return false;

  let sigCount = 0;
  for (const key of OKCHART_SIGNATURE_KEYS) {
    if (colIndex[key] !== undefined) sigCount += 1;
  }
  return sigCount >= 2;
}

export function normalizePhoneDisplay(raw: unknown): string {
  const s = String(raw ?? "")
    .replace(/[－—–]/g, "-")
    .replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .trim();
  const digits = s.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 11 && digits.startsWith("01")) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
  }
  if (digits.length === 10 && digits.startsWith("01")) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  if (digits.length === 10 && digits.startsWith("0")) {
    return `${digits.slice(0, 2)}-${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return s.replace(/\s+/g, "");
}

/**
 * 다양한 날짜 형식(엑셀 일련번호, YYYY-MM-DD, MM/DD/YYYY, YYYYMMDD, YYMMDD, MM-DD 등)을 YYYY-MM-DD로 변환합니다.
 */
export function parseFlexibleDateISO(val: unknown, refYear?: number): string {
  if (val === null || val === undefined || val === "") return "";
  const currentYear = refYear || new Date().getFullYear();

  if (typeof val === "number") {
    if (val > 30000 && val < 65000) {
      const d = new Date((val - 25569) * 86400 * 1000);
      if (!isNaN(d.getTime())) {
        return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
      }
    }
    return "";
  }

  const s = String(val).trim();
  if (!s) return "";

  // YYYY-MM-DD / YYYY.MM.DD / YYYY/MM/DD
  const m4 = s.match(/(19\d{2}|20\d{2})[\.\-\/\s]+(\d{1,2})[\.\-\/\s]+(\d{1,2})/);
  if (m4) {
    const mm = Number(m4[2]);
    const dd = Number(m4[3]);
    if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
      return `${m4[1]}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
    }
  }

  // MM/DD/YYYY or MM-DD-YYYY (실제 오케이차트 엑셀 기본 출력 형식!)
  const mMDY = s.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.]((19|20)\d{2})$/);
  if (mMDY) {
    const mm = Number(mMDY[1]);
    const dd = Number(mMDY[2]);
    if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
      return `${mMDY[3]}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
    }
  }

  if (/^(19\d{2}|20\d{2})(\d{2})(\d{2})$/.test(s)) {
    const mm = Number(s.slice(4, 6));
    const dd = Number(s.slice(6, 8));
    if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
      return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
    }
  }

  const mShort = s.match(/^(\d{2})(\d{2})(\d{2})$/);
  if (mShort) {
    const yy = Number(mShort[1]);
    const mm = Number(mShort[2]);
    const dd = Number(mShort[3]);
    if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
      const prefix = yy >= 24 && yy <= 35 ? "20" : yy <= 23 ? "20" : "19";
      return `${prefix}${mShort[1]}-${mShort[2]}-${mShort[3]}`;
    }
  }

  const mShortDash = s.match(/^(\d{2})[\.\-\/](\d{1,2})[\.\-\/](\d{1,2})$/);
  if (mShortDash) {
    const yy = Number(mShortDash[1]);
    const mm = Number(mShortDash[2]);
    const dd = Number(mShortDash[3]);
    if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
      const fullYear = yy <= 35 ? 2000 + yy : 1900 + yy;
      return `${fullYear}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
    }
  }

  const mMD = s.match(/^(\d{1,2})월?[\.\-\/\s]*(\d{1,2})일?$/);
  if (mMD) {
    const mm = Number(mMD[1]);
    const dd = Number(mMD[2]);
    if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
      return `${currentYear}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
    }
  }

  // Fallback uses LOCAL year/month/day (never toISOString which shifts KST dates back by 1 day!)
  const d = new Date(s);
  if (!isNaN(d.getTime()) && d.getFullYear() >= 1900 && d.getFullYear() <= 2035) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  return "";
}

const SHORT_SIDO_MAP: Record<string, string> = {
  서울: "서울특별시",
  부산: "부산광역시",
  대구: "대구광역시",
  인천: "인천광역시",
  광주: "광주광역시",
  대전: "대전광역시",
  울산: "울산광역시",
  세종: "세종특별자치시",
  경기: "경기도",
  강원: "강원특별자치도",
  충북: "충청북도",
  충남: "충청남도",
  전북: "전북특별자치도",
  전남: "전라남도",
  경북: "경상북도",
  경남: "경상남도",
  제주: "제주특별자치도",
};

/**
 * 주소에서 시/도 · 시/군/구 · 읍/면/동/가/리까지만 추출합니다.
 * 번지, 도로명 번호, 아파트명, 동/호수 등 세부 개인식별 주소는 전부 폐기합니다.
 */
export function extractDistrictOnly(rawAddress: unknown): string {
  const raw = String(rawAddress ?? "").trim();
  if (!raw) return "";

  // 괄호 안 행정동 추출 (예: "1층(삼성동)", "(비래동, 한신아파트)")
  let parenDong = "";
  const parenMatches = raw.match(/\(([^)]+)\)/g) || [];
  for (const pm of parenMatches) {
    const inner = pm.slice(1, -1).replace(/,/g, " ").trim();
    const parts = inner.split(/\s+/);
    for (const part of parts) {
      const mDong = part.match(/^([가-힣0-9]{1,8}(?:읍|면|동|가|리))$/);
      if (mDong && !/(아파트|빌라|오피스텔|타워|하이츠|캐슬|팰리스)/.test(mDong[1])) {
        parenDong = mDong[1];
        break;
      }
    }
    if (parenDong) break;
  }

  const s = raw
    .replace(/\([^)]*\)/g, " ")
    .replace(/,/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!s) return parenDong;

  const tokens = s.split(" ").filter(Boolean);
  const kept: string[] = [];
  let hasDong = false;

  for (let idx = 0; idx < tokens.length; idx++) {
    const token = tokens[idx];
    // 번지/숫자로 시작하는 상세주소 도달 시 즉시 중단
    if (/^\d/.test(token)) break;

    // 약칭 시/도 정규화 (첫 토큰 "대전" -> "대전광역시")
    if (idx === 0 && SHORT_SIDO_MAP[token]) {
      kept.push(SHORT_SIDO_MAP[token]);
      continue;
    }

    if (
      /(특별자치도|특별자치시|특별시|광역시|도)$/.test(token) ||
      /(시|군|구)$/.test(token)
    ) {
      kept.push(token);
      continue;
    }

    // 붙어 있는 동+번지 처리 (예: "비래동126-50" -> "비래동")
    const gluedDong = token.match(/^([가-힣0-9]{1,8}(?:읍|면|동|가|리))\d/);
    if (gluedDong && !/(아파트|빌라|오피스텔|타워|하이츠|캐슬|팰리스)/.test(gluedDong[1])) {
      kept.push(gluedDong[1]);
      hasDong = true;
      break;
    }

    // 일반 행정동 (예: "비래동", "가양2동", "송촌동", "금산읍")
    if (
      /(읍|면|동|가|리)$/.test(token) &&
      !/\d{2,}/.test(token) &&
      !/(아파트|빌라|오피스텔|타워|하이츠|캐슬|팰리스)/.test(token)
    ) {
      kept.push(token);
      hasDong = true;
      break;
    }

    // 도로명(로/길) 이하 상세주소는 버리고 앞에서 모은 시/군/구까지만 유지
    if (/(로|길)$/.test(token)) {
      break;
    }

    // 이미 시/군/구까지 확보됐으면 그 뒤는 상세주소로 간주
    if (kept.length >= 2) break;
  }

  if (!hasDong && parenDong && kept.length >= 1 && !kept.includes(parenDong)) {
    kept.push(parenDong);
  }

  return kept.slice(0, 4).join(" ").trim();
}

/**
 * 생일/생년월일에서 출생연도를 제거하고 MM-DD만 반환합니다.
 */
export function extractBirthdayMD(rawBirth: unknown): string {
  if (rawBirth === null || rawBirth === undefined || rawBirth === "") return "";
  const s = String(rawBirth).trim();
  if (!s) return "";

  // Excel serial
  if (typeof rawBirth === "number" && rawBirth > 1 && rawBirth < 65000) {
    const d = new Date((rawBirth - 25569) * 86400 * 1000);
    if (!isNaN(d.getTime())) {
      const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
      const dd = String(d.getUTCDate()).padStart(2, "0");
      return `${mm}-${dd}`;
    }
  }

  // MM/DD/YYYY (실제 오케이차트 기본 생일 형식!)
  const mMDY = s.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](?:19|20)\d{2}$/);
  if (mMDY) {
    const mm = Number(mMDY[1]);
    const dd = Number(mMDY[2]);
    if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
      return `${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
    }
  }

  // YYYY-MM-DD
  const m4 = s.match(/(?:19|20)\d{2}[\.\-\/\s]+(\d{1,2})[\.\-\/\s]+(\d{1,2})/);
  if (m4) {
    const mm = Number(m4[1]);
    const dd = Number(m4[2]);
    if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
      return `${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
    }
  }

  const digits = s.replace(/\D/g, "");
  if (digits.length === 8) {
    const mm = Number(digits.slice(4, 6));
    const dd = Number(digits.slice(6, 8));
    if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
      return `${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
    }
  }
  if (digits.length === 6) {
    const mm = Number(digits.slice(2, 4));
    const dd = Number(digits.slice(4, 6));
    if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
      return `${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
    }
  }

  const mMD = s.match(/^(\d{1,2})[\.\-\/월\s]+(\d{1,2})일?$/);
  if (mMD) {
    const mm = Number(mMD[1]);
    const dd = Number(mMD[2]);
    if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
      return `${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
    }
  }
  return "";
}

/**
 * MM-DD 생일이 기준일(KST)로부터 daysAhead일 이내에 도래하는지 판별합니다 (연말-연초 교차 지원).
 */
export function isBirthdayWithinDays(
  birthdayMd: string | undefined,
  daysAhead = 14,
  todayKstStr?: string
): boolean {
  if (!birthdayMd || !/^\d{2}-\d{2}$/.test(birthdayMd)) return false;
  const baseStr =
    todayKstStr && /^\d{4}-\d{2}-\d{2}$/.test(todayKstStr)
      ? todayKstStr
      : new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().split("T")[0];
  const [ty, tm, td] = baseStr.split("-").map(Number);
  const [bm, bd] = birthdayMd.split("-").map(Number);
  if (bm < 1 || bm > 12 || bd < 1 || bd > 31) return false;

  const todayMs = Date.UTC(ty, tm - 1, td);
  let targetMs = Date.UTC(ty, bm - 1, bd);
  if (targetMs < todayMs) {
    targetMs = Date.UTC(ty + 1, bm - 1, bd);
  }
  const diffDays = Math.round((targetMs - todayMs) / 86400000);
  return diffDays >= 0 && diffDays <= daysAhead;
}

/**
 * 주민등록 앞자리(YYMMDD)에서 메모리 내에서만 나이를 계산합니다.
 * 원본 주민등록 앞자리 문자열은 절대로 저장·반환하지 않습니다.
 */
export function parseAgeFromRrnPrefix(rawRrn6: unknown, refYear?: number): string {
  const digits = String(rawRrn6 ?? "").replace(/\D/g, "").slice(0, 6);
  if (digits.length < 6) return "";

  const yy = Number(digits.slice(0, 2));
  const mm = Number(digits.slice(2, 4));
  const dd = Number(digits.slice(4, 6));
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return "";

  const currentYear = refYear || new Date().getFullYear();
  const currentYY = currentYear % 100;
  const birthYear = yy <= currentYY ? 2000 + yy : 1900 + yy;
  const age = currentYear - birthYear;
  if (age < 0 || age > 120) return "";
  return String(age);
}

export function normalizeGenderLabel(raw: unknown): "남" | "여" | "" {
  const s = String(raw ?? "").trim().toLowerCase();
  if (!s) return "";
  if (s === "남" || s === "남자" || s === "남성" || s === "m" || s === "male" || s === "1" || s === "3") {
    return "남";
  }
  if (s === "여" || s === "여자" || s === "여성" || s === "f" || s === "female" || s === "2" || s === "4") {
    return "여";
  }
  return "";
}

export function normalizeVipLabel(raw: unknown): string {
  const s = String(raw ?? "").trim();
  if (!s) return "";
  const upper = s.toUpperCase();
  if (["0", "-", "N", "NO", "X", "FALSE", "무", "일반", "없음", "NONE"].includes(upper)) {
    return "";
  }
  if (["Y", "YES", "O", "1", "TRUE", "✓", "✔", "●", "★"].includes(upper)) {
    return "VIP";
  }
  return s.slice(0, 20);
}

/**
 * 오케이차트 보험기호/유형을 일반화된 보험 분류로 변환합니다. (개별 증번호 저장 금지)
 */
export function inferInsuranceFromCode(raw: unknown, hasCertNo?: boolean): string {
  const s = String(raw ?? "").trim();
  if (!s) {
    return hasCertNo ? "건강보험" : "";
  }
  const lower = s.toLowerCase();
  if (lower.includes("자보") || lower.includes("자동차") || lower.includes("교통")) {
    return "자동차보험";
  }
  if (lower.includes("산재")) {
    return "산재";
  }
  if (
    lower.includes("의료급여") ||
    lower.includes("보호") ||
    lower.includes("1종") ||
    lower.includes("2종") ||
    lower.includes("차상위") ||
    (/^3\d{6}$/.test(s) && !/^0+$/.test(s)) ||
    (/^\d{7}$/.test(s) && !/^0+$/.test(s))
  ) {
    return "의료급여";
  }
  if (lower.includes("일반") || lower.includes("비급여") || lower.includes("비보험")) {
    return "일반";
  }
  if (
    lower.includes("건보") ||
    lower.includes("건강") ||
    lower.includes("직장") ||
    lower.includes("지역") ||
    lower.includes("공단") ||
    /^0{4,}$/.test(s) ||
    /^[0-9]{1,3}$/.test(s)
  ) {
    return "건강보험";
  }
  return hasCertNo ? "건강보험" : "";
}

export function deriveLoyaltyFromDates(
  registeredDate?: string,
  lastVisitISO?: string
): {
  tenure_years?: number;
  loyalty_tier?: StoredPatientProfile["loyalty_tier"];
} {
  if (!registeredDate) return {};
  const refIso =
    lastVisitISO && /^\d{4}-\d{2}-\d{2}$/.test(lastVisitISO)
      ? lastVisitISO
      : new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().split("T")[0];
  const [ry, rm, rd] = registeredDate.split("-").map(Number);
  const [ly, lm, ld] = refIso.split("-").map(Number);
  if (!ry || !ly) return {};
  const diffDays = Math.round((Date.UTC(ly, lm - 1, ld) - Date.UTC(ry, rm - 1, rd)) / 86400000);
  if (diffDays <= 0) return { tenure_years: 0, loyalty_tier: "신규초진" };
  if (diffDays <= 30) return { tenure_years: 0, loyalty_tier: "신규초진" };
  const years = Math.floor(diffDays / 365.25);
  if (years >= 10) return { tenure_years: years, loyalty_tier: "10년+찐단골" };
  if (years >= 5) return { tenure_years: years, loyalty_tier: "5년+단골" };
  if (years >= 3) return { tenure_years: years, loyalty_tier: "3년+단골" };
  return { tenure_years: years, loyalty_tier: "재진" };
}

/**
 * 동일 전화번호를 공유하는 2명 이상의 환자를 가족/세대 동반 내원(is_family_household)으로 표시합니다.
 * (보호자/피보험자 실명은 일절 저장하지 않음)
 */
export function annotateFamilyHouseholds(
  patients: Array<{ chart_no: string; phone: string }>,
  profiles: StoredPatientProfile[]
): void {
  const phoneToCharts = new Map<string, Set<string>>();
  for (const p of patients) {
    const digits = normalizePhoneDisplay(p.phone).replace(/\D/g, "");
    if (digits.length < 10) continue;
    if (!phoneToCharts.has(digits)) phoneToCharts.set(digits, new Set());
    phoneToCharts.get(digits)!.add(String(p.chart_no || "").trim());
  }
  const familyCharts = new Set<string>();
  for (const set of phoneToCharts.values()) {
    if (set.size >= 2) {
      for (const cn of set) familyCharts.add(cn);
    }
  }
  for (const prof of profiles) {
    if (familyCharts.has(String(prof.chart_no || "").trim())) {
      prof.is_family_household = true;
    }
  }
}

function cleanText(raw: unknown, maxLen = 120): string {
  const s = String(raw ?? "").replace(/\s+/g, " ").trim();
  if (!s || s === "-" || s === "없음") return "";
  return s.slice(0, maxLen);
}

/**
 * 단일 행에서 개인정보 최소화 원칙(PIPA)이 적용된 StoredPatientProfile을 추출합니다.
 */
export function extractOkchartProfileFromRow(
  row: unknown[],
  headerMap: OkchartHeaderMapResult,
  options: {
    chartNo: string;
    lastVisitISO?: string;
    detectedEmr?: string;
    refYear?: number;
  }
): StoredPatientProfile | null {
  const chartNo = String(options.chartNo ?? "").trim();
  if (!chartNo) return null;

  const { colIndex } = headerMap;
  const get = (key: string) =>
    colIndex[key] !== undefined ? row[colIndex[key]] : undefined;

  const rawAge = cleanText(get("age"), 10);
  const ageDigits = rawAge.replace(/[^0-9]/g, "");
  // 나이 칸이 비어 있을 때만 주민등록(앞자리)로 메모리 계산 후 원본 즉시 폐기
  const age =
    ageDigits && Number(ageDigits) >= 0 && Number(ageDigits) <= 120
      ? ageDigits
      : parseAgeFromRrnPrefix(get("rrnPrefix"), options.refYear);

  const gender = normalizeGenderLabel(get("gender"));
  const birthday_md = extractBirthdayMD(get("birthday"));
  const registered_date = parseFlexibleDateISO(get("registeredDate"), options.refYear);
  const district = extractDistrictOnly(get("address"));
  const vip = normalizeVipLabel(get("vip"));
  const doctor = cleanText(get("doctor"), 40);
  const visit_route = cleanText(get("visitRoute"), 60);
  const occupation = cleanText(get("occupation"), 40);
  const active_treatment = cleanText(get("activeTreatment"), 120);
  const planned_treatment = cleanText(get("plannedTreatment"), 120);
  const hasCertNo = Boolean(cleanText(get("insuranceCertNo"), 40));
  const insurance_type = inferInsuranceFromCode(get("insuranceCode"), hasCertNo);
  const loyalty = deriveLoyaltyFromDates(registered_date, options.lastVisitISO);

  const is_first_visit_only =
    registered_date && options.lastVisitISO
      ? registered_date === options.lastVisitISO
      : undefined;

  const hasAnyValue = Boolean(
    age ||
      gender ||
      birthday_md ||
      registered_date ||
      district ||
      vip ||
      doctor ||
      visit_route ||
      occupation ||
      active_treatment ||
      planned_treatment ||
      insurance_type ||
      is_first_visit_only !== undefined
  );
  if (!hasAnyValue) return null;

  const profile: StoredPatientProfile = {
    chart_no: chartNo,
    updated_at: new Date().toISOString(),
  };

  if (options.detectedEmr) profile.source_emr = cleanText(options.detectedEmr, 40);
  if (gender) profile.gender = gender;
  if (age) profile.age = age;
  if (birthday_md) profile.birthday_md = birthday_md;
  if (registered_date) profile.registered_date = registered_date;
  if (district) profile.district = district;
  if (vip) profile.vip = vip;
  if (doctor) profile.doctor = doctor;
  if (visit_route) profile.visit_route = visit_route;
  if (occupation) profile.occupation = occupation;
  if (active_treatment) profile.active_treatment = active_treatment;
  if (planned_treatment) profile.planned_treatment = planned_treatment;
  if (insurance_type) profile.insurance_type = insurance_type;
  if (is_first_visit_only !== undefined) profile.is_first_visit_only = is_first_visit_only;
  if (loyalty.tenure_years !== undefined) profile.tenure_years = loyalty.tenure_years;
  if (loyalty.loyalty_tier) profile.loyalty_tier = loyalty.loyalty_tier;

  return profile;
}

/**
 * 서버 경계에서 StoredPatientProfile을 화이트리스트 정제합니다.
 * 허용되지 않은 키(보험증번호, 주민등록앞자리, 피보험자, EMail, 우편번호, URL 등)는 전부 폐기됩니다.
 */
export function sanitizeStoredPatientProfile(input: unknown): StoredPatientProfile | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const obj = input as Record<string, unknown>;
  const chartNo = cleanText(obj.chart_no, 64);
  if (!chartNo) return null;

  const out: StoredPatientProfile = {
    chart_no: chartNo,
    updated_at: new Date().toISOString(),
  };

  const gender = normalizeGenderLabel(obj.gender);
  if (gender) out.gender = gender;

  const rawAge = cleanText(obj.age, 10).replace(/[^0-9]/g, "");
  if (rawAge && Number(rawAge) >= 0 && Number(rawAge) <= 120) out.age = rawAge;

  const bmd = extractBirthdayMD(obj.birthday_md);
  if (bmd) out.birthday_md = bmd;

  const regDate = parseFlexibleDateISO(obj.registered_date);
  if (regDate) out.registered_date = regDate;

  const district = extractDistrictOnly(obj.district);
  if (district) out.district = district;

  const vip = normalizeVipLabel(obj.vip);
  if (vip) out.vip = vip;

  const doctor = cleanText(obj.doctor, 40);
  if (doctor) out.doctor = doctor;

  const visitRoute = cleanText(obj.visit_route, 60);
  if (visitRoute) out.visit_route = visitRoute;

  const occupation = cleanText(obj.occupation, 40);
  if (occupation) out.occupation = occupation;

  const active = cleanText(obj.active_treatment, 120);
  if (active) out.active_treatment = active;

  const planned = cleanText(obj.planned_treatment, 120);
  if (planned) out.planned_treatment = planned;

  const ins = inferInsuranceFromCode(obj.insurance_type);
  if (ins) out.insurance_type = ins;

  if (typeof obj.is_first_visit_only === "boolean") {
    out.is_first_visit_only = obj.is_first_visit_only;
  }
  if (typeof obj.tenure_years === "number" && Number.isFinite(obj.tenure_years) && obj.tenure_years >= 0 && obj.tenure_years <= 100) {
    out.tenure_years = Math.floor(obj.tenure_years);
  }
  if (
    obj.loyalty_tier &&
    ["10년+찐단골", "5년+단골", "3년+단골", "재진", "신규초진"].includes(String(obj.loyalty_tier))
  ) {
    out.loyalty_tier = obj.loyalty_tier as StoredPatientProfile["loyalty_tier"];
  }
  if (obj.is_family_household === true) {
    out.is_family_household = true;
  }

  const sourceEmr = cleanText(obj.source_emr, 40);
  if (sourceEmr) out.source_emr = sourceEmr;

  if (obj.extra && typeof obj.extra === "object" && !Array.isArray(obj.extra)) {
    const cleanExtra: Record<string, string> = {};
    for (const [k, v] of Object.entries(obj.extra as Record<string, unknown>).slice(0, 20)) {
      const ck = cleanText(k, 40);
      const cv = cleanText(v, 100);
      if (ck && cv && !/(주민|증번호|피보험|email|메일|우편|url|계좌|카드)/i.test(ck)) {
        cleanExtra[ck] = cv;
      }
    }
    if (Object.keys(cleanExtra).length > 0) {
      out.extra = cleanExtra;
    }
  }

  return out;
}

/**
 * 다중 엑셀 파일 업로드 시 기존 프로필을 파괴하지 않고 빈 칸만 채우거나 새 값으로 갱신합니다.
 */
export function mergeStoredPatientProfile(
  existing: StoredPatientProfile | undefined,
  incoming: StoredPatientProfile,
  options?: { incomingLastVisitISO?: string }
): StoredPatientProfile {
  if (!existing) {
    const first: StoredPatientProfile = {
      ...incoming,
      updated_at: new Date().toISOString(),
    };
    if (
      first.registered_date &&
      options?.incomingLastVisitISO &&
      options.incomingLastVisitISO > first.registered_date
    ) {
      first.is_first_visit_only = false;
    }
    return first;
  }

  const merged: StoredPatientProfile = {
    ...existing,
    chart_no: incoming.chart_no || existing.chart_no,
    updated_at: new Date().toISOString(),
  };

  const strFields: Array<
    Exclude<keyof StoredPatientProfile, "chart_no" | "updated_at" | "is_first_visit_only" | "extra">
  > = [
    "gender",
    "age",
    "birthday_md",
    "registered_date",
    "district",
    "vip",
    "doctor",
    "visit_route",
    "occupation",
    "active_treatment",
    "planned_treatment",
    "insurance_type",
    "source_emr",
  ];

  for (const field of strFields) {
    const val = incoming[field];
    if (typeof val === "string" && val.trim().length > 0) {
      (merged as any)[field] = val.trim();
    }
  }

  // 한 번 재진(false)이 확인되거나 이후 내원일이 등록일보다 늦으면 초진 전용 플래그를 false로 갱신
  if (typeof incoming.is_first_visit_only === "boolean") {
    merged.is_first_visit_only =
      existing.is_first_visit_only === false
        ? false
        : incoming.is_first_visit_only;
  }
  if (
    merged.registered_date &&
    options?.incomingLastVisitISO &&
    options.incomingLastVisitISO > merged.registered_date
  ) {
    merged.is_first_visit_only = false;
  }
  if (typeof incoming.tenure_years === "number") {
    merged.tenure_years = incoming.tenure_years;
  }
  if (incoming.loyalty_tier) {
    merged.loyalty_tier = incoming.loyalty_tier;
  }
  if (incoming.is_family_household === true) {
    merged.is_family_household = true;
  }
  if (merged.registered_date && options?.incomingLastVisitISO) {
    const recomputed = deriveLoyaltyFromDates(merged.registered_date, options.incomingLastVisitISO);
    if (recomputed.tenure_years !== undefined) merged.tenure_years = recomputed.tenure_years;
    if (recomputed.loyalty_tier) merged.loyalty_tier = recomputed.loyalty_tier;
  }

  if (incoming.extra && Object.keys(incoming.extra).length > 0) {
    merged.extra = {
      ...(existing.extra || {}),
      ...incoming.extra,
    };
  }

  return merged;
}
