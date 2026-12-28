import crypto from "crypto";
import * as XLSX from "xlsx";
import { redactPiiForLlm } from "@/lib/serverSecurity";
import { getServerGeminiApiKey, isBillingOrAuthError, model } from "@/lib/gemini";
import type {
  ApplicantAnalysisItem,
  ApplicantResumeDetail,
  CareerFinderDnaLink,
  DirectorPersonalityProfile,
} from "@/types/aiPartner";

export interface RawApplicantRecord {
  existingId?: string;
  maskedName: string;
  jobTitle: string;
  careerSummary: string;
  desiredSalary: string;
  desiredRegion: string;
  applicantArea?: string;
  photoStatus?: "present" | "missing" | "unknown";
  memoSnippet: string;
  sourceFileName?: string;
  sourceFileType?: "pdf" | "image" | "excel" | "text";
  attachmentId?: string;
  attachmentMime?: string;
  resumeDetail?: ApplicantResumeDetail;
}

export function isSupportedApplicantPdf(fileName: string, mimeType?: string): boolean {
  const mime = String(mimeType || "").toLowerCase().trim();
  if (mime === "application/pdf") return true;
  const lower = String(fileName || "").toLowerCase().trim();
  return lower.endsWith(".pdf");
}

function resolveApplicantImageMime(
  fileName: string,
  mimeType?: string
): "image/png" | "image/jpeg" | "image/webp" | null {
  const mime = String(mimeType || "").toLowerCase().trim();
  if (mime === "image/png") return "image/png";
  if (mime === "image/jpeg" || mime === "image/jpg") return "image/jpeg";
  if (mime === "image/webp") return "image/webp";

  const lower = String(fileName || "").toLowerCase().trim();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".webp")) return "image/webp";
  return null;
}

export function isSupportedApplicantImage(fileName: string, mimeType?: string): boolean {
  return resolveApplicantImageMime(fileName, mimeType) !== null;
}

function parseHasPhotoFlag(raw: unknown, treatUnsetAsMissing: boolean): "present" | "missing" | "unknown" {
  if (raw === true || raw === "true" || raw === "present") return "present";
  if (raw === false || raw === "false" || raw === "missing") return "missing";
  return treatUnsetAsMissing ? "missing" : "unknown";
}

/**
 * 지원자 실명 마스킹 (규칙 #8: 연락처·이메일·주민번호·상세주소는 애초에 버리고 이름도 가운데 가림)
 */
export function maskApplicantName(raw: unknown): string {
  const s = String(raw ?? "")
    .replace(/님.*$/, "")
    .replace(/[^가-힣a-zA-Z*○O]/g, "")
    .trim();
  if (!s) return "지원자";
  if (s.includes("*") || s.includes("○")) return s.slice(0, 12);
  if (s.length <= 1) return s;
  if (s.length === 2) return `${s[0]}*`;
  return `${s[0]}${"*".repeat(Math.min(2, s.length - 2))}${s[s.length - 1]}`;
}

