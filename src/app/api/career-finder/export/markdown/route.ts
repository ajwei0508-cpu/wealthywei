import { NextRequest, NextResponse } from "next/server";
import { formatReportAsMarkdown } from "@/lib/career-finder/export/reportFormatter.js";
import {
  verifyCareerFinderAccess,
  privateJsonHeaders,
} from "@/lib/career-finder/serverAuthStore";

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

  try {
    const markdown = formatReportAsMarkdown(body?.report);
    return new NextResponse(markdown, {
      status: 200,
      headers: privateJsonHeaders({
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": 'attachment; filename="barun-career-report.md"',
      }),
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        error: {
          code: err?.code || "INVALID_REPORT",
          message: err?.message || "문서로 저장할 수 없는 리포트 형식이에요.",
        },
      },
      { status: err?.status || 400, headers: privateJsonHeaders() }
    );
  }
}
