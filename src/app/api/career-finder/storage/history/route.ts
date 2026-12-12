import { NextRequest, NextResponse } from "next/server";
import {
  verifyCareerFinderAccess,
  readDirectorPrivateStore,
  upsertDirectorHistory,
  clearDirectorHistory,
  privateJsonHeaders,
} from "@/lib/career-finder/serverAuthStore";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await verifyCareerFinderAccess();
  if (!auth.ok) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: auth.error } },
      { status: auth.status, headers: privateJsonHeaders() }
    );
  }

  try {
    const store = await readDirectorPrivateStore(auth.ownerEmail);
    return NextResponse.json(
      {
        persistent: true,
        ownerEmail: auth.ownerEmail,
        directorName: auth.directorName,
        clinicName: auth.clinicName,
        items: store.history,
      },
      { status: 200, headers: privateJsonHeaders() }
    );
  } catch (err: any) {
    console.error("[CareerFinder] history GET error:", err);
    return NextResponse.json(
      { error: { code: "STORAGE_ERROR", message: "개인 저장 기록을 불러오지 못했어요." } },
      { status: 500, headers: privateJsonHeaders() }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await verifyCareerFinderAccess();
  if (!auth.ok) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: auth.error } },
      { status: auth.status, headers: privateJsonHeaders() }
    );
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: { code: "INVALID_JSON", message: "요청 형식이 올바르지 않아요." } },
      { status: 400, headers: privateJsonHeaders() }
    );
  }

  const incoming = Array.isArray(body?.items)
    ? body.items
    : body?.entry
      ? [body.entry]
      : body?.report
        ? [body]
        : null;

  if (!incoming || incoming.length === 0) {
    return NextResponse.json(
      { error: { code: "INVALID_STORAGE_PAYLOAD", message: "저장할 리포트 데이터가 필요해요." } },
      { status: 400, headers: privateJsonHeaders() }
    );
  }

  try {
    const items = await upsertDirectorHistory(auth.ownerEmail, incoming);
    return NextResponse.json(
      { persistent: true, ownerEmail: auth.ownerEmail, items },
      { status: 200, headers: privateJsonHeaders() }
    );
  } catch (err: any) {
    console.error("[CareerFinder] history POST error:", err);
    return NextResponse.json(
      { error: { code: "STORAGE_ERROR", message: "개인 저장소에 보관하는 중 오류가 생겼어요." } },
      { status: 500, headers: privateJsonHeaders() }
    );
  }
}

export async function DELETE() {
  const auth = await verifyCareerFinderAccess();
  if (!auth.ok) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: auth.error } },
      { status: auth.status, headers: privateJsonHeaders() }
    );
  }

  try {
    const items = await clearDirectorHistory(auth.ownerEmail);
    return NextResponse.json(
      { persistent: true, ownerEmail: auth.ownerEmail, items },
      { status: 200, headers: privateJsonHeaders() }
    );
  } catch (err: any) {
    console.error("[CareerFinder] history DELETE error:", err);
    return NextResponse.json(
      { error: { code: "STORAGE_ERROR", message: "기록을 비우는 중 오류가 생겼어요." } },
      { status: 500, headers: privateJsonHeaders() }
    );
  }
}