function stripAllApplicantPii(raw: unknown, maxLen = 220): string {
  return redactPiiForLlm(String(raw ?? ""))
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

/**
 * 사람인 PDF 이력서 메모리 전용 비식별 파싱 (단일·복수 지원자 합본 PDF 제한 없음)
 */
export async function parseApplicantFromPdfBuffer(
  buffer: Buffer,
  fileName: string
): Promise<RawApplicantRecord[]> {
  if (!buffer || buffer.length === 0) {
    throw new Error(`빈 PDF 파일입니다. (${fileName})`);
  }
  if (!getServerGeminiApiKey()) {
    throw new Error("PDF 이력서 분석을 위해 서버 AI 키 설정이 필요합니다.");
  }

  const prompt = `당신은 한의원 채용 서류 정리를 돕는 비서입니다.
첨부된 PDF는 사람인/잡코리아 등 채용 사이트에서 내려받은 입사지원서(1명 또는 여러 명 합본)입니다.
개인정보 보호를 위해 아래 비식별 항목만 추출하여 순수 JSON 객체 1개로 응답하세요.

[절대 추출 금지 — 출력에 한 글자도 포함하지 마세요]
- 전화번호, 휴대폰 번호
- 이메일 주소
- 주민등록번호
- 생년월일, 출생연도
- 도로명·번지·아파트 동/호수 등 상세 집 주소 (시·도 + 시·군·구 단위까지만 허용. 예: "대전 대덕구", "대전 유성구", "충북 청주시")
- 실명 전체 (성+가운데 마스킹 형태로만 기재. 예: "김*수", "천*랑")

[사진 유무 판별 규칙]
- 이력서에 지원자의 실제 얼굴/증명사진이 첨부되어 있으면 "hasPhoto": true
- 사진 칸이 비어 있거나 기본 실루엣 아이콘뿐이거나 사진이 없으면 "hasPhoto": false

[추출 JSON 형식 — 포함된 지원자 전원]
{
  "applicants": [
    {
      "maskedName": "가운데를 *로 가린 이름 (모르면 '지원자')",
      "hasPhoto": true,
      "jobTitle": "지원 공고명 또는 지원 직무",
      "careerSummary": "총 경력 또는 주요 경력 요약 (예: 6년 3개월, 한의원 데스크 3년)",
      "desiredSalary": "희망연봉/급여 (없으면 빈 문자열)",
      "desiredRegion": "희망 근무 지역 (예: 대전 대덕구, 대전 전체)",
      "applicantArea": "지원자 거주 지역 시·도 + 시·군·구까지만 (상세주소 금지, 없으면 빈 문자열)",
      "qualifications": "보유 자격증/면허/차트 활용 키워드 (없으면 빈 문자열)",
      "education": "최종 학력·전공 요약 (개인정보 제외, 없으면 빈 문자열)",
      "careerHistory": ["이전 근무처·직무·기간·담당업무 요약 1", "이전 근무처·직무·기간·담당업무 요약 2"],
      "skills": ["보유 업무 스킬·차트·장비 키워드"],
      "selfIntroSummary": "자기소개서·경력기술에 드러난 이 지원자만의 실제 성향과 구체적 경험 2~4줄 요약 (개인정보 제외)",
      "memoSnippet": "핵심 특징·근무이력 특징 1~2줄 요약 (개인정보 제외, 없으면 빈 문자열)"
    }
  ]
}`;

  let rawText = "";
  try {
    const res = await model.generateContent({
      contents: [
        {
          role: "user",
          parts: [
            { text: prompt },
            {
              inlineData: {
                data: buffer.toString("base64"),
                mimeType: "application/pdf",
              },
            },
          ],
        },
      ],
      generationConfig: { responseMimeType: "application/json" },
    });
    rawText = res.response.text();
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err || "");
    if (isBillingOrAuthError(err) || msg.includes("429") || msg.includes("quota")) {
      throw new Error(
        "현재 PDF 분석 AI 한도 또는 인증 문제로 읽지 못했습니다. 잠시 후 다시 시도하거나 엑셀/텍스트로 입력해 주세요."
      );
    }
    throw new Error(
      "PDF 이력서를 읽는 중 문제가 발생했습니다. 암호가 걸려 있지 않은 사람인 PDF 파일인지 확인해 주세요."
    );
  }

  const cleaned = rawText.replace(/```json/gi, "").replace(/```/g, "").trim();
  const match = cleaned.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
  if (!match) {
    throw new Error(`PDF에서 지원자 정보를 읽지 못했습니다. (${fileName})`);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(match[0]);
  } catch {
    throw new Error(`PDF 분석 결과를 정리하지 못했습니다. 다시 시도해 주세요. (${fileName})`);
  }

  const list: Record<string, unknown>[] = Array.isArray(parsed)
    ? parsed
    : Array.isArray((parsed as Record<string, unknown>)?.applicants)
    ? ((parsed as Record<string, unknown>).applicants as Record<string, unknown>[])
    : parsed && typeof parsed === "object"
    ? [parsed as Record<string, unknown>]
    : [];

  const out: RawApplicantRecord[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const maskedName = maskApplicantName(item.maskedName || `지원자${out.length + 1}`);
    const jobTitle = stripAllApplicantPii(item.jobTitle, 80);
    const careerSummary = stripAllApplicantPii(item.careerSummary, 100);
    const desiredSalary = stripAllApplicantPii(item.desiredSalary, 60);
    const desiredRegion = stripAllApplicantPii(item.desiredRegion, 60);
    const applicantArea = stripAllApplicantPii(item.applicantArea, 60);
    const photoStatus = parseHasPhotoFlag(item.hasPhoto, true);
    const qualifications = stripAllApplicantPii(item.qualifications, 140);
    const education = stripAllApplicantPii(item.education, 120);
    const selfIntroSummary = stripAllApplicantPii(item.selfIntroSummary, 550);
    const careerHistory = Array.isArray(item.careerHistory)
      ? item.careerHistory
          .map((c) => stripAllApplicantPii(c, 160))
          .filter(Boolean)
          .slice(0, 8)
      : [];
    const skills = Array.isArray(item.skills)
      ? item.skills
          .map((s) => stripAllApplicantPii(s, 50))
          .filter(Boolean)
          .slice(0, 12)
      : [];
    const memo = stripAllApplicantPii(item.memoSnippet, 220);
    const memoSnippet = [qualifications ? `자격:${qualifications}` : "", memo]
      .filter(Boolean)
      .join(" / ");

    if (!jobTitle && !careerSummary && !desiredRegion && !memoSnippet && !selfIntroSummary) continue;
    out.push({
      maskedName,
      jobTitle,
      careerSummary,
      desiredSalary,
      desiredRegion,
      applicantArea,
      photoStatus,
      memoSnippet,
      sourceFileName: fileName,
      sourceFileType: "pdf",
      resumeDetail: {
        summary: memo || selfIntroSummary || careerSummary,
        careerHistory,
        education,
        qualifications: qualifications ? qualifications.split(/[,/·]/).map((q) => q.trim()).filter(Boolean) : [],
        skills,
        selfIntroSummary,
      },
    });
  }

  if (out.length === 0) {
    throw new Error(`PDF에서 경력·공고·지역 정보를 찾지 못했습니다. (${fileName})`);
  }

  return out;
}

/**
 * 사람인 PNG/JPG/WEBP 이력서·알림 이미지 비식별 파싱
 */
