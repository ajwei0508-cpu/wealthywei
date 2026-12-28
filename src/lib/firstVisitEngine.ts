import * as XLSX from "xlsx";
import {
  detectOkchartPatientExport,
  inferInsuranceFromCode,
  parseAgeFromRrnPrefix,
} from "@/lib/okchartSchema";
import {
  SHEET_COLUMNS,
  type FirstVisitRow,
  type FirstVisitAnalytics,
  type FirstVisitAiReportData,
  type MissingDataReport,
  type ColumnMissingStat,
  type SheetColumnKey,
  type MonthlySummaryItem,
  type AgeGroupStat,
  type RouteGroupStat,
  type SymptomGroupStat,
} from "@/types/firstVisit";

export interface AiColumnMappingHint {
  detectedEmr?: string;
  columnMap?: Partial<Record<SheetColumnKey | "chartNo" | "phone" | "birthOrRrn", number[]>>;
  valueNormalizations?: {
    visitTypeMap?: Record<string, "초진" | "재초진" | "재진" | "">;
    insuranceTypeMap?: Record<string, "건보" | "자보" | "비급여" | "">;
    reservationMap?: Record<string, "유" | "무" | "">;
  };
  rowEnhancements?: Record<
    number,
    {
      visitType?: string;
      insuranceType?: string;
      treatmentDetail?: string;
      nextReservation?: string;
      visitRoute?: string;
      nonCoveredList?: string;
    }
  >;
}

export interface RawTableExtraction {
  fileName: string;
  headers: string[];
  rawHeadersRow: string[];
  superHeadersRow: string[];
  dataRows: any[][];
  fallbackDateISO: string;
  isGoogleSheetTemplate: boolean;
}

export interface ParsedPatientEvent {
  kind: "new_episode" | "revisit_only";
  chartNo: string;
  phone: string;
  row: FirstVisitRow;
}

export interface MergeUploadResult {
  mergedRows: FirstVisitRow[];
  emrDetected: string;
  newPatientsAdded: number;
  existingRowsUpdated: number;
  revisitsUpdated: number;
  pureRevisitsSkipped: number;
  unmappedColumns: SheetColumnKey[];
}

function cleanStr(val: any): string {
  if (val === null || val === undefined) return "";
  return String(val).replace(/\r\n/g, " ").replace(/\n/g, " ").trim();
}

function normHeader(val: any): string {
  if (val === null || val === undefined) return "";
  return String(val).replace(/[\s\r\n\t"''()\[\]\/·\-_:]/g, "").toLowerCase();
}

/**
 * 한국 표준시(KST, UTC+9) 기준 오늘 날짜 YYYY-MM-DD 반환
 */
export function getTodayKSTISO(): string {
  const now = new Date();
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
}

/**
 * 날짜 파싱: Excel 시리얼 넘버(UTC 정확 계산), YYYY-MM-DD, YYYYMMDD, YYMMDD, M월 D일 등
 */
export function parseAnyDateToISO(val: any, referenceYear?: number): string {
  if (val === null || val === undefined || val === "") return "";
  const refYear = referenceYear || Number(getTodayKSTISO().slice(0, 4));

  if (typeof val === "number") {
    if (val > 35000 && val < 65000) {
      const utcMs = Math.round((val - 25569) * 86400) * 1000;
      const d = new Date(utcMs);
      const y = d.getUTCFullYear();
      const m = String(d.getUTCMonth() + 1).padStart(2, "0");
      const day = String(d.getUTCDate()).padStart(2, "0");
      return `${y}-${m}-${day}`;
    }
    // 숫자형 YYYYMMDD 예: 20260501
    const numStr = String(Math.trunc(val));
    if (/^(202\d|203\d)(\d{2})(\d{2})$/.test(numStr)) {
      return `${numStr.slice(0, 4)}-${numStr.slice(4, 6)}-${numStr.slice(6, 8)}`;
    }
    return "";
  }

  const s = String(val).trim();
  if (!s) return "";

  // 1. YYYY-MM-DD, YYYY.MM.DD, YYYY/MM/DD, YYYY년 M월 D일
  const mFull = s.match(/(201\d|202\d|203\d)\s*[년.\-\/]\s*(\d{1,2})\s*[월.\-\/]\s*(\d{1,2})/);
  if (mFull) {
    const mo = Number(mFull[2]);
    const da = Number(mFull[3]);
    if (mo >= 1 && mo <= 12 && da >= 1 && da <= 31) {
      return `${mFull[1]}-${String(mo).padStart(2, "0")}-${String(da).padStart(2, "0")}`;
    }
  }

  // 1.5 MM/DD/YYYY (실제 오케이차트 기본 날짜 출력 형식)
  const mMDY = s.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.]((19|20)\d{2})$/);
  if (mMDY) {
    const mo = Number(mMDY[1]);
    const da = Number(mMDY[2]);
    if (mo >= 1 && mo <= 12 && da >= 1 && da <= 31) {
      return `${mMDY[3]}-${String(mo).padStart(2, "0")}-${String(da).padStart(2, "0")}`;
    }
  }

  // 2. YYYYMMDD
  const m8 = s.match(/^(201\d|202\d|203\d)(\d{2})(\d{2})$/);
  if (m8) {
    return `${m8[1]}-${m8[2]}-${m8[3]}`;
  }

  // 3. YY-MM-DD or YY.MM.DD or YYMMDD
  const m6Sep = s.match(/^(\d{2})[.\-\/](\d{1,2})[.\-\/](\d{1,2})$/);
  if (m6Sep) {
    const yr = Number(m6Sep[1]) + 2000;
    const mo = Number(m6Sep[2]);
    const da = Number(m6Sep[3]);
    if (mo >= 1 && mo <= 12 && da >= 1 && da <= 31) {
      return `${yr}-${String(mo).padStart(2, "0")}-${String(da).padStart(2, "0")}`;
    }
  }

  const m6 = s.match(/^(2\d|30)(\d{2})(\d{2})$/);
  if (m6) {
    const mo = Number(m6[2]);
    const da = Number(m6[3]);
    if (mo >= 1 && mo <= 12 && da >= 1 && da <= 31) {
      return `20${m6[1]}-${m6[2]}-${m6[3]}`;
    }
  }

  // 4. "5월 1일", "5월1일", "05/01", "5-1"
  const mKorMD = s.match(/^(\d{1,2})\s*월\s*(\d{1,2})\s*일?$/);
  if (mKorMD) {
    const mo = Number(mKorMD[1]);
    const da = Number(mKorMD[2]);
    if (mo >= 1 && mo <= 12 && da >= 1 && da <= 31) {
      return `${refYear}-${String(mo).padStart(2, "0")}-${String(da).padStart(2, "0")}`;
    }
  }

  const mSlashMD = s.match(/^(\d{1,2})[\/\-](\d{1,2})$/);
  if (mSlashMD) {
    const mo = Number(mSlashMD[1]);
    const da = Number(mSlashMD[2]);
    if (mo >= 1 && mo <= 12 && da >= 1 && da <= 31) {
      return `${refYear}-${String(mo).padStart(2, "0")}-${String(da).padStart(2, "0")}`;
    }
  }

  return "";
}

/**
 * ISO 날짜("2026-05-01") -> 2번 구글 시트 스타일("5월 1일") 변환
 */
export function formatISOToKoreanMD(iso: string): string {
  if (!iso) return "";
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return iso;
  return `${Number(m[2])}월 ${Number(m[3])}일`;
}

/**
 * 파일명 또는 상단 메타 텍스트에서 날짜 추출
 */
export function extractFallbackDateISO(fileName: string, topRows: any[][]): string {
  // 1. 상단 타이틀/기간 행 검색
  for (const row of topRows) {
    const joined = (row || []).map(cleanStr).join(" ");
    const m = joined.match(/(202\d|203\d)\s*[년.\-\/]\s*(\d{1,2})\s*[월.\-\/]\s*(\d{1,2})/);
    if (m) {
      return `${m[1]}-${String(Number(m[2])).padStart(2, "0")}-${String(Number(m[3])).padStart(2, "0")}`;
    }
  }
  // 2. 파일명 검색
  const fnFull = fileName.match(/(202\d|203\d)[.\-_년\s]*(\d{1,2})[.\-_월\s]*(\d{1,2})/);
  if (fnFull) {
    const mo = Number(fnFull[2]);
    const da = Number(fnFull[3]);
    if (mo >= 1 && mo <= 12 && da >= 1 && da <= 31) {
      return `${fnFull[1]}-${String(mo).padStart(2, "0")}-${String(da).padStart(2, "0")}`;
    }
  }
  const fnKor = fileName.match(/(\d{1,2})\s*월\s*(\d{1,2})(?:\s*일)?(?=\D|$)/);
  if (fnKor) {
    const mo = Number(fnKor[1]);
    const da = Number(fnKor[2]);
    if (mo >= 1 && mo <= 12 && da >= 1 && da <= 31) {
      const y = Number(getTodayKSTISO().slice(0, 4));
      return `${y}-${String(mo).padStart(2, "0")}-${String(da).padStart(2, "0")}`;
    }
  }
  const fnShort6 = fileName.match(/(?:^|\D)(2\d|30)(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])(?=\D|$)/);
  if (fnShort6) {
    return `20${fnShort6[1]}-${fnShort6[2]}-${fnShort6[3]}`;
  }
  return "";
}

/**
 * ArrayBuffer(엑셀/CSV/TXT)에서 테이블 헤더와 데이터 행 추출
 */
