import { NextRequest, NextResponse } from "next/server";
import {
  verifyCareerFinderAccess,
  updateDirectorEntryBrain,
  deleteDirectorHistoryEntry,
  privateJsonHeaders,
} from "@/lib/career-finder/serverAuthStore";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await verifyCareerFinderAccess();
  if (!auth.ok) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: auth.error } },
      { status: auth.status, headers: privateJsonHeaders() }
    );
  }

  const { id } = await context.params;
  const entryId = decodeURIComponent(id || "").trim();
  if (!entryId) {
    return NextResponse.json(
      { error: { code: "BAD_REQUEST", message: "기록 ID가 필요해요." } },
      { status: 400, headers: privateJsonHeaders() }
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
    const updated = await updateDirectorEntryBrain(auth.ownerEmail, entryId, {
      brainMessages: body?.brainMessages,
      brainMemory: body?.brainMemory,
    });
    if (!updated) {
      return NextResponse.json(
        { error: { code: "NOT_FOUND", message: "내 보관함에서 해당 기록을 찾지 못했어요." } },
        { status: 404, headers: privateJsonHeaders() }
      );
    }
    return NextResponse.json(
      { persistent: true, item: updated },
      { status: 200, headers: privateJsonHeaders() }
    );
  } catch (err: any) {
    console.error("[CareerFinder] history/[id] PATCH error:", err);
    return NextResponse.json(
      { error: { code: "STORAGE_ERROR", message: "AI 대화 기록을 저장하지 못했어요." } },
      { status: 500, headers: privateJsonHeaders() }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await verifyCareerFinderAccess();
  if (!auth.ok) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: auth.error } },
      { status: auth.status, headers: privateJsonHeaders() }
    );
  }

  const { id } = await context.params;
  const entryId = decodeURIComponent(id || "").trim();
  if (!entryId) {
    return NextResponse.json(
      { error: { code: "BAD_REQUEST", message: "기록 ID가 필요해요." } },
      { status: 400, headers: privateJsonHeaders() }
    );
  }

  try {
    const items = await deleteDirectorHistoryEntry(auth.ownerEmail, entryId);
    return NextResponse.json(
      { persistent: true, items },
      { status: 200, headers: privateJsonHeaders() }
    );
  } catch (err: any) {
    console.error("[CareerFinder] history/[id] DELETE error:", err);
    return NextResponse.json(
      { error: { code: "STORAGE_ERROR", message: "기록을 삭제하지 못했어요." } },
      { status: 500, headers: privateJsonHeaders() }
    );
  }
}