export async function parseApplicantFromImageBuffer(
  buffer: Buffer,
  mimeType: string,
  fileName: string
): Promise<RawApplicantRecord> {
  if (!buffer || buffer.length === 0) {
    throw new Error(`빈 이미지 파일입니다. (${fileName})`);
  }
  const normalizedMime = resolveApplicantImageMime(fileName, mimeType);
  if (!normalizedMime) {
    throw new Error(`지원하지 않는 이미지 형식입니다. PNG, JPG, WEBP 파일만 올려 주세요.`);
  }
  if (!getServerGeminiApiKey()) {
    throw new Error("이미지 이력서 분석을 위해 서버 AI 키 설정이 필요합니다.");
  }

  const prompt = `당신은 한의원 채용 서류 정리를 돕는 비서입니다.
첨부된 이미지는 사람인/잡코리아 등 채용 사이트의 입사지원 알림 화면 또는 이력서 이미지입니다.
개인정보 보호를 위해 아래 비식별 항목만 추출하여 순수 JSON 객체 1개로 응답하세요.

[절대 추출 금지 — 출력에 한 글자도 포함하지 마세요]
- 전화번호, 휴대폰 번호
- 이메일 주소
- 주민등록번호
- 생년월일, 출생연도
- 도로명·번지·동/호수 등 상세 집 주소 (시·도 + 시·군·구까지만 허용. 예: "대전 대덕구", "대전 서구")
- 실명 전체 (성+가운데 마스킹 형태로만 기재. 예: "김*수", "천*랑")

[사진 유무 판별 규칙]
- 이미지 안에 지원자의 실제 얼굴/증명사진이 있으면 "hasPhoto": true
- 사진이 없거나 빈 프로필 실루엣만 있으면 "hasPhoto": false

[추출 JSON 형식]
{
  "maskedName": "가운데를 *로 가린 이름 (모르면 '지원자')",
  "hasPhoto": true,
  "jobTitle": "지원 공고명 또는 지원 직무",
  "careerSummary": "총 경력 또는 주요 경력 요약 (예: 17년 5개월, 한의원 데스크 3년)",
  "desiredSalary": "희망연봉/급여 (없으면 빈 문자열)",
  "desiredRegion": "희망 근무 지역 (예: 대전 대덕구, 강원 전체)",
  "applicantArea": "지원자 거주 지역 시·도 + 시·군·구까지만 (상세주소 금지, 없으면 빈 문자열)",
  "qualifications": "보유 자격증/면허/차트 활용 키워드 (없으면 빈 문자열)",
  "education": "최종 학력·전공 요약 (개인정보 제외, 없으면 빈 문자열)",
  "careerHistory": ["이전 근무처·직무·기간·담당업무 요약"],
  "skills": ["보유 스킬·차트 키워드"],
  "selfIntroSummary": "자기소개·핵심 경력에 드러난 이 지원자만의 실제 특징 2~4줄 (개인정보 제외)",
  "memoSnippet": "핵심 특징·경험 1~2줄 요약 (개인정보 제외, 없으면 빈 문자열)"
}`;

  let rawText = "";
  try {
    const res = await model.generateContent({
      contents: [
        {
          role: "user",
          parts: [
            { text: prompt },
            {
              inlineData: {
                data: buffer.toString("base64"),
                mimeType: normalizedMime,
              },
            },
          ],
        },
      ],
      generationConfig: { responseMimeType: "application/json" },
    });
    rawText = res.response.text();
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err || "");
    if (isBillingOrAuthError(err) || msg.includes("429") || msg.includes("quota")) {
      throw new Error("현재 이미지 분석 AI 한도 또는 인증 문제로 읽지 못했습니다. 잠시 후 다시 시도하거나 엑셀/텍스트로 입력해 주세요.");
    }
    throw new Error("이력서 이미지를 읽는 중 문제가 발생했습니다. 글자가 잘 보이는 PNG/JPG 파일로 다시 시도해 주세요.");
  }

  const cleaned = rawText.replace(/```json/gi, "").replace(/```/g, "").trim();
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) {
    throw new Error(`이미지에서 지원자 정보를 읽지 못했습니다. 글자가 선명한지 확인해 주세요. (${fileName})`);
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(match[0]);
  } catch {
    throw new Error(`이미지 분석 결과를 정리하지 못했습니다. 다시 시도해 주세요. (${fileName})`);
  }

  const maskedName = maskApplicantName(parsed.maskedName || "지원자");
  const jobTitle = stripAllApplicantPii(parsed.jobTitle, 80);
  const careerSummary = stripAllApplicantPii(parsed.careerSummary, 100);
  const desiredSalary = stripAllApplicantPii(parsed.desiredSalary, 60);
  const desiredRegion = stripAllApplicantPii(parsed.desiredRegion, 60);
  const applicantArea = stripAllApplicantPii(parsed.applicantArea, 60);
  const photoStatus = parseHasPhotoFlag(parsed.hasPhoto, true);
  const qualifications = stripAllApplicantPii(parsed.qualifications, 140);
  const education = stripAllApplicantPii(parsed.education, 120);
  const selfIntroSummary = stripAllApplicantPii(parsed.selfIntroSummary, 550);
  const careerHistory = Array.isArray(parsed.careerHistory)
    ? parsed.careerHistory
        .map((c) => stripAllApplicantPii(c, 160))
        .filter(Boolean)
        .slice(0, 8)
    : [];
  const skills = Array.isArray(parsed.skills)
    ? parsed.skills
        .map((s) => stripAllApplicantPii(s, 50))
        .filter(Boolean)
        .slice(0, 12)
    : [];
  const memo = stripAllApplicantPii(parsed.memoSnippet, 220);
  const memoSnippet = [qualifications ? `자격:${qualifications}` : "", memo]
    .filter(Boolean)
    .join(" / ");

  if (!jobTitle && !careerSummary && !desiredRegion && !memoSnippet && !selfIntroSummary) {
    throw new Error(`이미지에서 경력·공고·지역 정보를 찾지 못했습니다. (${fileName})`);
  }

  return {
    maskedName,
    jobTitle,
    careerSummary,
    desiredSalary,
    desiredRegion,
    applicantArea,
    photoStatus,
    memoSnippet,
    sourceFileName: fileName,
    sourceFileType: "image",
    resumeDetail: {
      summary: memo || selfIntroSummary || careerSummary,
      careerHistory,
      education,
      qualifications: qualifications ? qualifications.split(/[,/·]/).map((q) => q.trim()).filter(Boolean) : [],
      skills,
      selfIntroSummary,
    },
  };
}

/**
 * 사람인 / 잡코리아 지원자 엑셀(.xlsx, .xls, .csv) 파싱
 */