export function extractRawTableFromArrayBuffer(
  arrayBuffer: ArrayBuffer,
  fileName: string
): RawTableExtraction {
  const lower = fileName.toLowerCase();
  const bytes = new Uint8Array(arrayBuffer);
  // ZIP(.xlsx) = 0x50 0x4B, OLE2(.xls) = 0xD0 0xCF 0x11 0xE0
  const isZipXlsx = bytes.length >= 2 && bytes[0] === 0x50 && bytes[1] === 0x4b;
  const isOleXls =
    bytes.length >= 4 &&
    bytes[0] === 0xd0 &&
    bytes[1] === 0xcf &&
    bytes[2] === 0x11 &&
    bytes[3] === 0xe0;
  const isTextOrHtmlFile =
    lower.endsWith(".csv") ||
    lower.endsWith(".txt") ||
    lower.endsWith(".tsv") ||
    (!isZipXlsx && !isOleXls);

  let wb: XLSX.WorkBook;

  if (isTextOrHtmlFile) {
    const utf8Text = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
    const hasReplacementChar = utf8Text.includes("\uFFFD");
    const looksValidKorean = !hasReplacementChar && /[가-힣]/.test(utf8Text);

    let decoded = utf8Text;
    if (!looksValidKorean) {
      try {
        const eucKrText = new TextDecoder("euc-kr").decode(bytes);
        if (/[가-힣]/.test(eucKrText)) {
          decoded = eucKrText;
        }
      } catch {
        // ignore if euc-kr unsupported
      }
    }
    wb = XLSX.read(decoded, { type: "string", raw: true });
  } else {
    wb = XLSX.read(bytes, { type: "array", raw: true });
  }

  let rows: any[][] = [];
  for (const sName of wb.SheetNames) {
    const candidate = XLSX.utils.sheet_to_json<any[]>(wb.Sheets[sName], { header: 1, defval: "" });
    if (candidate && candidate.length > rows.length) {
      rows = candidate;
    }
    if (rows.length >= 3) break;
  }

  if (!rows || rows.length === 0) {
    return {
      fileName,
      headers: [],
      rawHeadersRow: [],
      superHeadersRow: [],
      dataRows: [],
      fallbackDateISO: "",
      isGoogleSheetTemplate: false,
    };
  }

  // 헤더 행 탐색 (상위 25행 내)
  let headerRowIdx = -1;
  let bestScore = 0;

  const headerKeywords = [
    "환자이름",
    "환자명",
    "수진자명",
    "수진자",
    "성명",
    "이름",
    "고객명",
    "환자성명",
    "차트번호",
    "챠트번호",
    "등록번호",
    "병록번호",
    "초진재초진",
    "초재진",
    "초재구분",
    "보험구분",
    "환자구분",
    "수진일",
    "진료일",
    "내원일",
    "일자",
  ];

  for (let i = 0; i < Math.min(rows.length, 25); i++) {
    const r = rows[i] || [];
    const normed = r.map(normHeader).filter(Boolean);
    if (normed.length < 2) continue;

    let score = 0;
    for (const cell of normed) {
      for (const kw of headerKeywords) {
        if (cell.includes(kw)) score += 2;
      }
      if (cell === "나이" || cell === "연령" || cell === "만나이") score += 2;
      if (cell === "1회" || cell === "2회" || cell === "3회") score += 2;
      if (cell.includes("내원경로") || cell.includes("방문경로")) score += 2;
    }

    if (score > bestScore) {
      bestScore = score;
      headerRowIdx = i;
    }
  }

  if (headerRowIdx === -1) {
    headerRowIdx = 0;
  }

  const rawHeadersRow = (rows[headerRowIdx] || []).map(cleanStr);
  const superHeadersRow =
    headerRowIdx > 0 ? (rows[headerRowIdx - 1] || []).map(cleanStr) : [];

  // 상단 병합 그룹 헤더(예: 초진일 / 재내원일) 보정
  const mergedHeaders = rawHeadersRow.map((h, idx) => {
    const sup = superHeadersRow[idx] || "";
    if (sup && (sup.includes("초진일") || sup.includes("재내원일"))) {
      return `${sup}_${h}`;
    }
    return h;
  });

  const normedHeaders = rawHeadersRow.map(normHeader);
  const isGoogleSheetTemplate =
    normedHeaders.some((h) => h.includes("초진재초진")) &&
    normedHeaders.some((h) => h === "1회") &&
    normedHeaders.some((h) => h === "2회") &&
    normedHeaders.some((h) => h.includes("비급여목록"));

  const topMetaRows = rows.slice(0, headerRowIdx);
  const fallbackDateISO = extractFallbackDateISO(fileName, topMetaRows);

  const dataRows = rows.slice(headerRowIdx + 1).filter((r) => {
    if (!r || r.length === 0) return false;
    const nonEmpty = r.map(cleanStr).filter(Boolean);
    if (nonEmpty.length === 0) return false;
    // 합계/총계 요약 행 제외
    const rowJoined = r.map(cleanStr).join(" ");
    if (/\[합계\]|\[총계\]|\[소계\]/.test(rowJoined) || /^(합계|총계|소계|평균|총\s*\d+명|합\s*계)/.test(rowJoined.trim())) {
      return false;
    }
    const firstTwo = `${cleanStr(r[0])} ${cleanStr(r[1])}`;
    if (/^(합계|총계|소계|평균|총\s*\d+명|합\s*계)$/.test(firstTwo.trim()) || /\d+건$/.test(cleanStr(r[1])) || /\d+명$/.test(cleanStr(r[1]))) {
      return false;
    }
    return true;
  });

  return {
    fileName,
    headers: mergedHeaders,
    rawHeadersRow,
    superHeadersRow,
    dataRows,
    fallbackDateISO,
    isGoogleSheetTemplate,
  };
}

/**
 * 이름 정제 (예: "홍길동(남/45)" -> 이름 "홍길동", 보조 성별 "남", 보조 나이 "45")
 */
function parsePatientNameAndInlineAge(rawName: any): {
  name: string;
  inlineAge: string;
  inlineGender: string;
} {
  const s = cleanStr(rawName);
  if (!s) return { name: "", inlineAge: "", inlineGender: "" };

  // 예: "홍길동(남/64)" or "홍길동 (여, 45세)"
  const m = s.match(
    /^([가-힣a-zA-Z\s]+?)\s*\(\s*([남여MFmf])?\s*[\/,\s]*(\d{1,3})\s*세?\s*\)$/
  );
  if (m) {
    const gRaw = (m[2] || "").toUpperCase();
    const inlineGender =
      gRaw === "남" || gRaw === "M"
        ? "남"
        : gRaw === "여" || gRaw === "F"
        ? "여"
        : "";
    return { name: m[1].trim(), inlineAge: m[3], inlineGender };
  }
  // 예: "홍길동(남)"
  const mSexOnly = s.match(/^([가-힣a-zA-Z\s]+?)\s*\(\s*([남여MFmf])\s*\)$/);
  if (mSexOnly) {
    const gRaw = mSexOnly[2].toUpperCase();
    return {
      name: mSexOnly[1].trim(),
      inlineAge: "",
      inlineGender: gRaw === "남" || gRaw === "M" ? "남" : "여",
    };
  }
  // 예: "홍길동(12345)" -> 차트번호 분리
  const mChart = s.match(/^([가-힣a-zA-Z]+)\s*\(\d{3,}\)$/);
  if (mChart) {
    return { name: mChart[1].trim(), inlineAge: "", inlineGender: "" };
  }
  return { name: s, inlineAge: "", inlineGender: "" };
}

/**
 * 성별 추출: "남"/"여", "M"/"F", "남/64", 주민등록번호 뒷자리 첫 숫자(1·3·5·7=남, 2·4·6·8=여) 지원
 */
export function parseGenderValue(
  rawGender?: any,
  rawAgeOrSexAge?: any,
  rawBirthOrRrn?: any,
  inlineGender?: string
): string {
  const checkStr = (v: any): string => {
    const s = cleanStr(v);
    if (!s) return "";
    const compact = s.replace(/\s+/g, "").toUpperCase();
    if (compact === "남" || compact === "남자" || compact === "남성" || compact === "M" || compact === "MALE") {
      return "남";
    }
    if (compact === "여" || compact === "여자" || compact === "여성" || compact === "F" || compact === "FEMALE") {
      return "여";
    }
    const mCombo = compact.match(/^([남여MF])[\/,\-\s]?\d{1,3}/) || compact.match(/\d{1,3}세?[\/,\-\s]?([남여MF])$/);
    if (mCombo) {
      return mCombo[1] === "남" || mCombo[1] === "M" ? "남" : "여";
    }
    return "";
  };

  const g1 = checkStr(rawGender);
  if (g1) return g1;

  const g2 = checkStr(rawAgeOrSexAge);
  if (g2) return g2;

  if (rawBirthOrRrn !== null && rawBirthOrRrn !== undefined) {
    const b = cleanStr(rawBirthOrRrn);
    const mRrn = b.match(/^\d{6}\s*-?\s*([1-8])/);
    if (mRrn) {
      const code = Number(mRrn[1]);
      if ([1, 3, 5, 7].includes(code)) return "남";
      if ([2, 4, 6, 8].includes(code)) return "여";
    }
  }

  return inlineGender || "";
}

/**
 * 나이 추출: 숫자, "64세", "남/64", 주민번호 앞자리/생년월일 지원 (없으면 공란 "")
 */
export function parseAgeValue(rawAge: any, rawBirthOrRrn?: any, referenceYear?: number): string {
  const refYear = referenceYear || Number(getTodayKSTISO().slice(0, 4));

  if (rawAge !== null && rawAge !== undefined && String(rawAge).trim() !== "") {
    const s = String(rawAge).trim();
    if (/^\d{1,3}$/.test(s)) {
      const n = Number(s);
      if (n >= 0 && n <= 120) return String(n);
    }
    // "남/64", "여/45세", "M/31", "64세"
    const mGenderAge = s.match(/(?:[남여MFmf]\s*[\/,\-]\s*)?(\d{1,3})\s*세?/);
    if (mGenderAge && s.length <= 12) {
      const n = Number(mGenderAge[1]);
      if (n >= 0 && n <= 120) return String(n);
    }
  }

  if (rawBirthOrRrn !== null && rawBirthOrRrn !== undefined && String(rawBirthOrRrn).trim() !== "") {
    const b = String(rawBirthOrRrn).trim();
    // 주민등록번호 형식: YYMMDD-1******
    const mRrn = b.match(/^(\d{2})(\d{2})(\d{2})\s*-?\s*([1-8])/);
    if (mRrn) {
      const yy = Number(mRrn[1]);
      const g = Number(mRrn[4]);
      const century = g === 1 || g === 2 || g === 5 || g === 6 ? 1900 : 2000;
      const birthYear = century + yy;
      const age = refYear - birthYear;
      if (age >= 0 && age <= 120) return String(age);
    }
    // YYYY-MM-DD 생년월일
    const mBirth = b.match(/^(19\d{2}|20[0-2]\d)[.\-\/]?(\d{2})[.\-\/]?(\d{2})/);
    if (mBirth) {
      const age = refYear - Number(mBirth[1]);
      if (age >= 0 && age <= 120) return String(age);
    }
  }

  return "";
}

/**
 * 초진 / 재초진 / 재진 정규화 (모르면 공란 "")
 */
export function normalizeVisitType(
  raw: any,
  customMap?: Record<string, "초진" | "재초진" | "재진" | "">
): "초진" | "재초진" | "재진" | "" {
  const s = cleanStr(raw);
  if (!s) return "";
  if (customMap && s in customMap) return customMap[s];

  const compact = s.replace(/\s+/g, "");
  if (
    compact.includes("재초진") ||
    compact === "재초" ||
    compact.includes("90일초진") ||
    compact.includes("3개월초진") ||
    compact.includes("타상병초진") ||
    compact.includes("상병초진") ||
    compact.includes("종결후초진")
  ) {
    return "재초진";
  }
  if (
    compact.includes("초진") ||
    compact.includes("신환") ||
    compact.includes("신규") ||
    compact.includes("첫방문") ||
    compact.includes("첫내원")
  ) {
    return "초진";
  }
  if (
    compact.includes("재진") ||
    compact.includes("구환") ||
    compact.includes("재방문") ||
    compact === "기존"
  ) {
    return "재진";
  }
  return "";
}

/**
 * 환자구분 (건보 / 자보 / 비급여) 정규화 (없으면 공란 "")
 */
export function normalizeInsuranceType(
  raw: any,
  customMap?: Record<string, "건보" | "자보" | "비급여" | "">
): string {
  const s = cleanStr(raw);
  if (!s) return "";
  if (customMap && s in customMap) return customMap[s];

  const compact = s.replace(/\s+/g, "");
  if (compact.includes("자보") || compact.includes("자동차") || compact.includes("교통사고")) {
    return "자보";
  }
  if (
    compact.includes("비급여") ||
    compact.includes("비보험") ||
    compact === "일반" ||
    compact.includes("일반진료") ||
    compact === "자비"
  ) {
    return "비급여";
  }
  if (
    compact.includes("건보") ||
    compact.includes("건강보험") ||
    compact.includes("의보") ||
    compact.includes("의료급여") ||
    compact.includes("차상위") ||
    compact === "급여" ||
    compact === "보험"
  ) {
    return "건보";
  }
  if (compact.includes("산재")) {
    return "산재";
  }
  return s;
}

/**
 * 추나 유형("단순" | "복잡" | "") 정규화
 */
export function normalizeChunaType(raw?: any, fallbackDetail?: string): string {
  const check = (v: any): string => {
    const s = cleanStr(v).replace(/\s+/g, "");
    if (!s) return "";
    if (s.includes("복잡") || s.includes("특수")) return "복잡";
    if (s.includes("단순")) return "단순";
    return "";
  };
  return check(raw) || check(fallbackDetail) || "";
}

/**
 * 다음 진료 예약 안내 ("유" / "무" / "") 정규화
 */
