import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  emailToSafeFolder,
  privateJsonResponse,
  requireClinicAuth,
} from "@/lib/serverSecurity";
import { writeDirectorEncryptedBinary } from "@/lib/privateJsonStore";
import {
  loadCareerFinderDna,
  readAiPartnerStore,
  writeAiPartnerStore,
} from "@/lib/aiPartnerEngine";
import {
  analyzeApplicantRecords,
  isSupportedApplicantImage,
  isSupportedApplicantPdf,
  parseApplicantFromImageBuffer,
  parseApplicantFromPdfBuffer,
  parseApplicantsFromExcelBuffer,
  parseApplicantsFromRawText,
} from "@/lib/applicantAnalyzer";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const auth = await requireClinicAuth({ allowStaff: false });
  if (!auth.ok) return auth.response;

  try {
    const clinicEmail = auth.clinicEmail;
    const clinicName = auth.clinicName || "한의원";
    const contentType = req.headers.get("content-type") || "";

    let clinicRegion = "";
    let targetRole = "";
    let records = [] as ReturnType<typeof parseApplicantsFromRawText>;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      clinicRegion = String(formData.get("clinicRegion") || "").trim();
      targetRole = String(formData.get("targetRole") || "").trim();

      const rawFiles = formData.getAll("files");
      const fallbackSingle = rawFiles.length === 0 ? formData.get("file") : null;
      const candidateList = fallbackSingle ? [fallbackSingle] : rawFiles;
      const files = candidateList.filter(
        (entry): entry is File =>
          typeof entry !== "string" &&
          entry !== null &&
          typeof (entry as File).arrayBuffer === "function"
      );

      if (files.length === 0) {
        return NextResponse.json(
          { ok: false, error: "엑셀, CSV, PDF, 또는 이력서 이미지(PNG·JPG·WEBP) 파일을 선택해 주세요." },
          { status: 400 }
        );
      }

      const safeFolder = emailToSafeFolder(clinicEmail);

      for (const f of files) {
        const buffer = Buffer.from(await f.arrayBuffer());
        const fileName = f.name || "applicant";
        const lowerName = fileName.toLowerCase();
        if (isSupportedApplicantImage(fileName, f.type || "")) {
          const parsedImg = await parseApplicantFromImageBuffer(buffer, f.type || "", fileName);
          const attachmentId = `res_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
          const attachmentMime =
            f.type && f.type.startsWith("image/")
              ? f.type
              : lowerName.endsWith(".webp")
              ? "image/webp"
              : lowerName.endsWith(".jpg") || lowerName.endsWith(".jpeg")
              ? "image/jpeg"
              : "image/png";
          await writeDirectorEncryptedBinary(
            clinicEmail,
            `ai-partner/clinics/${safeFolder}/resumes/${attachmentId}.enc`,
            buffer
          );
          records.push({
            ...parsedImg,
            sourceFileName: fileName,
            sourceFileType: "image",
            attachmentId,
            attachmentMime,
          });
        } else if (isSupportedApplicantPdf(fileName, f.type || "")) {
          const parsedPdf = await parseApplicantFromPdfBuffer(buffer, fileName);
          const attachmentId = `res_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
          await writeDirectorEncryptedBinary(
            clinicEmail,
            `ai-partner/clinics/${safeFolder}/resumes/${attachmentId}.enc`,
            buffer
          );
          records.push(
            ...parsedPdf.map((rec) => ({
              ...rec,
              sourceFileName: fileName,
              sourceFileType: "pdf" as const,
              attachmentId,
              attachmentMime: "application/pdf",
            }))
          );
        } else {
          records.push(...parseApplicantsFromExcelBuffer(buffer, fileName));
        }
      }
    } else {
      const body = await req.json();
      clinicRegion = String(body?.clinicRegion || "").trim();
      targetRole = String(body?.targetRole || "").trim();
      const rawText = String(body?.rawText || "").trim();
      if (!rawText) {
        return NextResponse.json({ ok: false, error: "분석할 지원자 내용이나 메일 본문을 붙여 넣어 주세요." }, { status: 400 });
      }
      records = parseApplicantsFromRawText(rawText);
    }

    if (records.length === 0) {
      return NextResponse.json(
        { ok: false, error: "지원자 정보를 찾지 못했습니다. 사람인 엑셀 파일 또는 알림 메일 내용을 확인해 주세요." },
        { status: 400 }
      );
    }

    const [store, careerDna] = await Promise.all([
      readAiPartnerStore(clinicEmail),
      loadCareerFinderDna(clinicEmail),
    ]);
    if (careerDna) store.careerDna = careerDna;

    const analyzed = await analyzeApplicantRecords(records, {
      clinicRegion,
      targetRole,
      careerDna: store.careerDna,
      personality: store.personality,
      clinicName,
    });

    store.applicants = [...analyzed, ...(store.applicants || [])].sort(
      (a, b) => b.fitScore - a.fitScore
    );
    await writeAiPartnerStore(store);

    return privateJsonResponse({
      ok: true,
      count: analyzed.length,
      applicants: store.applicants,
      store,
    });
  } catch (err: any) {
    console.error("POST /api/ai-partner/applicants error:", err);
    const msg = String(err?.message || "지원자 분석 중 오류가 발생했습니다.");
    const status = msg.includes("AI 한도")
      ? 429
      : msg.includes("서버 AI 키")
      ? 503
      : msg.includes("빈 이미지") ||
        msg.includes("빈 PDF") ||
        msg.includes("지원하지 않는 이미지") ||
        msg.includes("읽지 못했습니다") ||
        msg.includes("찾지 못했습니다")
      ? 400
      : 500;
    return privateJsonResponse({ ok: false, error: msg }, status);
  }
}