export function parseApplicantsFromExcelBuffer(
  buffer: Buffer,
  fileName: string
): RawApplicantRecord[] {
  const lower = fileName.toLowerCase();
  let wb: XLSX.WorkBook;
  if (lower.endsWith(".csv") || lower.endsWith(".txt")) {
    const utf8 = new TextDecoder("utf-8").decode(buffer);
    const text =
      utf8.includes("이름") || utf8.includes("지원") || utf8.includes("경력")
        ? utf8
        : new TextDecoder("euc-kr").decode(buffer);
    wb = XLSX.read(text, { type: "string" });
  } else {
    wb = XLSX.read(buffer, { type: "buffer" });
  }

  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1 });
  if (!rows || rows.length < 2) return [];

  let headerRow = -1;
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const joined = (rows[i] || []).map((c) => String(c || "").replace(/\s+/g, "")).join("");
    if (
      (joined.includes("이름") || joined.includes("성명") || joined.includes("지원자")) &&
      (joined.includes("경력") ||
        joined.includes("희망") ||
        joined.includes("공고") ||
        joined.includes("학력") ||
        joined.includes("자격") ||
        joined.includes("직무"))
    ) {
      headerRow = i;
      break;
    }
  }
  if (headerRow === -1) headerRow = 0;

  const headers = (rows[headerRow] || []).map((h) => String(h || "").replace(/\s+/g, "").toLowerCase());
  const findCol = (kws: string[]) => headers.findIndex((h) => kws.some((k) => h.includes(k)));

  const idxName = findCol(["이름", "성명", "지원자"]);
  const idxJob = findCol(["공고", "지원분야", "지원직무", "모집부문", "직무"]);
  const idxCareer = findCol(["경력", "근무기간", "연차"]);
  const idxSalary = findCol(["희망연봉", "희망급여", "연봉", "급여"]);
  const idxRegion = findCol(["희망지역", "희망근무지", "근무희망", "지역"]);
  const idxArea = findCol(["거주지", "주소", "현거주"]);
  const idxPhoto = findCol(["사진"]);
  const idxQual = findCol(["자격증", "면허", "면허증", "보유자격"]);
  const idxMemo = findCol(["자기소개", "한줄", "특이사항", "경력요약", "메모", "학력"]);

  const out: RawApplicantRecord[] = [];
  for (let i = headerRow + 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || r.every((c) => c === null || c === undefined || String(c).trim() === "")) continue;

    const rawName = idxName !== -1 ? r[idxName] : `지원자${out.length + 1}`;
    const jobTitle = idxJob !== -1 ? stripAllApplicantPii(r[idxJob], 80) : "";
    const careerSummary = idxCareer !== -1 ? stripAllApplicantPii(r[idxCareer], 100) : "";
    const desiredSalary = idxSalary !== -1 ? stripAllApplicantPii(r[idxSalary], 60) : "";
    const desiredRegion = idxRegion !== -1 ? stripAllApplicantPii(r[idxRegion], 60) : "";
    const rawArea = idxArea !== -1 ? stripAllApplicantPii(r[idxArea], 60) : "";
    // Keep only province + district (strip street/apt details)
    const applicantArea = rawArea.split(/\s+/).slice(0, 2).join(" ");
    let photoStatus: "present" | "missing" | "unknown" = "unknown";
    if (idxPhoto !== -1) {
      const pVal = String(r[idxPhoto] ?? "").trim().toLowerCase();
      if (!pVal || pVal === "n" || pVal === "x" || pVal.includes("없") || pVal.includes("미")) {
        photoStatus = "missing";
      } else {
        photoStatus = "present";
      }
    }
    const qual = idxQual !== -1 ? stripAllApplicantPii(r[idxQual], 100) : "";
    const memo = idxMemo !== -1 ? stripAllApplicantPii(r[idxMemo], 240) : "";
    const memoSnippet = [qual ? `자격:${qual}` : "", memo].filter(Boolean).join(" / ");

    if (!jobTitle && !careerSummary && !desiredRegion && !memoSnippet) continue;

    out.push({
      maskedName: maskApplicantName(rawName),
      jobTitle,
      careerSummary,
      desiredSalary,
      desiredRegion,
      applicantArea,
      photoStatus,
      memoSnippet,
      sourceFileName: fileName,
      sourceFileType: "excel",
      resumeDetail: {
        summary: memo || careerSummary,
        qualifications: qual ? qual.split(/[,/·]/).map((q) => q.trim()).filter(Boolean) : [],
        selfIntroSummary: memo,
      },
    });
  }

  return out;
}

/**
 * 사람인 알림 메일 복붙 텍스트 / 이력서 텍스트 파싱 (여러 명 연속 복붙 제한 없음)
 */
export function parseApplicantsFromRawText(rawText: string): RawApplicantRecord[] {
  const safe = redactPiiForLlm(String(rawText || "")).trim();
  if (!safe) return [];

  const blocks = safe
    .split(/\n+(?=\s*[가-힣a-zA-Z*○O]{2,10}\s*님이\s*채용공고에\s*입사지원)/g)
    .map((b) => b.trim())
    .filter(Boolean);

  const out: RawApplicantRecord[] = [];

  for (const block of blocks) {
    const nameMatch = block.match(/([가-힣a-zA-Z*○O]{2,10})\s*님이/);
    const jobMatch = block.match(/공고명\s*[:\t ]+([^\n]+)/);
    const careerMatch = block.match(/경력\s*[:\t ]+([^\n]+)/);
    const salaryMatch = block.match(/희망연봉\s*[:\t ]+([^\n]+)/);
    const regionMatch = block.match(/희망지역\s*[:\t ]+([^\n]+)/);
    const areaMatch = block.match(/(?:거주지|주소)\s*[:\t ]+([^\n]+)/);
    const photoStatus: "present" | "missing" | "unknown" = /사진\s*(없음|미첨부|미등록)/.test(block)
      ? "missing"
      : /사진\s*(첨부|있음)/.test(block)
      ? "present"
      : "unknown";

    if (jobMatch || careerMatch || salaryMatch || regionMatch) {
      out.push({
        maskedName: maskApplicantName(nameMatch ? nameMatch[1] : `지원자${out.length + 1}`),
        jobTitle: stripAllApplicantPii(jobMatch?.[1] || "", 80),
        careerSummary: stripAllApplicantPii(careerMatch?.[1] || "", 100),
        desiredSalary: stripAllApplicantPii(salaryMatch?.[1] || "", 60),
        desiredRegion: stripAllApplicantPii(regionMatch?.[1] || "", 60),
        applicantArea: areaMatch ? stripAllApplicantPii(areaMatch[1], 40).split(/\s+/).slice(0, 2).join(" ") : "",
        photoStatus,
        memoSnippet: stripAllApplicantPii(
          block.replace(/공고명[^\n]*|경력[^\n]*|희망연봉[^\n]*|희망지역[^\n]*|지원경로[^\n]*/g, ""),
          220
        ),
        sourceFileType: "text",
      });
    } else {
      const careerFree = block.match(/(\d+\s*년\s*(?:\d+\s*개월)?|신입)/);
      out.push({
        maskedName: maskApplicantName(nameMatch ? nameMatch[1] : `지원자${out.length + 1}`),
        jobTitle: "",
        careerSummary: careerFree ? careerFree[0] : "경력 확인 필요",
        desiredSalary: "",
        desiredRegion: "",
        applicantArea: "",
        photoStatus,
        memoSnippet: stripAllApplicantPii(block, 300),
        sourceFileType: "text",
      });
    }
  }

  return out;
}