export function normalizeReservation(
  raw: any,
  customMap?: Record<string, "유" | "무" | "">
): string {
  const s = cleanStr(raw);
  if (!s) return "";
  if (customMap && s in customMap) return customMap[s];

  const compact = s.replace(/\s+/g, "").toUpperCase();
  if (compact === "유" || compact === "O" || compact === "Y" || compact === "YES" || compact === "예약" || compact === "예약완료") {
    return "유";
  }
  if (compact === "무" || compact === "X" || compact === "N" || compact === "NO" || compact === "미예약" || compact === "없음") {
    return "무";
  }
  // 만약 다음 예약 일자(예: 2026-05-04 또는 5월 4일 10:30)가 적혀있다면 "유"로 판정
  if (/(202\d|203\d)[.\-\/]\d{1,2}[.\-\/]\d{1,2}|\d{1,2}\s*월\s*\d{1,2}\s*일|\d{1,2}:\d{2}/.test(s)) {
    return "유";
  }
  return "";
}

/**
 * EMR 종류 자동 판별
 */
export function detectEmrTypeFromHeaders(rawHeaders: string[], isTemplate: boolean): string {
  if (isTemplate) return "바른 초진 표준시트";
  if (detectOkchartPatientExport(rawHeaders)) return "오케이차트 (OKChart)";
  const joined = rawHeaders.map(normHeader).join("|");
  if (joined.includes("수진자명") && joined.includes("수진일")) return "한차트 (HanChart)";
  if (joined.includes("진료일자") && (joined.includes("보험유형") || joined.includes("초재진"))) return "오케이차트 (OKChart)";
  if (joined.includes("등록번호") && (joined.includes("자격") || joined.includes("내원일자"))) return "한의사랑 (Hanisarang)";
  if (joined.includes("병록번호") || joined.includes("만나이")) return "동의보감 (Donguibogam)";
  return "차트 자동감지 (범용 EMR)";
}

/**
 * 추출된 원시 테이블을 ParsedPatientEvent 배열 및 미매핑 컬럼 목록으로 변환
 * - 해당일(userFallbackDateISO / 파일 내 날짜 / 당일 날짜)에 맞춰 자동으로 날짜 기입
 */
