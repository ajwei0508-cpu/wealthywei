import { NextRequest, NextResponse } from "next/server";
import {
  verifyCareerFinderAccess,
  readDirectorPrivateStore,
  saveDirectorDraft,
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
      { persistent: true, ownerEmail: auth.ownerEmail, draft: store.draft },
      { status: 200, headers: privateJsonHeaders() }
    );
  } catch (err: any) {
    console.error("[CareerFinder] draft GET error:", err);
    return NextResponse.json(
      { error: { code: "STORAGE_ERROR", message: "임시 저장 내용을 불러오지 못했어요." } },
      { status: 500, headers: privateJsonHeaders() }
    );
  }
}

export async function PUT(req: NextRequest) {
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

  try {
    const draft = await saveDirectorDraft(auth.ownerEmail, body?.draft === null ? null : body);
    return NextResponse.json(
      { persistent: true, ownerEmail: auth.ownerEmail, draft },
      { status: 200, headers: privateJsonHeaders() }
    );
  } catch (err: any) {
    console.error("[CareerFinder] draft PUT error:", err);
    return NextResponse.json(
      { error: { code: "STORAGE_ERROR", message: "임시 저장 중 오류가 생겼어요." } },
      { status: 500, headers: privateJsonHeaders() }
    );
  }
}