const REGION_ALIASES: Array<{ key: string; patterns: string[] }> = [
  { key: "서울", patterns: ["서울"] },
  { key: "부산", patterns: ["부산"] },
  { key: "대구", patterns: ["대구"] },
  { key: "인천", patterns: ["인천"] },
  { key: "광주", patterns: ["광주"] },
  { key: "대전", patterns: ["대전"] },
  { key: "울산", patterns: ["울산"] },
  { key: "세종", patterns: ["세종"] },
  { key: "경기", patterns: ["경기", "수원", "성남", "용인", "고양", "화성", "부천", "안산", "안양", "평택", "남양주"] },
  { key: "강원", patterns: ["강원", "춘천", "원주", "강릉", "속초"] },
  { key: "충북", patterns: ["충북", "충청북", "청주", "충주", "제천", "옥천", "보은", "진천"] },
  { key: "충남", patterns: ["충남", "충청남", "천안", "아산", "공주", "논산", "계룡", "금산", "서산", "당진"] },
  { key: "전북", patterns: ["전북", "전라북", "전주", "익산", "군산"] },
  { key: "전남", patterns: ["전남", "전라남", "여수", "순천", "목포", "나주"] },
  { key: "경북", patterns: ["경북", "경상북", "포항", "구미", "경주", "경산", "안동", "김천"] },
  { key: "경남", patterns: ["경남", "경상남", "창원", "김해", "진주", "양산", "거제"] },
  { key: "제주", patterns: ["제주", "서귀포"] },
];

const ADJACENT_REGIONS: Record<string, string[]> = {
  서울: ["경기", "인천"],
  인천: ["서울", "경기"],
  경기: ["서울", "인천", "강원", "충북", "충남"],
  대전: ["세종", "충남", "충북"],
  세종: ["대전", "충남", "충북"],
  충남: ["대전", "세종", "충북", "경기", "전북"],
  충북: ["대전", "세종", "충남", "경기", "강원", "경북"],
  부산: ["경남", "울산"],
  울산: ["부산", "경남", "경북"],
  대구: ["경북", "경남"],
  경북: ["대구", "울산", "충북", "강원", "경남"],
  경남: ["부산", "울산", "대구", "경북", "전남", "전북"],
  광주: ["전남", "전북"],
  전남: ["광주", "전북", "경남"],
  전북: ["전남", "광주", "충남", "경남"],
  강원: ["경기", "충북", "경북"],
  제주: [],
};

function extractRegionToken(raw: string): string {
  const s = String(raw || "").trim();
  if (!s) return "";
  for (const r of REGION_ALIASES) {
    if (r.patterns.some((p) => s.includes(p))) return r.key;
  }
  return "";
}

function extractDistrictToken(raw: string): string {
  const m = String(raw || "").match(/([가-힣]{1,5}(?:구|군|시))/g);
  if (!m) return "";
  // Ignore metro city names ending in 시 (서울시/대전시 etc.) and pick sub-district
  const sub = m.find((tok) => !/(특별시|광역시|특별자치시|서울시|부산시|대구시|인천시|광주시|대전시|울산시|세종시)$/.test(tok));
  return sub || "";
}

export interface DistanceEvaluation {
  regionMatch: "일치" | "확인필요" | "불일치";
  distanceLabel: string;
  distanceDelta: number;
  cautionText: string | null;
  strengthText: string | null;
}

/**
 * 한의원 위치 vs 지원자 거주/희망 지역 거리 판정 및 감점 계산
 */
export function evaluateClinicDistance(
  clinicRegion: string,
  desiredRegion: string,
  applicantArea?: string
): DistanceEvaluation {
  const clinicMetro = extractRegionToken(clinicRegion);
  const clinicDistrict = extractDistrictToken(clinicRegion);

  // Prefer actual residence area (applicantArea) if extracted; otherwise fall back to desiredRegion
  const candidateLoc = (applicantArea && extractRegionToken(applicantArea))
    ? applicantArea
    : desiredRegion;
  const candMetro = extractRegionToken(candidateLoc);
  const candDistrict = extractDistrictToken(applicantArea || desiredRegion);

  if (!clinicMetro) {
    return {
      regionMatch: "확인필요",
      distanceLabel: "한의원 지역 미입력",
      distanceDelta: 0,
      cautionText: null,
      strengthText: null,
    };
  }

  if (!candMetro) {
    return {
      regionMatch: "확인필요",
      distanceLabel: "지역 미기재 (-5점)",
      distanceDelta: -5,
      cautionText: "거주지·희망 근무지가 명확히 적혀 있지 않아 실제 출퇴근 거리 확인이 필요합니다 (-5점).",
      strengthText: null,
    };
  }

  if (clinicMetro === candMetro) {
    if (clinicDistrict && candDistrict && clinicDistrict === candDistrict) {
      return {
        regionMatch: "일치",
        distanceLabel: `근거리 · 같은 ${clinicDistrict} (+12점)`,
        distanceDelta: 12,
        cautionText: null,
        strengthText: `한의원과 같은 ${clinicDistrict} 권역이라 출퇴근 피로가 적어 장기 근속에 유리합니다.`,
      };
    }
    if (clinicDistrict && candDistrict && clinicDistrict !== candDistrict) {
      return {
        regionMatch: "일치",
        distanceLabel: `같은 ${clinicMetro} 타 구 · ${candDistrict} (-4점)`,
        distanceDelta: -4,
        cautionText: `같은 ${clinicMetro}이지만 한의원(${clinicDistrict})과 다른 구(${candDistrict})라 출퇴근 소요 시간을 확인해야 합니다 (-4점).`,
        strengthText: null,
      };
    }
    return {
      regionMatch: "일치",
      distanceLabel: `같은 ${clinicMetro} 권역 (+6점)`,
      distanceDelta: 6,
      cautionText: null,
      strengthText: `한의원과 같은 ${clinicMetro} 권역으로 출퇴근이 무난합니다.`,
    };
  }

  const adjacent = ADJACENT_REGIONS[clinicMetro] || [];
  if (adjacent.includes(candMetro)) {
    return {
      regionMatch: "불일치",
      distanceLabel: `인접 타 지역 · ${candMetro} (-14점)`,
      distanceDelta: -14,
      cautionText: `한의원(${clinicRegion})과 인접 타 지역(${candidateLoc})이라 출퇴근 거리 부담으로 조기 퇴사 위험을 확인해야 합니다 (-14점).`,
      strengthText: null,
    };
  }

  return {
    regionMatch: "불일치",
    distanceLabel: `원거리 · ${candMetro} (-28점)`,
    distanceDelta: -28,
    cautionText: `한의원(${clinicRegion})과 거리가 매우 먼 타 지역(${candidateLoc})입니다. 실수 지원인지 실제 이주 예정인지 가장 먼저 확인하세요 (-28점).`,
    strengthText: null,
  };
}