export function convertRawTableToEvents(
  extraction: RawTableExtraction,
  userFallbackDateISO?: string,
  aiHint?: AiColumnMappingHint
): {
  events: ParsedPatientEvent[];
  emrDetected: string;
  unmappedColumns: SheetColumnKey[];
} {
  const { rawHeadersRow, superHeadersRow, dataRows, isGoogleSheetTemplate } = extraction;
  const effectiveFallbackDate =
    extraction.fallbackDateISO || userFallbackDateISO || getTodayKSTISO();
  const refYear = effectiveFallbackDate
    ? Number(effectiveFallbackDate.slice(0, 4))
    : Number(getTodayKSTISO().slice(0, 4));

  // 1) 바른 초진 표준 템플릿(구 19컬럼 & 신 20컬럼 & 성별 열 위치 변형/공란 헤더까지 100% 동적 매핑)
  if (isGoogleSheetTemplate) {
    let lastForwardFillDateISO = effectiveFallbackDate;
    let lastForwardFillLabel = effectiveFallbackDate ? formatISOToKoreanMD(effectiveFallbackDate) : "";

    const maxCols = Math.max(
      rawHeadersRow.length,
      ...dataRows.slice(0, 20).map((r) => (r ? r.length : 0))
    );
    const normedH = Array.from({ length: maxCols }, (_, i) => normHeader(rawHeadersRow[i]));
    const normedSup = Array.from({ length: maxCols }, (_, i) => normHeader(superHeadersRow[i]));
    const usedCols = new Set<number>();

    const claimCol = (matcher: (h: string, sup: string, idx: number) => boolean): number => {
      for (let i = 0; i < maxCols; i++) {
        if (usedCols.has(i)) continue;
        if (matcher(normedH[i] || "", normedSup[i] || "", i)) {
          usedCols.add(i);
          return i;
        }
      }
      return -1;
    };

    const cDate = claimCol(
      (h, sup) =>
        !sup.includes("초진일") &&
        !sup.includes("재내원일") &&
        !h.includes("예약") &&
        (h === "일자" || h === "날짜" || h.includes("내원일") || h.includes("진료일") || h.includes("수진일"))
    );
    const cName = claimCol(
      (h) => h.includes("환자이름") || h.includes("환자명") || h === "이름" || h === "성명" || h.includes("수진자")
    );
    let cGender = claimCol(
      (h) => h === "성별" || h === "남녀" || h === "남여" || h === "sex" || h === "gender"
    );
    const cAge = claimCol((h) => h === "나이" || h === "만나이" || h === "연령" || h.includes("성별나이"));
    const cVisitType = claimCol(
      (h) => h.includes("초진재초진") || h.includes("초재진") || h.includes("초재구분") || h.includes("신구환")
    );
    const cInsType = claimCol(
      (h) =>
        h.includes("환자구분") ||
        h.includes("보험구분") ||
        h.includes("보험유형") ||
        h.includes("급여구분") ||
        h.includes("종별")
    );
    const cDetail = claimCol(
      (h) =>
        h.includes("환자진료내역") ||
        h.includes("진료내역") ||
        h.includes("주소증") ||
        h.includes("상병") ||
        h.includes("치료내역") ||
        h.includes("증상")
    );
    const cChuna = claimCol(
      (h) => h === "추나" || h === "추나유형" || h.includes("추나구분")
    );
    const cResv = claimCol(
      (h) =>
        h.includes("다음진료예약") ||
        h.includes("예약안내") ||
        h.includes("다음예약") ||
        h.includes("예약유무") ||
        h.includes("예약여부")
    );
    const cFirst = claimCol(
      (h, sup) => h === "1회" || (sup.includes("초진일") && h.includes("1회")) || h === "초진일"
    );
    const cSecond = claimCol(
      (h, sup) => h === "2회" || (sup.includes("재내원일") && h.includes("2회"))
    );
    const cThird = claimCol(
      (h, sup) => h === "3회" || (sup.includes("재내원일") && h.includes("3회"))
    );
    const cRoute = claimCol(
      (h) => h.includes("내원경로") || h.includes("방문경로") || h.includes("유입경로")
    );
    const cNonCovList = claimCol(
      (h) =>
        (h.includes("비급여목록") || h.includes("비급여품목") || h.includes("비급여내역")) &&
        !h.includes("판매건수") &&
        !h.includes("목록별")
    );
    const cNonCovCnt = claimCol(
      (h) =>
        h.includes("목록별판매건수") ||
        h.includes("비급여판매건수") ||
        h.includes("비급여건수") ||
        h.includes("판매건수")
    );
    const cImmPay = claimCol((h) => h.includes("즉시결제") || h.includes("당일결제"));
    const cHerbalSum = claimCol(
      (h) => h.includes("한약월총") || h.includes("처방목적") || (h.includes("한약") && h.includes("건수"))
    );
    const cPkgCnt = claimCol((h) => h.includes("패키지건수") || h === "패키지");
    const cHerbalFollow = claimCol((h) => h.includes("연복") || h.includes("추가결제"));
    const cPkgRenew = claimCol(
      (h) => h.includes("종료후연장") || h.includes("패키지복용후") || h.includes("패키지연장")
    );
    const cDelayPay = claimCol(
      (h) => h.includes("1달이내") || h.includes("한달이내") || h.includes("지연결제")
    );

    // 만약 엑셀에 성별 헤더명이 비어있지만 셀 값들이 "남"/"여"로 기입된 열이 있다면 자동 감지
    if (cGender === -1) {
      for (let i = 0; i < maxCols; i++) {
        if (usedCols.has(i)) continue;
        const nonEmpty = dataRows
          .slice(0, 30)
          .map((row) => cleanStr(row?.[i]))
          .filter(Boolean);
        if (nonEmpty.length >= 2) {
          const genderHits = nonEmpty.filter((v) =>
            /^(남|여|남자|여자|남성|여성|M|F)$/i.test(v)
          ).length;
          if (genderHits / nonEmpty.length >= 0.7) {
            cGender = i;
            usedCols.add(i);
            break;
          }
        }
      }
    }

    const pick = (r: any[], colIdx: number) => (colIdx >= 0 ? r[colIdx] : undefined);
    const events: ParsedPatientEvent[] = [];

    dataRows.forEach((r, idx) => {
      const rawDate = pick(r, cDate);
      const parsedDateISO = parseAnyDateToISO(rawDate, refYear);
      if (parsedDateISO) {
        lastForwardFillDateISO = parsedDateISO;
        lastForwardFillLabel = formatISOToKoreanMD(parsedDateISO);
      } else if (cleanStr(rawDate)) {
        lastForwardFillLabel = cleanStr(rawDate);
      }

      const { name, inlineAge, inlineGender } = parsePatientNameAndInlineAge(pick(r, cName));
      if (!name) return;

      const finalDateISO = parsedDateISO || lastForwardFillDateISO || effectiveFallbackDate;
      const firstRaw = pick(r, cFirst);
      const secondRaw = pick(r, cSecond);
      const thirdRaw = pick(r, cThird);

      const firstISO = parseAnyDateToISO(firstRaw, refYear) || finalDateISO;
      const secondISO = parseAnyDateToISO(secondRaw, refYear);
      const thirdISO = parseAnyDateToISO(thirdRaw, refYear);

      const vTypeRaw = pick(r, cVisitType);
      const vTypeNorm = normalizeVisitType(vTypeRaw);
      const visitTypeVal = vTypeNorm === "재진" ? "" : vTypeNorm;

      const genderVal = parseGenderValue(pick(r, cGender), pick(r, cAge), undefined, inlineGender);

      const row: FirstVisitRow = {
        id: `fv_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 7)}`,
        visitDate: finalDateISO
          ? formatISOToKoreanMD(finalDateISO)
          : lastForwardFillLabel || cleanStr(rawDate),
        visitDateISO: finalDateISO,
        patientName: name,
        gender: genderVal,
        age: parseAgeValue(pick(r, cAge), undefined, refYear) || inlineAge,
        visitType: visitTypeVal,
        insuranceType: normalizeInsuranceType(pick(r, cInsType)),
        treatmentDetail: cleanStr(pick(r, cDetail)),
        chunaType: normalizeChunaType(pick(r, cChuna), cleanStr(pick(r, cDetail))),
        nextReservation: normalizeReservation(pick(r, cResv)),
        firstVisitDate: firstISO ? formatISOToKoreanMD(firstISO) : cleanStr(firstRaw),
        firstVisitISO: firstISO,
        secondVisitDate: secondISO ? formatISOToKoreanMD(secondISO) : "",
        secondVisitISO: secondISO,
        thirdVisitDate: thirdISO ? formatISOToKoreanMD(thirdISO) : "",
        thirdVisitISO: thirdISO,
        visitRoute: cleanStr(pick(r, cRoute)),
        nonCoveredList: cleanStr(pick(r, cNonCovList)),
        nonCoveredCount: cleanStr(pick(r, cNonCovCnt)),
        immediatePaymentCount: cleanStr(pick(r, cImmPay)),
        herbalMonthlySummary: cleanStr(pick(r, cHerbalSum)),
        packageCount: cleanStr(pick(r, cPkgCnt)),
        herbalFollowupPayment: cleanStr(pick(r, cHerbalFollow)),
        packageRenewal: cleanStr(pick(r, cPkgRenew)),
        delayedPaymentWithinMonth: cleanStr(pick(r, cDelayPay)),
        sourceFile: extraction.fileName,
        updatedAt: new Date().toISOString(),
      };

      events.push({
        kind: vTypeNorm === "재진" ? "revisit_only" : "new_episode",
        chartNo: "",
        phone: "",
        row,
      });
    });

    // 템플릿 자체에서 전체 공란인 열 계산
    const unmappedColumns = SHEET_COLUMNS.map((c) => c.key).filter((key) =>
      events.every((ev) => !cleanStr(ev.row[key]))
    );

    return {
      events,
      emrDetected: "바른 초진 표준시트",
      unmappedColumns,
    };
  }

  // 2) 일반 차트 프로그램(EMR) 일일 환자 리스트 매핑 (규칙 엔진 + AI 시맨틱 매핑 결합)
  const normed = rawHeadersRow.map((h, i) => {
    const sup = normHeader(superHeadersRow[i]);
    const cur = normHeader(h);
    return sup ? `${sup}_${cur}` : cur;
  });

  const findCols = (exactOrIncludes: string[], exclude: string[] = []): number[] => {
    const matched: number[] = [];
    normed.forEach((h, idx) => {
      if (!h) return;
      if (exclude.some((ex) => h.includes(ex))) return;
      if (exactOrIncludes.some((kw) => h === kw || h.includes(kw))) {
        matched.push(idx);
      }
    });
    return matched;
  };

  const pickCols = (
    key: SheetColumnKey | "chartNo" | "phone" | "birthOrRrn",
    fallbackKeywords: string[],
    exclude: string[] = []
  ): number[] => {
    const hinted = aiHint?.columnMap?.[key];
    if (Array.isArray(hinted) && hinted.length > 0) {
      return hinted.filter((idx) => typeof idx === "number" && idx >= 0 && idx < rawHeadersRow.length);
    }
    return findCols(fallbackKeywords, exclude);
  };

  const chartCols = pickCols("chartNo", ["차트번호", "챠트번호", "등록번호", "병록번호", "환자번호", "고객번호", "차트"]);
  const phoneCols = pickCols("phone", ["휴대폰", "휴대번호", "핸드폰", "모바일", "연락처", "전화번호"]);
  const birthCols = pickCols("birthOrRrn", ["주민번호", "주민등록번호", "주민등록앞자리", "생년월일", "생일"]);

  const dateCols = pickCols(
    "visitDate",
    ["진료일자", "수진일자", "수진일", "내원일자", "내원일", "최근내원일", "최근내원", "최종내원일", "최종내원", "진료일", "방문일자", "방문일", "접수일자", "접수일", "일자", "날짜"],
    ["예약", "생년", "생일", "초진일", "최초", "재내원", "등록"]
  );
  const nameCols = pickCols(
    "patientName",
    ["환자이름", "환자명", "수진자명", "수진자", "환자성명", "고객명", "성명", "이름"],
    ["원장", "의사", "담당", "소개자", "보호자", "주치의", "피보험"]
  );
  // 성별·나이는 명시적 헤더가 존재하면 AI 오매핑을 방지하기 위해 규칙 기반 정확 매칭을 최우선으로 결합
  const exactGenderCols = findCols(["성별", "남녀", "남여", "sex", "gender", "성별나이", "성별연령"]);
  const genderCols =
    exactGenderCols.length > 0
      ? exactGenderCols
      : pickCols("gender", ["성별", "남녀", "남여", "sex", "gender", "성별나이", "성별연령"]);
  const exactAgeCols = findCols(["만나이", "나이", "연령", "성별나이", "성별연령"]);
  const ageCols =
    exactAgeCols.length > 0
      ? exactAgeCols
      : pickCols("age", ["만나이", "나이", "연령", "성별나이", "성별연령"]);
  const visitTypeCols = pickCols(
    "visitType",
    ["초진재초진", "초재진", "초재구분", "초진구분", "신구환", "내원구분", "방문구분", "진료구분", "초재"],
    ["보험", "급여"]
  );
  const insCols = pickCols(
    "insuranceType",
    ["환자구분", "보험구분", "보험유형", "보험종별", "보험기호", "급여구분", "자격구분", "진료유형", "유형", "종별", "자격"],
    ["피보험", "증번호"]
  );
  const detailCols = pickCols(
    "treatmentDetail",
    [
      "환자진료내역",
      "진료내역",
      "주소증",
      "주호소",
      "주상병명",
      "주상병",
      "상병명",
      "진단명",
      "증상",
      "내원목적",
      "진행치료",
      "예정치료",
      "치료내역",
      "치료내용",
      "처방내역",
      "시술내역",
      "진료내용",
      "진료메모",
      "약침",
      "추나",
      "첩약",
      "첩건",
    ]
  );
  const chunaCols = pickCols("chunaType", ["추나구분", "추나유형", "추나"]);
  const resvCols = pickCols("nextReservation", [
    "다음진료예약안내",
    "다음예약",
    "차기예약",
    "예약유무",
    "예약안내",
    "예약일자",
    "예약일",
    "예약여부",
  ]);
  const firstVisitCols = pickCols(
    "firstVisitDate",
    ["초진일_1회", "1회", "초진일", "최초내원일", "최초등록일", "등록일"],
    ["등록번호", "주민등록"]
  );
  const secondVisitCols = pickCols("secondVisitDate", ["재내원일_2회", "2회"]);
  const thirdVisitCols = pickCols("thirdVisitDate", ["재내원일_3회", "3회"]);
  const routeCols = pickCols("visitRoute", ["내원경로", "방문경로", "유입경로", "인지경로", "내원동기", "마케팅경로", "소개자"]);
  const nonCovListCols = pickCols("nonCoveredList", ["비급여목록", "비급여품목", "비급여내역", "비보험내역"]);
  const nonCovCntCols = pickCols("nonCoveredCount", ["비급여목록별판매건수", "비급여판매건수", "비급여건수"]);
  const immPayCols = pickCols("immediatePaymentCount", ["상담후즉시결제", "즉시결제건수", "당일결제"]);
  const herbalSumCols = pickCols("herbalMonthlySummary", ["한약월총건수", "한약건수", "처방목적"]);
  const pkgCntCols = pickCols("packageCount", ["패키지건수"]);
  const herbalFollowCols = pickCols("herbalFollowupPayment", ["1제복용후추가결제", "연복유무", "연복"]);
  const pkgRenewCols = pickCols("packageRenewal", ["패키지복용후종료후연장", "패키지연장"]);
  const delayPayCols = pickCols("delayedPaymentWithinMonth", ["상담후1달이내결제", "1달이내결제"]);

  const colRegistry: Record<SheetColumnKey, number[]> = {
    visitDate: dateCols,
    patientName: nameCols,
    gender: [...genderCols, ...birthCols],
    age: [...ageCols, ...birthCols],
    visitType: visitTypeCols,
    insuranceType: insCols,
    treatmentDetail: detailCols,
    chunaType: chunaCols,
    nextReservation: resvCols,
    firstVisitDate: firstVisitCols.length > 0 ? firstVisitCols : dateCols,
    secondVisitDate: secondVisitCols,
    thirdVisitDate: thirdVisitCols,
    visitRoute: routeCols,
    nonCoveredList: nonCovListCols,
    nonCoveredCount: nonCovCntCols,
    immediatePaymentCount: immPayCols,
    herbalMonthlySummary: herbalSumCols,
    packageCount: pkgCntCols,
    herbalFollowupPayment: herbalFollowCols,
    packageRenewal: pkgRenewCols,
    delayedPaymentWithinMonth: delayPayCols,
  };

  // 차트에 아예 존재하지 않는 컬럼 목록 (2회/3회는 재내원 누적 매칭 항목이므로 별도 안내)
  const unmappedColumns: SheetColumnKey[] = (Object.keys(colRegistry) as SheetColumnKey[]).filter(
    (k) => {
      if (k === "visitDate" && effectiveFallbackDate) return false;
      if (k === "firstVisitDate" && (dateCols.length > 0 || effectiveFallbackDate)) return false;
      return colRegistry[k].length === 0;
    }
  );

  // 일자 전진 채움(Forward-fill) 및 해당일 자동 기입
  let runningDateISO = effectiveFallbackDate;
  const events: ParsedPatientEvent[] = [];

  dataRows.forEach((r, rowIdx) => {
    const rawNameCell = nameCols.length > 0 ? r[nameCols[0]] : "";
    const { name, inlineAge, inlineGender } = parsePatientNameAndInlineAge(rawNameCell);
    if (!name) return;

    const chartNo = chartCols.length > 0 ? cleanStr(r[chartCols[0]]) : "";
    const phone =
      phoneCols.map((cIdx) => cleanStr(r[cIdx])).find((v) => v.length > 0) || "";

    let rowDateISO = "";
    if (dateCols.length > 0) {
      rowDateISO = parseAnyDateToISO(r[dateCols[0]], refYear);
      if (rowDateISO) {
        runningDateISO = rowDateISO;
      } else if (runningDateISO) {
        rowDateISO = runningDateISO;
      }
    }
    if (!rowDateISO && effectiveFallbackDate) {
      rowDateISO = effectiveFallbackDate;
    }

    const aiRow = aiHint?.rowEnhancements?.[rowIdx];

    // 초진/재초진/재진 구분 (초재진 컬럼이 없고 등록일+최근내원이 있으면 자동 추론)
    const rawVisitType = visitTypeCols.length > 0 ? r[visitTypeCols[0]] : "";
    let normalizedVType =
      (aiRow?.visitType ? normalizeVisitType(aiRow.visitType) : "") ||
      normalizeVisitType(rawVisitType, aiHint?.valueNormalizations?.visitTypeMap);

    const rawFirstISO =
      firstVisitCols.length > 0 ? parseAnyDateToISO(r[firstVisitCols[0]], refYear) : "";
    if (!normalizedVType && rawFirstISO && rowDateISO) {
      if (rawFirstISO === rowDateISO) {
        normalizedVType = "초진";
      } else if (rawFirstISO < rowDateISO) {
        normalizedVType = "재진";
      }
    }

    // 진료 내역 조합 (여러 컬럼일 경우 의미 있는 값만 결합: 주소증/진행치료 + 예정치료 + 약침/추나/첩약 여부)
    let treatmentDetail = "";
    if (aiRow?.treatmentDetail !== undefined && cleanStr(aiRow.treatmentDetail)) {
      treatmentDetail = cleanStr(aiRow.treatmentDetail);
    } else if (detailCols.length > 0) {
      const symptomParts: string[] = [];
      const modalityTags: string[] = [];

      for (const cIdx of detailCols) {
        const hName = cleanStr(rawHeadersRow[cIdx]);
        const hCompact = hName.replace(/\s+/g, "");
        const val = cleanStr(r[cIdx]);
        if (!val || val === "0" || val === "-" || val.toUpperCase() === "N" || val === "무" || val === "X") {
          continue;
        }
        // 컬럼 자체가 약침/추나/첩약/한약 체크/금액 컬럼인 경우
        if (/^(약침|봉침|추나|첩약|첩건|한약|비급여)$/.test(hCompact)) {
          if (val === "O" || val === "Y" || val === "유" || /^\d[\d,]*$/.test(val)) {
            modalityTags.push(hCompact);
          } else {
            modalityTags.push(`${hCompact}:${val}`);
          }
        } else if (hCompact.includes("예정치료")) {
          modalityTags.push(`예정:${val}`);
        } else {
          symptomParts.push(val);
        }
      }

      const baseText = Array.from(new Set(symptomParts)).join(", ");
      const modText = Array.from(new Set(modalityTags)).join(" / ");
      if (baseText && modText) {
        treatmentDetail = `${baseText} (${modText})`;
      } else {
        treatmentDetail = baseText || modText;
      }
    }

    const genderVal = parseGenderValue(
      genderCols.length > 0 ? r[genderCols[0]] : "",
      ageCols.length > 0 ? r[ageCols[0]] : "",
      birthCols.length > 0 ? r[birthCols[0]] : "",
      inlineGender
    );

    const ageVal =
      parseAgeValue(
        ageCols.length > 0 ? r[ageCols[0]] : "",
        birthCols.length > 0 ? r[birthCols[0]] : "",
        refYear
      ) ||
      (birthCols.length > 0 ? parseAgeFromRrnPrefix(r[birthCols[0]], refYear) : "") ||
      inlineAge;

    let insuranceVal =
      (aiRow?.insuranceType ? normalizeInsuranceType(aiRow.insuranceType) : "") ||
      (insCols.length > 0
        ? normalizeInsuranceType(r[insCols[0]], aiHint?.valueNormalizations?.insuranceTypeMap)
        : "");
    if (
      insCols.length > 0 &&
      (!insuranceVal || !["건보", "자보", "비급여", "산재"].includes(insuranceVal))
    ) {
      const inferred = inferInsuranceFromCode(r[insCols[0]]);
      if (inferred === "자동차보험") insuranceVal = "자보";
      else if (inferred === "일반") insuranceVal = "비급여";
      else if (inferred === "산재") insuranceVal = "산재";
      else if (inferred === "건강보험" || inferred === "의료급여") {
        insuranceVal = "건보";
      }
    }

    const resvVal =
      (aiRow?.nextReservation ? normalizeReservation(aiRow.nextReservation) : "") ||
      (resvCols.length > 0
        ? normalizeReservation(r[resvCols[0]], aiHint?.valueNormalizations?.reservationMap)
        : "");

    const firstISO = rawFirstISO || rowDateISO;
    const secondISO =
      secondVisitCols.length > 0 ? parseAnyDateToISO(r[secondVisitCols[0]], refYear) : "";
    const thirdISO =
      thirdVisitCols.length > 0 ? parseAnyDateToISO(r[thirdVisitCols[0]], refYear) : "";

    const routeVal =
      cleanStr(aiRow?.visitRoute) || (routeCols.length > 0 ? cleanStr(r[routeCols[0]]) : "");
    const nonCovListVal =
      cleanStr(aiRow?.nonCoveredList) ||
      (nonCovListCols.length > 0 ? cleanStr(r[nonCovListCols[0]]) : "");

    const rowObj: FirstVisitRow = {
      id: `fv_${Date.now()}_${rowIdx}_${Math.random().toString(36).slice(2, 7)}`,
      chartNo: chartNo || undefined,
      phone: phone || undefined,
      visitDate: rowDateISO ? formatISOToKoreanMD(rowDateISO) : (dateCols.length > 0 ? cleanStr(r[dateCols[0]]) : ""),
      visitDateISO: rowDateISO,
      patientName: name,
      gender: genderVal,
      age: ageVal,
      visitType: normalizedVType === "재진" ? "" : normalizedVType,
      insuranceType: insuranceVal,
      treatmentDetail,
      chunaType: normalizeChunaType(
        chunaCols.length > 0 ? r[chunaCols[0]] : "",
        treatmentDetail
      ),
      nextReservation: resvVal,
      firstVisitDate: firstISO ? formatISOToKoreanMD(firstISO) : "",
      firstVisitISO: firstISO,
      secondVisitDate: secondISO ? formatISOToKoreanMD(secondISO) : "",
      secondVisitISO: secondISO,
      thirdVisitDate: thirdISO ? formatISOToKoreanMD(thirdISO) : "",
      thirdVisitISO: thirdISO,
      visitRoute: routeVal,
      nonCoveredList: nonCovListVal,
      nonCoveredCount: nonCovCntCols.length > 0 ? cleanStr(r[nonCovCntCols[0]]) : "",
      immediatePaymentCount: immPayCols.length > 0 ? cleanStr(r[immPayCols[0]]) : "",
      herbalMonthlySummary: herbalSumCols.length > 0 ? cleanStr(r[herbalSumCols[0]]) : "",
      packageCount: pkgCntCols.length > 0 ? cleanStr(r[pkgCntCols[0]]) : "",
      herbalFollowupPayment: herbalFollowCols.length > 0 ? cleanStr(r[herbalFollowCols[0]]) : "",
      packageRenewal: pkgRenewCols.length > 0 ? cleanStr(r[pkgRenewCols[0]]) : "",
      delayedPaymentWithinMonth: delayPayCols.length > 0 ? cleanStr(r[delayPayCols[0]]) : "",
      sourceFile: extraction.fileName,
      updatedAt: new Date().toISOString(),
    };

    events.push({
      kind: normalizedVType === "재진" ? "revisit_only" : "new_episode",
      chartNo,
      phone,
      row: rowObj,
    });
  });

  const emrDetected =
    aiHint?.detectedEmr || detectEmrTypeFromHeaders(rawHeadersRow, isGoogleSheetTemplate);

  return {
    events,
    emrDetected,
    unmappedColumns,
  };
}

