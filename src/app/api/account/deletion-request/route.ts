import { NextRequest, NextResponse } from "next/server";
import { emailToSafeFolder, requireClinicAuth } from "@/lib/serverSecurity";
import {
  readDirectorEncryptedJson,
  writeDirectorEncryptedJson,
} from "@/lib/privateJsonStore";

export const dynamic = "force-dynamic";

interface DeletionRequestRecord {
  requestId: string;
  requestedAt: string;
  requesterRole: string;
  requesterEmail: string;
  clinicEmail: string;
  reason: string;
  status: "received";
}

export async function POST(req: NextRequest) {
  const auth = await requireClinicAuth({ allowStaff: true });
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.error },
      { status: auth.status, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  let body: any = null;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "요청 형식이 올바르지 않습니다." },
      { status: 400, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  if (!body?.confirmed) {
    return NextResponse.json(
      { error: "영구 삭제 동의 확인에 체크해 주세요." },
      { status: 400, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  try {
    const safeFolder = emailToSafeFolder(auth.clinicEmail);
    const storagePath = `account-deletion/${safeFolder}/requests.json`;
    const existing = await readDirectorEncryptedJson<DeletionRequestRecord[]>(
      auth.clinicEmail,
      storagePath,
      []
    );

    const requestId = `DEL-${Date.now().toString(36).toUpperCase()}`;
    const nextRecord: DeletionRequestRecord = {
      requestId,
      requestedAt: new Date().toISOString(),
      requesterRole: auth.role,
      requesterEmail: auth.loggedInEmail,
      clinicEmail: auth.clinicEmail,
      reason: String(body?.reason || "").trim().slice(0, 500),
      status: "received",
    };

    await writeDirectorEncryptedJson(
      auth.clinicEmail,
      storagePath,
      [nextRecord, ...existing].slice(0, 20)
    );

    return NextResponse.json(
      { ok: true, requestId, requestedAt: nextRecord.requestedAt },
      { status: 200, headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (err: any) {
    console.error("[account/deletion-request] error:", err);
    return NextResponse.json(
      { error: "삭제 요청을 기록하는 중 오류가 발생했습니다." },
      { status: 500, headers: { "Cache-Control": "private, no-store" } }
    );
  }
}