function parseCareerYears(careerText: string): number {
  if (!careerText) return 0;
  if (careerText.includes("신입")) return 0;
  const mYear = careerText.match(/(\d+)\s*년/);
  const mMonth = careerText.match(/(\d+)\s*개월/);
  return (mYear ? Number(mYear[1]) : 0) + (mMonth ? Number(mMonth[1]) / 12 : 0);
}

function buildDirectorProfileContext(
  careerDna: CareerFinderDnaLink | null,
  personality: DirectorPersonalityProfile | null
): { label: string; fullText: string; isConfigured: boolean } {
  const parts: string[] = [];
  let label = "일반 한의원 원장";

  if (careerDna?.linked) {
    label = careerDna.archetypeTitle || label;
    parts.push(`[직업 찾기 5단계 정밀 성향]`);
    parts.push(`- 원장님 유형: ${careerDna.archetypeTitle}`);
    if (careerDna.executiveSummary) parts.push(`- 성향 요약: ${careerDna.executiveSummary}`);
    if (careerDna.keyHireRole) parts.push(`- 꼭 필요한 보완 직원: ${careerDna.keyHireRole}`);
    if (careerDna.keyHireWhy) parts.push(`- 이 직원이 필요한 이유: ${careerDna.keyHireWhy}`);
    if (careerDna.delegationScope) parts.push(`- 위임해야 할 업무 범위: ${careerDna.delegationScope}`);
    if (careerDna.energyRechargers?.length) {
      parts.push(`- 원장님이 힘이 나는 일: ${careerDna.energyRechargers.join(", ")}`);
    }
    if (careerDna.energyDrains?.length) {
      parts.push(`- 원장님이 금방 지치는 일(직원이 대신해 줘야 할 영역): ${careerDna.energyDrains.join(", ")}`);
    }
  }

  if (personality?.completed) {
    if (!careerDna?.linked) label = personality.archetype;
    parts.push(`[아지트 원장님 경영 성향]`);
    parts.push(`- 운영 유형: ${personality.archetype} (${personality.archetypeSummary})`);
    parts.push(`- 코칭 방향: ${personality.coachingGuide}`);
    parts.push(
      `- 성향 지수: 성장추진 ${personality.traits.growthDrive} / 재진집중 ${personality.traits.retentionFocus} / 위임선호 ${personality.traits.delegationLevel} / 진료몰입 ${personality.traits.clinicalFocus}`
    );
  }

  if (parts.length === 0) {
    return {
      label: "진료 집중형 원장(기본)",
      isConfigured: false,
      fullText:
        "아직 원장님 성향 진단이 미완료 상태입니다. 진료에 집중하고 반복 데스크·예약·재진 관리 부담을 덜어줄 실무형 직원 기준으로 분석합니다.",
    };
  }

  return { label, fullText: parts.join("\n"), isConfigured: true };
}

function buildFallbackDirectorComment(
  rec: RawApplicantRecord,
  dist: DistanceEvaluation,
  photoStatus: "present" | "missing" | "unknown",
  directorCtx: { label: string; isConfigured: boolean },
  careerDna: CareerFinderDnaLink | null,
  personality: DirectorPersonalityProfile | null
): string {
  const drainHint =
    careerDna?.energyDrains?.[0] ||
    (personality?.answers.painPoint === "dropoff"
      ? "재내원·예정치료 이탈 관리"
      : personality?.answers.painPoint === "staff_execution"
      ? "반복 체크리스트 실행"
      : "접수·상담·반복 운영 업무");
  const roleHint =
    careerDna?.keyHireRole?.split("(")[0].trim() ||
    (personality?.answers.managementStyle === "delegator" ? "자율 실행형 데스크/실장" : "진료실·데스크 전담 직원");

  const candFeature =
    rec.resumeDetail?.careerHistory?.[0] ||
    (rec.resumeDetail?.qualifications?.length ? `${rec.resumeDetail.qualifications.join(", ")} 보유` : "") ||
    rec.careerSummary ||
    rec.jobTitle ||
    "지원 이력";

  const warningNote =
    dist.distanceDelta <= -14
      ? " 다만 한의원과 거리가 멀어 출퇴근 가능 여부를 최우선으로 확인한 뒤 채용을 결정하세요."
      : photoStatus === "missing"
      ? " 다만 이력서에 사진이 빠져 있어 면접 전 기본 성실도와 지원 진정성을 꼭 확인하세요."
      : "";

  return `원장님은 '${directorCtx.label}' 성향으로, '${drainHint}' 영역을 믿고 맡길 '${roleHint}' 역할이 중요합니다. 이 지원자는 '${candFeature}' 이력이 특징이므로, 입사 초반 2주간 체크리스트로 손발을 맞춘 뒤 해당 업무를 전담시키는 방향으로 활용하는 것이 좋습니다.${warningNote}`;
}

/**
 * 원장님 성향(직업찾기 + 경영성향) + 한의원 거리 감점 + 사진 미첨부 감점 기반 개인화 지원자 분석
 */