/**
 * 동일 환자 판별 키 매칭 (차트번호 우선 -> 이름+전화번호 -> 이름+나이 -> 이름 단독)
 */
function isSamePatient(existing: FirstVisitRow, incoming: FirstVisitRow): boolean {
  if (existing.chartNo && incoming.chartNo) {
    return existing.chartNo === incoming.chartNo;
  }
  const nameA = existing.patientName.replace(/\s+/g, "");
  const nameB = incoming.patientName.replace(/\s+/g, "");
  if (!nameA || nameA !== nameB) return false;

  if (existing.phone && incoming.phone) {
    return existing.phone.replace(/\D/g, "") === incoming.phone.replace(/\D/g, "");
  }
  if (existing.age && incoming.age) {
    return existing.age === incoming.age;
  }
  return true;
}

function daysBetweenISO(isoA: string, isoB: string): number {
  if (!isoA || !isoB) return 9999;
  const tA = new Date(`${isoA}T00:00:00Z`).getTime();
  const tB = new Date(`${isoB}T00:00:00Z`).getTime();
  if (isNaN(tA) || isNaN(tB)) return 9999;
  return Math.round((tB - tA) / (86400 * 1000));
}

/**
 * 새로 파싱된 일일 환자 이벤트를 기존 시트 행 배열에 시계열로 지능형 병합
 * - 초진/재초진 -> 신규 행 생성 (동일일 중복 업로드 시 공란 필드만 보강 업데이트)
 * - 재진 -> 기존 초진/재초진 환자의 2회·3회 재내원일 자동 기입!
 * - 초/재 구분이 아예 없는 파일의 경우 -> 최근 90일 내 초진 기록이 있는 환자면 2회·3회 재내원으로 자동 연결, 없으면 신규 행 추가
 */
/**
 * 과거 성별 열 위치 오프셋으로 1칸 밀려 저장된 행을 자동 감지·복구하는 자가 치유 함수
 */
export function repairShiftedFirstVisitRows(inputRows: FirstVisitRow[]): FirstVisitRow[] {
  if (!Array.isArray(inputRows) || inputRows.length === 0) return [];
  return inputRows.map((r) => {
    const vt = cleanStr(r.visitType);
    const ins = cleanStr(r.insuranceType);
    const det = cleanStr(r.treatmentDetail);

    const isShifted =
      /^(남|여|남자|여자|M|F)$/i.test(vt) &&
      /^(초진|재초진|재진)$/.test(ins) &&
      /^(건보|자보|비급여|산재|일반|)$/.test(det);

    if (!isShifted) return r;

    const refYear = r.visitDateISO ? Number(r.visitDateISO.slice(0, 4)) : Number(getTodayKSTISO().slice(0, 4));
    const rawFirst = r.secondVisitISO || r.secondVisitDate || r.visitDateISO;
    const rawSecond = r.thirdVisitISO || r.thirdVisitDate;
    const rawThirdStr = cleanStr(r.visitRoute);
    const rawThirdVal = /^\d{5}$/.test(rawThirdStr) ? Number(rawThirdStr) : rawThirdStr;

    const firstISO = parseAnyDateToISO(rawFirst, refYear) || r.visitDateISO;
    const secondISO = parseAnyDateToISO(rawSecond, refYear);
    const thirdISO = parseAnyDateToISO(rawThirdVal, refYear);

    const normVt = normalizeVisitType(ins);
    return {
      ...r,
      gender: parseGenderValue(vt) || r.gender || "",
      visitType: normVt === "재진" ? "" : normVt,
      insuranceType: normalizeInsuranceType(det),
      treatmentDetail: cleanStr(r.nextReservation),
      nextReservation: "",
      firstVisitISO: firstISO,
      firstVisitDate: firstISO ? formatISOToKoreanMD(firstISO) : r.firstVisitDate,
      secondVisitISO: secondISO,
      secondVisitDate: secondISO ? formatISOToKoreanMD(secondISO) : "",
      thirdVisitISO: thirdISO,
      thirdVisitDate: thirdISO ? formatISOToKoreanMD(thirdISO) : "",
      visitRoute: cleanStr(r.nonCoveredList),
      nonCoveredList: cleanStr(r.nonCoveredCount),
      nonCoveredCount: cleanStr(r.immediatePaymentCount),
      immediatePaymentCount: cleanStr(r.herbalMonthlySummary),
      herbalMonthlySummary: cleanStr(r.packageCount),
      packageCount: cleanStr(r.herbalFollowupPayment),
      herbalFollowupPayment: cleanStr(r.packageRenewal),
      packageRenewal: cleanStr(r.delayedPaymentWithinMonth),
      delayedPaymentWithinMonth: "",
    };
  });
}

