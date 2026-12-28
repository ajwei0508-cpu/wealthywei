import { NextRequest, NextResponse } from "next/server";
import {
  PRIVATE_NO_STORE_HEADERS,
  emailToSafeFolder,
  requireClinicAuth,
} from "@/lib/serverSecurity";
import { readAiPartnerStore } from "@/lib/aiPartnerEngine";
import { readDirectorEncryptedBinary } from "@/lib/privateJsonStore";

export const dynamic = "force-dynamic";

const SAFE_ATTACHMENT_ID_RE = /^[a-zA-Z0-9_-]{8,48}$/;

/**
 * 원장님 전용 암호화 이력서(PDF/PNG/JPG) 열람 프록시
 * - 원장님 본인 로그인 필수 (직원·타 원장님·외부 접근 완전 차단)
 * - 원장님 고유 AES-256-GCM 키로 복호화 후 private, no-store 헤더로 스트리밍
 */
export async function GET(req: NextRequest) {
  const auth = await requireClinicAuth({ allowStaff: false });
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const id = String(searchParams.get("id") || "").trim();
    if (!SAFE_ATTACHMENT_ID_RE.test(id)) {
      return NextResponse.json(
        { ok: false, error: "유효하지 않은 이력서 식별자입니다." },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const clinicEmail = auth.clinicEmail;
    const store = await readAiPartnerStore(clinicEmail);
    const matched = (store.applicants || []).find((a) => a.attachmentId === id);
    if (!matched) {
      return NextResponse.json(
        { ok: false, error: "본인 계정에 등록된 이력서만 열람할 수 있습니다." },
        { status: 404, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const safeFolder = emailToSafeFolder(clinicEmail);
    const storagePath = `ai-partner/clinics/${safeFolder}/resumes/${id}.enc`;
    const plainBuffer = await readDirectorEncryptedBinary(clinicEmail, storagePath);
    if (!plainBuffer) {
      return NextResponse.json(
        { ok: false, error: "암호화된 이력서 파일을 찾거나 복호화하지 못했습니다." },
        { status: 404, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const mime = matched.attachmentMime || "application/pdf";
    const safeName = encodeURIComponent(matched.sourceFileName || `resume_${id}`);

    return new NextResponse(new Uint8Array(plainBuffer), {
      status: 200,
      headers: {
        "Content-Type": mime,
        "Content-Disposition": `inline; filename*=UTF-8''${safeName}`,
        "X-Content-Type-Options": "nosniff",
        ...PRIVATE_NO_STORE_HEADERS,
      },
    });
  } catch (err: any) {
    console.error("GET /api/ai-partner/applicants/file error:", err);
    return NextResponse.json(
      { ok: false, error: "이력서를 여는 중 오류가 발생했습니다." },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