export async function analyzeApplicantRecords(
  records: RawApplicantRecord[],
  options: {
    clinicRegion: string;
    targetRole: string;
    careerDna: CareerFinderDnaLink | null;
    personality?: DirectorPersonalityProfile | null;
    clinicName: string;
  }
): Promise<ApplicantAnalysisItem[]> {
  const nowIso = new Date().toISOString();
  const personality = options.personality || null;
  const directorCtx = buildDirectorProfileContext(options.careerDna, personality);
  const keyHireText = `${options.targetRole} ${options.careerDna?.keyHireRole || ""} ${options.careerDna?.delegationScope || ""}`;

  const draftPairs = records.map((rec) => {
    const resumeText = [
      rec.jobTitle,
      rec.careerSummary,
      rec.memoSnippet,
      ...(rec.resumeDetail?.careerHistory || []),
      ...(rec.resumeDetail?.qualifications || []),
      ...(rec.resumeDetail?.skills || []),
      rec.resumeDetail?.selfIntroSummary || "",
    ]
      .filter(Boolean)
      .join(" ");
    const combined = resumeText.toLowerCase();

    const dist = evaluateClinicDistance(options.clinicRegion, rec.desiredRegion, rec.applicantArea);
    const photoStatus: "present" | "missing" | "unknown" = rec.photoStatus || "unknown";
    const photoDelta = photoStatus === "missing" ? -10 : 0;

    const years = parseCareerYears(rec.careerSummary);
    let fitScore = 44 + dist.distanceDelta + photoDelta;
    const strengths: string[] = [];
    const cautions: string[] = [];

    if (photoStatus === "missing") {
      cautions.push("이력서에 사진이 첨부되어 있지 않아 기본 성실도·지원 의지 확인이 필요합니다 (-10점).");
    }
    if (dist.cautionText) cautions.push(dist.cautionText);
    if (dist.strengthText) strengths.push(dist.strengthText);

    if (years >= 10) {
      fitScore += 10;
      strengths.push(`${rec.careerSummary}의 장기 실무 경험을 보유하고 있습니다.`);
      cautions.push("경력이 긴 편이라 기존 직장 방식 대신 우리 한의원 루틴에 유연하게 맞출지 확인이 필요합니다.");
    } else if (years >= 3) {
      fitScore += 12;
      strengths.push(`${rec.careerSummary} 경력으로 기본 업무 적응 속도가 빠를 가능성이 높습니다.`);
    } else if (years >= 1) {
      fitScore += 6;
      strengths.push(`${rec.careerSummary}의 현장 경험을 쌓았습니다.`);
    } else {
      cautions.push("실무 경력이 짧거나 미기재 상태라 초기 교육 시간이 필요합니다.");
    }

    if (/(한의원|한방)/.test(combined)) {
      fitScore += 8;
      strengths.push("한의원·한방 진료 흐름에 대한 이해도가 확인됩니다.");
    }
    if (/(간호조무사|자격|면허|물리치료|치위생)/.test(combined)) {
      fitScore += 5;
    }
    if (/(오케이차트|okchart|한의사랑|한차트|청구|심평원|데스크|상담|실장)/.test(combined)) {
      fitScore += 6;
    }
    if (options.careerDna?.linked && /(실장|상담|데스크|매니저|운영|응대)/.test(keyHireText)) {
      if (/(상담|응대|데스크|매니저|운영|실장)/.test(combined)) {
        fitScore += 5;
      }
    }

    fitScore = Math.max(10, Math.min(96, Math.round(fitScore)));
    const grade: "A" | "B" | "C" = fitScore >= 75 ? "A" : fitScore >= 50 ? "B" : "C";

    const fallbackComment = buildFallbackDirectorComment(
      rec,
      dist,
      photoStatus,
      directorCtx,
      options.careerDna,
      personality
    );

    const item: ApplicantAnalysisItem = {
      id: rec.existingId || `app_${crypto.randomUUID().slice(0, 8)}`,
      maskedName: rec.maskedName,
      jobTitle: rec.jobTitle || options.targetRole || "채용 지원",
      careerSummary: rec.careerSummary || "확인 필요",
      desiredSalary: rec.desiredSalary || "면접 후 결정",
      desiredRegion: rec.desiredRegion || "미기재",
      applicantArea: rec.applicantArea || undefined,
      regionMatch: dist.regionMatch,
      distanceLabel: dist.distanceLabel,
      distanceDelta: dist.distanceDelta,
      photoStatus,
      photoDelta,
      directorFitComment: fallbackComment,
      grade,
      fitScore,
      strengths: strengths.slice(0, 3),
      cautions: cautions.slice(0, 3),
      interviewQuestions: [
        dist.distanceDelta <= -14
          ? `한의원(${options.clinicRegion})까지 실제 출퇴근 경로와 소요 시간은 어떻게 예상하시나요?`
          : `이전 직장에서 본인만의 강점이 가장 잘 발휘되었던 구체적 사례를 말씀해 주세요.`,
        `원장님이 진료에 집중할 수 있도록 '${options.careerDna?.delegationScope?.slice(0, 40) || "데스크 안내·예약·재진 관리"}'를 스스로 챙겨 본 경험이 있나요?`,
        `희망 급여와 근무 가능 시간, 입사 가능일을 편하게 말씀해 주세요.`,
      ],
      analyzedAt: nowIso,
      sourceFileName: rec.sourceFileName,
      sourceFileType: rec.sourceFileType || "text",
      attachmentId: rec.attachmentId,
      attachmentMime: rec.attachmentMime,
      resumeDetail: rec.resumeDetail || {
        summary: rec.memoSnippet || rec.careerSummary,
        selfIntroSummary: rec.memoSnippet,
      },
    };

    return { rec, item, dist };
  });

  // Deep candidate-specific AI personalization against director's actual personality (chunks of 3)
  if (getServerGeminiApiKey() && draftPairs.length > 0) {
    for (let start = 0; start < draftPairs.length; start += 3) {
      const chunk = draftPairs.slice(start, start + 3);
      try {
        const candidateBlocks = chunk
          .map(({ rec, item }, idx) => {
            const detail = rec.resumeDetail;
            return [
              `[지원자 #${idx}] ${item.maskedName}`,
              `- 지원공고/직무: ${item.jobTitle}`,
              `- 총 경력: ${item.careerSummary}`,
              `- 거주/희망지역: ${rec.applicantArea || item.desiredRegion} (한의원 거리 판정: ${item.distanceLabel})`,
              `- 이력서 사진: ${item.photoStatus === "missing" ? "사진 없음 (-10점 감점 적용)" : item.photoStatus === "present" ? "사진 첨부됨" : "미확인"}`,
              `- 희망급여: ${item.desiredSalary}`,
              detail?.education ? `- 학력: ${detail.education}` : "",
              detail?.careerHistory?.length ? `- 실제 경력 상세: ${detail.careerHistory.join(" / ")}` : "",
              detail?.qualifications?.length ? `- 보유 자격: ${detail.qualifications.join(", ")}` : "",
              detail?.skills?.length ? `- 스킬: ${detail.skills.join(", ")}` : "",
              detail?.selfIntroSummary ? `- 자기소개·이력 요약: ${detail.selfIntroSummary}` : rec.memoSnippet ? `- 메모: ${rec.memoSnippet}` : "",
            ]
              .filter(Boolean)
              .join("\n");
          })
          .join("\n\n");

        const prompt = `당신은 한의원 원장님의 전담 인사·조직 파트너입니다.
아래 [원장님 성향]과 각 지원자의 [실제 이력서 내용]을 직접 대조해, 지원자마다 **완전히 다른 맞춤형 분석**을 작성하세요.

[원장님 실제 성향]
${directorCtx.fullText}

[우리 한의원 조건]
- 한의원 지역: ${options.clinicRegion || "미입력"}
- 채용 직무: ${options.targetRole || "한의원 치료실/데스크"}

[절대 준수 작성 규칙]
1. 지원자마다 이력서에 적힌 구체적 경력·자격·업무·성향 근거를 직접 인용해 **서로 겹치지 않는 고유한 장점(2~3개)과 단점(2~3개)**을 쓰세요. ("풍부한 실무 경력", "즉시 전력" 같은 뻔한 복붙 문구 절대 금지!)
2. **directorFitComment (필수, 3~4문장)**: 반드시 **"원장님은 ~ 성향이십니다. 그래서 이 지원자는 ~ 역할로 이렇게 활용하시는 것이 좋습니다."** 흐름으로, 원장님 성향과 이 지원자의 실제 특징을 구체적으로 연결해 배치·위임·관리법을 자세히 조언하세요.
3. 사진 없음(-10점)이나 한의원과 주소가 먼 감점 사유가 있으면 반드시 단점(cautions) 맨 앞에 분명히 적으세요.
4. aiFitAdjustment는 원장님 성향과의 보완 궁합에 따라 -10 ~ +12 사이 정수로 주세요.
5. 쉬운 일상 한국어로 쓰고, 전화번호·이메일·실명·상세주소는 절대 넣지 마세요.

${candidateBlocks}

순수 JSON 배열로만 응답하세요:
[
  {
    "idx": 0,
    "directorFitComment": "원장님은 ... 성향이십니다. 그래서 이 지원자는 ... 로 활용하시는 것이 좋습니다.",
    "strengths": ["이 지원자만의 구체적 장점 1", "구체적 장점 2"],
    "cautions": ["이 지원자만의 구체적 단점 1", "구체적 단점 2"],
    "interviewQuestions": ["맞춤 질문 1", "맞춤 질문 2", "맞춤 질문 3"],
    "aiFitAdjustment": 4
  }
]`;

        const res = await model.generateContent({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json" },
        });
        const raw = res.response.text();
        const match = raw.replace(/```json/gi, "").replace(/```/g, "").trim().match(/\[[\s\S]*\]/);
        if (match) {
          const arr = JSON.parse(match[0]);
          if (Array.isArray(arr)) {
            for (const entry of arr) {
              const pair = chunk[Number(entry?.idx)];
              if (!pair) continue;
              const target = pair.item;

              if (typeof entry?.directorFitComment === "string" && entry.directorFitComment.trim().length >= 20) {
                target.directorFitComment = stripAllApplicantPii(entry.directorFitComment, 480);
              }
              if (Array.isArray(entry?.strengths) && entry.strengths.length > 0) {
                target.strengths = entry.strengths
                  .slice(0, 3)
                  .map((s: unknown) => stripAllApplicantPii(s, 150))
                  .filter(Boolean);
              }
              if (Array.isArray(entry?.cautions) && entry.cautions.length > 0) {
                const aiCautions = entry.cautions
                  .slice(0, 3)
                  .map((c: unknown) => stripAllApplicantPii(c, 150))
                  .filter(Boolean);
                // Guarantee photo-missing & far-distance penalties are never omitted
                if (target.photoStatus === "missing" && !aiCautions.some((c: string) => c.includes("사진"))) {
                  aiCautions.unshift("이력서 사진 미첨부 (-10점 감점).");
                }
                if (
                  (target.distanceDelta || 0) <= -14 &&
                  !aiCautions.some((c: string) => c.includes("거리") || c.includes("지역") || c.includes("출퇴근"))
                ) {
                  aiCautions.unshift(pair.dist.cautionText || "한의원과 거리가 멀어 출퇴근 확인 필요.");
                }
                target.cautions = aiCautions.slice(0, 3);
              }
              if (Array.isArray(entry?.interviewQuestions) && entry.interviewQuestions.length >= 2) {
                target.interviewQuestions = entry.interviewQuestions
                  .slice(0, 3)
                  .map((q: unknown) => stripAllApplicantPii(q, 140))
                  .filter(Boolean);
              }
              const adj = Number(entry?.aiFitAdjustment);
              if (Number.isFinite(adj)) {
                const clampedAdj = Math.max(-10, Math.min(12, Math.round(adj)));
                target.fitScore = Math.max(10, Math.min(98, target.fitScore + clampedAdj));
                target.grade = target.fitScore >= 75 ? "A" : target.fitScore >= 50 ? "B" : "C";
              }
            }
          }
        }
      } catch (err) {
        if (isBillingOrAuthError(err)) break;
        const msg = err instanceof Error ? err.message : String(err || "");
        if (msg.includes("429") || msg.includes("quota")) break;
        console.warn("[applicantAnalyzer] AI personalization fallback:", err);
      }
    }
  }

  return draftPairs.map((p) => p.item).sort((a, b) => b.fitScore - a.fitScore);
}