export function mergeParsedEventsIntoRows(
  existingRows: FirstVisitRow[],
  events: ParsedPatientEvent[],
  emrDetected: string,
  unmappedColumns: SheetColumnKey[]
): MergeUploadResult {
  const rows: FirstVisitRow[] = repairShiftedFirstVisitRows(existingRows).map((r) => ({ ...r }));
  const isStandardSheetUpload = emrDetected === "바른 초진 표준시트";

  // 날짜순 정렬하여 1회 -> 2회 -> 3회 체이닝이 순서대로 일어나도록 보장
  const sortedEvents = [...events].sort((a, b) => {
    const dA = a.row.visitDateISO || "9999-99-99";
    const dB = b.row.visitDateISO || "9999-99-99";
    if (dA !== dB) return dA.localeCompare(dB);
    // 동일 날짜면 초진/재초진을 먼저 처리
    if (a.kind !== b.kind) return a.kind === "new_episode" ? -1 : 1;
    return 0;
  });

  let newPatientsAdded = 0;
  let existingRowsUpdated = 0;
  let revisitsUpdated = 0;
  let pureRevisitsSkipped = 0;

  const backfillPatientDemographics = (incomingRow: FirstVisitRow): number => {
    const incGender = cleanStr(incomingRow.gender);
    const incAge = cleanStr(incomingRow.age);
    const incChart = cleanStr(incomingRow.chartNo);
    const incPhone = cleanStr(incomingRow.phone);
    if (!incGender && !incAge && !incChart && !incPhone) return 0;

    let updatedCount = 0;
    for (const existingRow of rows) {
      if (!isSamePatient(existingRow, incomingRow)) continue;
      let rowTouched = false;
      if (incGender && !cleanStr(existingRow.gender)) {
        existingRow.gender = incGender;
        rowTouched = true;
      }
      if (incAge && !cleanStr(existingRow.age)) {
        existingRow.age = incAge;
        rowTouched = true;
      }
      if (incChart && !cleanStr(existingRow.chartNo)) {
        existingRow.chartNo = incChart;
        rowTouched = true;
      }
      if (incPhone && !cleanStr(existingRow.phone)) {
        existingRow.phone = incPhone;
        rowTouched = true;
      }
      if (rowTouched) {
        existingRow.updatedAt = new Date().toISOString();
        updatedCount++;
      }
    }
    return updatedCount;
  };

  for (const ev of sortedEvents) {
    const incoming = ev.row;
    const visitISO = incoming.visitDateISO || incoming.firstVisitISO;

    // 1. 동일 환자 & 동일 초진일 중복 행 여부 확인
    const exactSameIdx = rows.findIndex(
      (r) =>
        isSamePatient(r, incoming) &&
        ((visitISO && (r.visitDateISO === visitISO || r.firstVisitISO === visitISO)) ||
          (!visitISO && r.visitDate === incoming.visitDate))
    );

    if (exactSameIdx !== -1 && ev.kind === "new_episode") {
      // 표준시트 재업로드 시 변경·추가 기입된 셀 반영 / 일반 EMR은 공란 컬럼만 보완
      const target = rows[exactSameIdx];
      let touched = false;
      for (const col of SHEET_COLUMNS) {
        const k = col.key;
        const incVal = cleanStr(incoming[k]);
        if (incVal && (isStandardSheetUpload ? cleanStr(target[k]) !== incVal : !cleanStr(target[k]))) {
          target[k] = incoming[k] || "";
          touched = true;
        }
      }
      if (incoming.secondVisitISO && (isStandardSheetUpload || !target.secondVisitISO)) {
        target.secondVisitISO = incoming.secondVisitISO;
        target.secondVisitDate = incoming.secondVisitDate;
        touched = true;
      }
      if (incoming.thirdVisitISO && (isStandardSheetUpload || !target.thirdVisitISO)) {
        target.thirdVisitISO = incoming.thirdVisitISO;
        target.thirdVisitDate = incoming.thirdVisitDate;
        touched = true;
      }
      if (!target.chartNo && incoming.chartNo) {
        target.chartNo = incoming.chartNo;
        touched = true;
      }
      if (!target.phone && incoming.phone) {
        target.phone = incoming.phone;
        touched = true;
      }
      if (touched) {
        target.updatedAt = new Date().toISOString();
        existingRowsUpdated++;
      }
      // 동일 환자의 다른 에피소드 행에도 공란인 성별·나이·차트번호·연락처가 있다면 함께 보강
      existingRowsUpdated += backfillPatientDemographics(incoming);
      continue;
    }

    // 2. 기존 초진/재초진 에피소드 중 재내원(2회/3회) 연결 대상 탐색
    const findPriorEpisode = (): FirstVisitRow | undefined => {
      if (!visitISO) return undefined;
      const candidates = rows.filter((r) => {
        if (!isSamePatient(r, incoming)) return false;
        const baseISO = r.firstVisitISO || r.visitDateISO;
        if (!baseISO) return false;
        const diffDays = daysBetweenISO(baseISO, visitISO);
        return diffDays > 0 && diffDays <= 120;
      });
      if (candidates.length === 0) return undefined;
      // 가장 최근 초진/재초진 에피소드에 매칭
      candidates.sort((a, b) =>
        (b.firstVisitISO || b.visitDateISO).localeCompare(a.firstVisitISO || a.visitDateISO)
      );
      return candidates[0];
    };

    const applyRevisitDate = (episode: FirstVisitRow, dateISO: string): boolean => {
      if (!dateISO) return false;
      const baseISO = episode.firstVisitISO || episode.visitDateISO;
      if (dateISO === baseISO || dateISO === episode.secondVisitISO || dateISO === episode.thirdVisitISO) {
        return false;
      }
      const formatted = formatISOToKoreanMD(dateISO);
      if (!episode.secondVisitDate) {
        episode.secondVisitISO = dateISO;
        episode.secondVisitDate = formatted;
        episode.updatedAt = new Date().toISOString();
        return true;
      }
      if (episode.secondVisitISO && dateISO < episode.secondVisitISO) {
        // 더 이른 날짜가 뒤늦게 업로드된 경우 2회와 3회 정렬
        if (!episode.thirdVisitDate) {
          episode.thirdVisitISO = episode.secondVisitISO;
          episode.thirdVisitDate = episode.secondVisitDate;
        }
        episode.secondVisitISO = dateISO;
        episode.secondVisitDate = formatted;
        episode.updatedAt = new Date().toISOString();
        return true;
      }
      if (!episode.thirdVisitDate && (!episode.secondVisitISO || dateISO > episode.secondVisitISO)) {
        episode.thirdVisitISO = dateISO;
        episode.thirdVisitDate = formatted;
        episode.updatedAt = new Date().toISOString();
        return true;
      }
      return false;
    };

    if (ev.kind === "revisit_only") {
      // 재진 명부라도 기존 환자의 공란 성별·나이·연락처가 포함되어 있으면 자동 보강
      existingRowsUpdated += backfillPatientDemographics(incoming);
      const prior = findPriorEpisode();
      if (prior && visitISO) {
        if (applyRevisitDate(prior, visitISO)) {
          revisitsUpdated++;
        }
      } else {
        pureRevisitsSkipped++;
      }
      continue;
    }

    // 초진/재초진 컬럼이 공란("")인 일일 명부에서 기존 최근 초진 환자가 다시 등장한 경우 -> 성별·나이 보강 + 재내원(2·3회) 자동 연결!
    if (!incoming.visitType && visitISO) {
      const prior = findPriorEpisode();
      if (prior) {
        existingRowsUpdated += backfillPatientDemographics(incoming);
        if (applyRevisitDate(prior, visitISO)) {
          revisitsUpdated++;
        }
        continue;
      }
    }

    // 3. 신규 초진/재초진 행으로 추가 (기존 동일 환자의 다른 행에 공란 성별·나이가 있으면 함께 보강)
    existingRowsUpdated += backfillPatientDemographics(incoming);
    rows.push(incoming);
    newPatientsAdded++;
  }

  // 전체 시트를 일자 오름차순으로 깔끔하게 정렬
  rows.sort((a, b) => {
    const dA = a.visitDateISO || a.firstVisitISO || "9999-99-99";
    const dB = b.visitDateISO || b.firstVisitISO || "9999-99-99";
    return dA.localeCompare(dB);
  });

  return {
    mergedRows: rows,
    emrDetected,
    newPatientsAdded,
    existingRowsUpdated,
    revisitsUpdated,
    pureRevisitsSkipped,
    unmappedColumns,
  };
}

/**
 * 4번 요구사항: 2번 시트 구성에서 없는 내용은 공란 유지 + 원장님께 상세 안내 리포트 생성
 */
export function computeMissingDataReport(rows: FirstVisitRow[]): MissingDataReport {
  const totalRows = rows.length;
  if (totalRows === 0) {
    return {
      totalRows: 0,
      completelyBlankColumns: [],
      partialBlankColumns: [],
      directorHeadline: "일일 환자 리스트를 업로드하시면 자동 매핑 결과 및 공란 항목 안내가 표시됩니다.",
      directorMessages: [],
    };
  }

  const allStats: ColumnMissingStat[] = SHEET_COLUMNS.map((col) => {
    const missingCount = rows.filter((r) => !cleanStr(r[col.key])).length;
    const missingPct = Number(((missingCount / totalRows) * 100).toFixed(1));
    return {
      key: col.key,
      label: col.label,
      shortLabel: col.shortLabel,
      missingCount,
      totalCount: totalRows,
      missingPct,
      isCompletelyBlank: missingCount === totalRows,
      guide: col.directorGuideWhenMissing,
      category: col.category,
    };
  });

  // 2회·3회 재내원일 및 추나(미시행 시 공란 자연스러움)는 누락 경고에서 제외
  const completelyBlankColumns = allStats.filter(
    (s) =>
      s.isCompletelyBlank &&
      s.key !== "secondVisitDate" &&
      s.key !== "thirdVisitDate" &&
      s.key !== "chunaType"
  );
  const partialBlankColumns = allStats.filter(
    (s) =>
      !s.isCompletelyBlank &&
      s.missingCount > 0 &&
      s.key !== "secondVisitDate" &&
      s.key !== "thirdVisitDate" &&
      s.key !== "chunaType"
  );

  const directorMessages: string[] = [];

  const coreAndRouteCompletelyBlank = completelyBlankColumns.filter(
    (c) => c.category === "core" || c.category === "marketing" || c.key === "nextReservation"
  );
  const nonCoveredCompletelyBlank = completelyBlankColumns.filter(
    (c) => c.category === "non_covered"
  );

  if (coreAndRouteCompletelyBlank.length > 0) {
    directorMessages.push(
      `업로드된 차트 리스트에 [${coreAndRouteCompletelyBlank
        .map((c) => c.shortLabel)
        .join(", ")}] 정보가 포함되지 않아 임의 기입 없이 공란으로 비워두었습니다. 차트 출력 항목을 추가하시거나 시트 셀을 클릭해 보완해 주세요.`
    );
  }

  if (nonCoveredCompletelyBlank.length > 0) {
    directorMessages.push(
      `비급여·상담 전환 추적 항목(${nonCoveredCompletelyBlank
        .map((c) => c.shortLabel)
        .join(", ")})은 일반 EMR 일일 명부에 없는 원내 경영 지표이므로 공란 처리되었습니다. 원장님/실장님께서 해당 환자 행에 직접 기입하시면 개인 계정에 안전하게 저장됩니다.`
    );
  }

  const keyPartials = partialBlankColumns.filter((c) =>
    ["age", "visitType", "insuranceType", "treatmentDetail", "nextReservation", "visitRoute"].includes(
      c.key
    )
  );
  if (keyPartials.length > 0) {
    const detailText = keyPartials
      .map((c) => `${c.shortLabel} ${c.missingCount}명(${c.missingPct}%)`)
      .join(" · ");
    directorMessages.push(
      `일부 환자에서 누락(공란)된 항목이 확인되었습니다: ${detailText}. 우측 [공란 환자만 보기] 필터로 빠르게 점검하실 수 있습니다.`
    );
  }

  const directorHeadline =
    completelyBlankColumns.length > 0 || keyPartials.length > 0
      ? `원장님 안내: 2번 표준 시트 19개 항목 중 차트에 없는 ${completelyBlankColumns.length}개 열은 공란 처리되었으며, 부분 미기재 ${keyPartials.length}개 항목이 감지되었습니다.`
      : "2번 표준 시트의 모든 필수 항목이 빠짐없이 기입되어 있습니다.";

  return {
    totalRows,
    completelyBlankColumns,
    partialBlankColumns,
    directorHeadline,
    directorMessages,
  };
}

/**
 * 고정된 질환 틀 없이, 시트('환자 진료 내역')에 실제 입력된 질환·증상 텍스트를
 * 구분자로 자동 분리·정제하여 입력된 질환명 그대로 동적 분류
 */
export function classifySymptomCategories(detail: string): string[] {
  const raw = cleanStr(detail);
  if (!raw) return [];

  // 괄호 안에 단순 처치 태그(예: "(약침 / 추나)")가 붙어있고 앞쪽에 질환명이 있으면 처치 태그만 분리 제거
  const strippedParen = raw
    .replace(
      /\(\s*(?:(?:약침|봉침|추나|단순추나|복잡추나|첩약|첩건|한약|비급여|침|부항|뜸|전침|물리치료|물치|도수|유|무|O|X|Y|N)(?:\s*[:/·,+\-]\s*[^)]*)?)\s*\)/gi,
      ""
    )
    .trim();
  const baseText = strippedParen || raw;

  // 구분자(, / + · & ; | 줄바꿈)로 복수 질환 자동 분리
  const rawTokens = baseText
    .split(/[,/+·&;|\n]+/)
    .map((t) =>
      t
        .replace(/^[\s\-•▪▶*]+|[\s\-•▪▶*]+$/g, "")
        .replace(/\s+/g, " ")
        .trim()
    )
    .filter((t) => t.length > 0 && !/^(?:유|무|없음|x|o|y|n|-|\.|0)$/i.test(t));

  if (rawTokens.length === 0) return [];

  // 단순 처치명 토큰은 실제 질환/증상 토큰이 함께 있을 때만 제외 (처치명 단독 입력 시 유지)
  const MODALITY_ONLY_RE =
    /^(?:약침|봉침|추나|단순추나|복잡추나|첩약|침|침치료|부항|뜸|전침|물리치료|물치|비급여|급여|보험|건보|자보)(?:\s*\d*(?:회|건|제)?)?$/i;
  const diseaseTokens = rawTokens.filter((t) => !MODALITY_ONLY_RE.test(t));
  const finalTokens = diseaseTokens.length > 0 ? diseaseTokens : rawTokens;

  // 동일 행 내 띄어쓰기 차이 중복 제거
  const seen = new Set<string>();
  const result: string[] = [];
  for (const tok of finalTokens) {
    const key = tok.replace(/\s+/g, "").toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(tok);
  }
  return result;
}

export function classifyAgeGroup(ageStr: string): string {
  const clean = cleanStr(ageStr);
  if (!clean) return "";
  const n = Number(clean.replace(/[^\d]/g, ""));
  if (isNaN(n) || n < 0 || n > 125) return "";
  if (n < 20) return "10대 이하";
  if (n < 30) return "20대";
  if (n < 40) return "30대";
  if (n < 50) return "40대";
  if (n < 60) return "50대";
  if (n < 70) return "60대";
  if (n < 80) return "70대";
  return "80대 이상";
}

export function classifyRouteCategory(routeStr: string): string {
  const s = cleanStr(routeStr);
  if (!s) return "";
  if (/소개|추천|지인|가족|입소문/.test(s)) return "소개";
  if (/인터넷|네이버|검색|블로그|플레이스|인스타|유튜브|당근|온라인|홈페이지|카카오/.test(s)) return "인터넷/검색";
  if (/지나가다|간판|현수막|전단지|버스|외관/.test(s)) return "간판/지나가다";
  if (/오래전|예전|기존|재방문/.test(s)) return "오래전내원";
  if (/집근처|근처|동네|직장근처|인근/.test(s)) return "집근처";
  return s;
}

/**
 * 3번 구글 문서(Doc) 차트 3종 및 요약 테이블용 정밀 통계 산출
 */
export function computeFirstVisitAnalytics(rows: FirstVisitRow[]): FirstVisitAnalytics {
  const totalPatients = rows.length;
  const ageLabels = ["10대 이하", "20대", "30대", "40대", "50대", "60대", "70대", "80대 이상"];

  if (totalPatients === 0) {
    return {
      totalPatients: 0,
      firstVisitCount: 0,
      reFirstVisitCount: 0,
      untypedVisitCount: 0,
      periodStart: "",
      periodEnd: "",
      periodLabel: "데이터 없음",
      overallSecondVisitCount: 0,
      overallThirdVisitCount: 0,
      overallSecondVisitRate: 0,
      overallThirdVisitRate: 0,
      overallReservationYesRate: 0,
      monthlySummary: [],
      dailySummary: [],
      ageDistribution: ageLabels.map((ageGroup) => ({
        ageGroup,
        total: 0,
        sharePct: 0,
        secondVisitCount: 0,
        thirdVisitCount: 0,
        secondVisitRate: 0,
        thirdVisitRate: 0,
      })),
      unknownAgeCount: 0,
      senior60PlusCount: 0,
      senior60PlusPct: 0,
      senior60PlusSecondRate: 0,
      senior60PlusThirdRate: 0,
      routeDistribution: [],
      recordedRouteCount: 0,
      missingRouteCount: 0,
      missingRoutePct: 0,
      symptomDistribution: [],
      missingSymptomCount: 0,
      insuranceBreakdown: [],
      nonCoveredRecordedRows: 0,
    };
  }

  let firstVisitCount = 0;
  let reFirstVisitCount = 0;
  let untypedVisitCount = 0;
  let overallSecondVisitCount = 0;
  let overallThirdVisitCount = 0;
  let resvYesTotal = 0;
  let resvRecordedTotal = 0;

  // 일자 전진 채움 보정 (수동 편집 등으로 일부 일자가 비어있는 경우 대비)
  let runningISO = "";
  const effectiveISOs: string[] = rows.map((r) => {
    const iso = r.visitDateISO || r.firstVisitISO || parseAnyDateToISO(r.visitDate) || parseAnyDateToISO(r.firstVisitDate);
    if (iso) runningISO = iso;
    return iso || runningISO;
  });

  const validISOs = effectiveISOs.filter(Boolean).sort();
  const periodStart = validISOs[0] || "";
  const periodEnd = validISOs[validISOs.length - 1] || "";

  let periodLabel = "전체 기간";
  if (periodStart && periodEnd) {
    const [y1, m1] = periodStart.split("-");
    const [y2, m2] = periodEnd.split("-");
    if (y1 === y2 && m1 === m2) {
      periodLabel = `${y1}년 ${Number(m1)}월 (${formatISOToKoreanMD(periodStart)} ~ ${formatISOToKoreanMD(periodEnd)})`;
    } else if (y1 === y2) {
      periodLabel = `${y1}년 ${Number(m1)}월 ~ ${Number(m2)}월`;
    } else {
      periodLabel = `${y1}년 ${Number(m1)}월 ~ ${y2}년 ${Number(m2)}월`;
    }
  }

  const monthMap = new Map<string, MonthlySummaryItem>();
  const dayMap = new Map<string, { total: number; second: number; third: number }>();
  const ageMap = new Map<string, { total: number; second: number; third: number }>();
  ageLabels.forEach((a) => ageMap.set(a, { total: 0, second: 0, third: 0 }));

  let unknownAgeCount = 0;
  const routeMap = new Map<string, { count: number; second: number; third: number }>();
  let missingRouteCount = 0;

  const symptomMap = new Map<
    string,
    { label: string; count: number; second: number; third: number }
  >();
  let missingSymptomCount = 0;

  const insMap = new Map<string, number>();
  let nonCoveredRecordedRows = 0;

  rows.forEach((r, idx) => {
    const has2nd = Boolean(cleanStr(r.secondVisitDate));
    const has3rd = Boolean(cleanStr(r.thirdVisitDate));
    if (has2nd) overallSecondVisitCount++;
    if (has3rd) overallThirdVisitCount++;

    if (r.visitType === "초진") firstVisitCount++;
    else if (r.visitType === "재초진") reFirstVisitCount++;
    else untypedVisitCount++;

    const resv = cleanStr(r.nextReservation);
    if (resv === "유" || resv === "무") {
      resvRecordedTotal++;
      if (resv === "유") resvYesTotal++;
    }

    const iso = effectiveISOs[idx];
    const monthKey = iso ? iso.slice(0, 7) : "일자미상";
    if (!monthMap.has(monthKey)) {
      monthMap.set(monthKey, {
        month: monthKey,
        totalPatients: 0,
        firstVisitOnly: 0,
        reFirstVisitOnly: 0,
        secondVisitCount: 0,
        thirdVisitCount: 0,
        secondVisitRate: 0,
        thirdVisitRate: 0,
        reservationYesCount: 0,
        reservationRecordedCount: 0,
        reservationYesRate: 0,
      });
    }
    const mItem = monthMap.get(monthKey)!;
    mItem.totalPatients++;
    if (r.visitType === "초진") mItem.firstVisitOnly++;
    if (r.visitType === "재초진") mItem.reFirstVisitOnly++;
    if (has2nd) mItem.secondVisitCount++;
    if (has3rd) mItem.thirdVisitCount++;
    if (resv === "유" || resv === "무") {
      mItem.reservationRecordedCount++;
      if (resv === "유") mItem.reservationYesCount++;
    }

    if (iso) {
      if (!dayMap.has(iso)) dayMap.set(iso, { total: 0, second: 0, third: 0 });
      const dItem = dayMap.get(iso)!;
      dItem.total++;
      if (has2nd) dItem.second++;
      if (has3rd) dItem.third++;
    }

    // 연령대
    const ag = classifyAgeGroup(r.age);
    if (ag && ageMap.has(ag)) {
      const aStat = ageMap.get(ag)!;
      aStat.total++;
      if (has2nd) aStat.second++;
      if (has3rd) aStat.third++;
    } else {
      unknownAgeCount++;
    }

    // 내원경로
    const rt = classifyRouteCategory(r.visitRoute);
    if (rt) {
      if (!routeMap.has(rt)) routeMap.set(rt, { count: 0, second: 0, third: 0 });
      const rStat = routeMap.get(rt)!;
      rStat.count++;
      if (has2nd) rStat.second++;
      if (has3rd) rStat.third++;
    } else {
      missingRouteCount++;
    }

    // 입력된 질환별 자동 분류 (고정 틀 없이 실제 입력된 질환명 기준으로 공백 정규화 병합 + 2·3차 추적)
    const syms = classifySymptomCategories(r.treatmentDetail);
    if (syms.length > 0) {
      syms.forEach((sym) => {
        const normKey = sym.replace(/\s+/g, "").toLowerCase();
        if (!symptomMap.has(normKey)) {
          symptomMap.set(normKey, { label: sym, count: 0, second: 0, third: 0 });
        }
        const sStat = symptomMap.get(normKey)!;
        sStat.count++;
        if (has2nd) sStat.second++;
        if (has3rd) sStat.third++;
      });
    } else {
      missingSymptomCount++;
    }

    // 환자구분
    const insLabel = cleanStr(r.insuranceType) || "미기재";
    insMap.set(insLabel, (insMap.get(insLabel) || 0) + 1);

    // 비급여/한약/패키지 입력 여부
    if (
      cleanStr(r.nonCoveredList) ||
      cleanStr(r.nonCoveredCount) ||
      cleanStr(r.immediatePaymentCount) ||
      cleanStr(r.herbalMonthlySummary) ||
      cleanStr(r.packageCount) ||
      cleanStr(r.delayedPaymentWithinMonth)
    ) {
      nonCoveredRecordedRows++;
    }
  });

  const pct = (num: number, den: number) => (den > 0 ? Number(((num / den) * 100).toFixed(1)) : 0);

  const monthlySummary: MonthlySummaryItem[] = Array.from(monthMap.values())
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((m) => ({
      ...m,
      secondVisitRate: pct(m.secondVisitCount, m.totalPatients),
      thirdVisitRate: pct(m.thirdVisitCount, m.totalPatients),
      reservationYesRate: pct(m.reservationYesCount, m.reservationRecordedCount || m.totalPatients),
    }));

  const dailySummary = Array.from(dayMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, d]) => ({
      date,
      label: formatISOToKoreanMD(date),
      totalPatients: d.total,
      secondVisitRate: pct(d.second, d.total),
      thirdVisitRate: pct(d.third, d.total),
    }));

  const knownAgeTotal = totalPatients - unknownAgeCount;
  const ageDistribution: AgeGroupStat[] = ageLabels.map((ageGroup) => {
    const st = ageMap.get(ageGroup)!;
    return {
      ageGroup,
      total: st.total,
      sharePct: pct(st.total, knownAgeTotal || totalPatients),
      secondVisitCount: st.second,
      thirdVisitCount: st.third,
      secondVisitRate: pct(st.second, st.total),
      thirdVisitRate: pct(st.third, st.total),
    };
  });

  const seniors = ["60대", "70대", "80대 이상"].map((k) => ageMap.get(k)!);
  const senior60PlusCount = seniors.reduce((acc, cur) => acc + cur.total, 0);
  const senior2nd = seniors.reduce((acc, cur) => acc + cur.second, 0);
  const senior3rd = seniors.reduce((acc, cur) => acc + cur.third, 0);

  const recordedRouteCount = totalPatients - missingRouteCount;
  const routeDistribution: RouteGroupStat[] = Array.from(routeMap.entries())
    .map(([route, st]) => ({
      route,
      count: st.count,
      shareOfRecordedPct: pct(st.count, recordedRouteCount),
      secondVisitRate: pct(st.second, st.count),
      thirdVisitRate: pct(st.third, st.count),
    }))
    .sort((a, b) => b.count - a.count);

  const symptomDistribution: SymptomGroupStat[] = Array.from(symptomMap.values())
    .map((st) => ({
      category: st.label,
      count: st.count,
      sharePct: pct(st.count, totalPatients),
      secondVisitCount: st.second,
      thirdVisitCount: st.third,
      secondVisitRate: pct(st.second, st.count),
      thirdVisitRate: pct(st.third, st.count),
    }))
    .sort(
      (a, b) =>
        b.count - a.count ||
        b.thirdVisitRate - a.thirdVisitRate ||
        a.category.localeCompare(b.category, "ko")
    );

  const insuranceBreakdown = Array.from(insMap.entries())
    .map(([label, count]) => ({
      label,
      count,
      pct: pct(count, totalPatients),
    }))
    .sort((a, b) => b.count - a.count);

  return {
    totalPatients,
    firstVisitCount,
    reFirstVisitCount,
    untypedVisitCount,
    periodStart,
    periodEnd,
    periodLabel,
    overallSecondVisitCount,
    overallThirdVisitCount,
    overallSecondVisitRate: pct(overallSecondVisitCount, totalPatients),
    overallThirdVisitRate: pct(overallThirdVisitCount, totalPatients),
    overallReservationYesRate: pct(resvYesTotal, resvRecordedTotal || totalPatients),
    monthlySummary,
    dailySummary,
    ageDistribution,
    unknownAgeCount,
    senior60PlusCount,
    senior60PlusPct: pct(senior60PlusCount, totalPatients),
    senior60PlusSecondRate: pct(senior2nd, senior60PlusCount),
    senior60PlusThirdRate: pct(senior3rd, senior60PlusCount),
    routeDistribution,
    recordedRouteCount,
    missingRouteCount,
    missingRoutePct: pct(missingRouteCount, totalPatients),
    symptomDistribution,
    missingSymptomCount,
    insuranceBreakdown,
    nonCoveredRecordedRows,
  };
}