/**
 * 이미 등록된 지원자 목록을 최신 원장님 성향·한의원 지역·사진 기준으로 1클릭 전체 재분석 (암호화 첨부파일 보존)
 */
export async function reanalyzeExistingApplicants(
  existing: ApplicantAnalysisItem[],
  options: {
    clinicRegion: string;
    targetRole: string;
    careerDna: CareerFinderDnaLink | null;
    personality?: DirectorPersonalityProfile | null;
    clinicName: string;
  }
): Promise<ApplicantAnalysisItem[]> {
  if (!existing || existing.length === 0) return [];
  const rawRecords: RawApplicantRecord[] = existing.map((a) => ({
    existingId: a.id,
    maskedName: a.maskedName,
    jobTitle: a.jobTitle,
    careerSummary: a.careerSummary,
    desiredSalary: a.desiredSalary,
    desiredRegion: a.desiredRegion,
    applicantArea: a.applicantArea,
    photoStatus: a.photoStatus || "unknown",
    memoSnippet: a.resumeDetail?.selfIntroSummary || a.resumeDetail?.summary || "",
    sourceFileName: a.sourceFileName,
    sourceFileType: a.sourceFileType,
    attachmentId: a.attachmentId,
    attachmentMime: a.attachmentMime,
    resumeDetail: a.resumeDetail,
  }));

  return analyzeApplicantRecords(rawRecords, options);
}