/**
 * API 장애/한도 초과 시에도 3번 Google Doc 양식 그대로 정밀 분석을 제공하는 폴백 리포트 생성기
 */
export function buildFallbackAiReport(
  analytics: FirstVisitAnalytics,
  missingReport: MissingDataReport
): FirstVisitAiReportData {
  const topSymptoms = [...analytics.symptomDistribution]
    .filter((s) => s.count > 0)
    .sort((a, b) => b.count - a.count);

  const topRoute = analytics.routeDistribution[0];
  const youngGroups = analytics.ageDistribution.filter((a) =>
    ["10대 이하", "20대", "30대", "40대"].includes(a.ageGroup) && a.total > 0
  );
  const youngTotal = youngGroups.reduce((s, g) => s + g.total, 0);
  const young2nd = youngGroups.reduce((s, g) => s + g.secondVisitCount, 0);
  const young2ndRate = youngTotal > 0 ? ((young2nd / youngTotal) * 100).toFixed(1) : "0.0";

  const firstMonth = analytics.monthlySummary[0];
  const lastMonth = analytics.monthlySummary[analytics.monthlySummary.length - 1];
  const trendText =
    analytics.monthlySummary.length >= 2 && firstMonth && lastMonth
      ? `${firstMonth.month}월 ${firstMonth.totalPatients}명에서 ${lastMonth.month}월 ${lastMonth.totalPatients}명으로 흐름이 이어지고 있으며, 전체 평균 2차 재내원율은 ${analytics.overallSecondVisitRate}%, 3차 재내원율은 ${analytics.overallThirdVisitRate}%를 기록했습니다.`
      : `현재 수집된 기간 내 총 ${analytics.totalPatients}명(초진 ${analytics.firstVisitCount}명, 재초진 ${analytics.reFirstVisitCount}명)이 내원하였으며, 2차 재내원율 ${analytics.overallSecondVisitRate}%, 3차 재내원율 ${analytics.overallThirdVisitRate}%를 기록하고 있습니다.`;

  return {
    generatedAt: new Date().toISOString(),
    analyzedRowCount: analytics.totalPatients,
    introParagraph: `${analytics.periodLabel} 동안 수집된 초진 및 재초진 환자 데이터(총 ${analytics.totalPatients}건)를 바탕으로 월별·일별 환자 수 추이, 연령대별 재내원 특성, 내원 경로 및 주요 진료 부위에 대한 다각적 AI 분석 결과입니다.`,
    keyTakeaways: [
      {
        title: "1. 신규/재초진 환자 유입 흐름 및 연령대별 치료 순응도(재내원율) 진단",
        bullets: [
          {
            label: "환자 유입 및 재내원 추이",
            content: trendText,
          },
          {
            label: "고령층(60대 이상) 핵심 리텐션",
            content:
              analytics.senior60PlusCount > 0
                ? `60대 이상 고령층 환자(전체 환자의 ${analytics.senior60PlusPct}%, 총 ${analytics.senior60PlusCount}명)는 2차 재내원율 ${analytics.senior60PlusSecondRate}%, 3차 재내원율 ${analytics.senior60PlusThirdRate}%를 기록하며 원내 재방문율을 견인하고 있습니다.`
                : `연령 정보가 기입된 환자 데이터를 기준으로 연령대별 초기 이탈 구간을 점검할 필요가 있습니다.`,
          },
          {
            label: "청장년층 중도 이탈 방어 과제",
            content:
              youngTotal > 0
                ? `40대 이하 청장년·소아청소년 환자군(총 ${youngTotal}명)의 2차 재내원율은 ${young2ndRate}% 수준이므로, 초진 당일 치료 계획(최소 3회 집중 치료 골든타임) 안내 및 퇴실 전 다음 진료 예약 확정이 필요합니다.`
                : `연령 미기재(${analytics.unknownAgeCount}명) 환자의 연령 정보를 보완하면 세대별 정밀 이탈 관리가 가능합니다.`,
          },
        ],
      },
      {
        title: "2. 유입 경로별 충성도 분석 및 접수실 데이터(공란 항목) 관리 개선",
        bullets: [
          {
            label: "주력 유입 채널 성과",
            content: topRoute
              ? `내원 경로가 기록된 환자(${analytics.recordedRouteCount}명) 중 '${topRoute.route}' 유입이 ${topRoute.shareOfRecordedPct}%(${topRoute.count}명)로 가장 높으며, 해당 경로 환자의 2차 재내원율은 ${topRoute.secondVisitRate}%, 3차 재내원율은 ${topRoute.thirdVisitRate}%를 보였습니다.`
              : `현재 내원 경로 컬럼이 모두 공란으로 비어 있어 유입 채널별 리텐션 비교를 위해 접수 문진 보완이 필요합니다.`,
          },
          {
            label: "내원 경로 및 필수 항목 미기재율 점검",
            content: `전체 환자의 ${analytics.missingRoutePct}%(${analytics.missingRouteCount}명)에서 내원 경로가 공란 상태입니다. 접수 단계에서 내원 경로와 다음 진료 예약 안내(유/무) 수집 프로세스를 표준화하면 마케팅 ROI 분석 정확도가 크게 향상됩니다.`,
          },
        ],
      },
      {
        title: "3. 주요 진료 부위(주소증) 분포 및 한약·비급여 상담 연계 전략",
        bullets: [
          {
            label: "진료부위별 비중 및 삼진율(3회 내원율) 강·약점",
            content:
              topSymptoms.length > 0
                ? `주요 진료 영역은 ${topSymptoms
                    .slice(0, 3)
                    .map((s) => `'${s.category}'(${s.count}명, 삼진율 ${s.thirdVisitRate}%)`)
                    .join(", ")} 순입니다. 삼진율이 70% 미만인 취약 부위는 초진 당일 질환별 3회 집중 치료 티업을 강화하시기 바랍니다.`
                : `진료 내역(주소증/치료법)이 공란인 환자가 많아 상병/주소증 컬럼 포함 업로드를 권장드립니다.`,
          },
          {
            label: "비급여 및 한약·패키지 확장성",
            content:
              analytics.nonCoveredRecordedRows > 0
                ? `현재 비급여·한약·패키지 관련 기록이 ${analytics.nonCoveredRecordedRows}건 기입되어 있습니다. 근골격계 급여 초진 환자 중 재내원 순응도가 높은 환자군을 대상으로 약침·추나·맞춤 한약 상담 연계를 강화하시기 바랍니다.`
                : `2번 시트의 비급여 판매·즉시결제·한약 월총 건수·패키지·연복 항목이 현재 공란 상태입니다. 상담 실장/원장님께서 시트에 결제 내역을 함께 체크하시면 초진 대비 비급여 전환율까지 자동 산출됩니다.`,
          },
        ],
      },
    ],
    missingFieldsNotice: missingReport.directorMessages,
    footnote:
      "참고 및 전제 조건: 최근 내원 환자의 재내원율은 2·3회차 진료가 아직 도래하지 않은 진행 중 영향이 반영되었을 수 있습니다. 일자가 공란으로 입력된 연속 행은 동일 일자 전진 채움(Forward-fill) 기준으로 집계하였으며, 업로드된 차트에 없는 시트 항목은 임의 추정 없이 공란으로 유지하였습니다.",
    aiModelUsed: "barun-clinical-engine",
  };
}

/**
 * 2번 구글 시트 100% 동일 레이아웃(.xlsx) 내보내기
 */
export function exportFirstVisitWorkbookXlsx(rows: FirstVisitRow[], clinicName?: string) {
  const row0 = Array(21).fill("");
  row0[9] = "초진일";
  row0[10] = "재내원일";

  const row1 = SHEET_COLUMNS.map((c) => c.label);

  const dataMatrix = rows.map((r) => [
    r.visitDate || "",
    r.patientName || "",
    r.gender || "",
    r.age ? (isNaN(Number(r.age)) ? r.age : Number(r.age)) : "",
    r.visitType || "",
    r.insuranceType || "",
    r.treatmentDetail || "",
    r.chunaType || "",
    r.nextReservation || "",
    r.firstVisitDate || "",
    r.secondVisitDate || "",
    r.thirdVisitDate || "",
    r.visitRoute || "",
    r.nonCoveredList || "",
    r.nonCoveredCount || "",
    r.immediatePaymentCount || "",
    r.herbalMonthlySummary || "",
    r.packageCount || "",
    r.herbalFollowupPayment || "",
    r.packageRenewal || "",
    r.delayedPaymentWithinMonth || "",
  ]);

  const ws = XLSX.utils.aoa_to_sheet([row0, row1, ...dataMatrix]);

  // K1:L1 "재내원일" 병합
  ws["!merges"] = [{ s: { r: 0, c: 10 }, e: { r: 0, c: 11 } }];

  ws["!cols"] = [
    { wch: 11 }, // 일자
    { wch: 12 }, // 환자 이름
    { wch: 7 },  // 성별
    { wch: 7 },  // 나이
    { wch: 11 }, // 초진/재초진
    { wch: 14 }, // 환자구분
    { wch: 32 }, // 환자 진료 내역
    { wch: 9 },  // 추나
    { wch: 13 }, // 예약 안내
    { wch: 11 }, // 1회
    { wch: 11 }, // 2회
    { wch: 11 }, // 3회
    { wch: 14 }, // 내원경로
    { wch: 22 }, // 비급여 목록
    { wch: 16 }, // 비급여 판매 건수
    { wch: 16 }, // 상담후 즉시 결제
    { wch: 22 }, // 한약 건수·목적
    { wch: 12 }, // 패키지 건수
    { wch: 16 }, // 1제후 연복유무
    { wch: 18 }, // 패키지 종료연장
    { wch: 24 }, // 1달이내 지연결제
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "초진시스템_시트1");

  const today = getTodayKSTISO();
  const safeClinic = (clinicName || "한의원").replace(/[\\/:*?"<>|]/g, "_");
  XLSX.writeFile(wb, `${safeClinic}_초진시스템_${today}.xlsx`);
}
