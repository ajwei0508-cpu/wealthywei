import { NextRequest, NextResponse } from "next/server";
import { buildDirectorManualV2 } from "@/lib/career-finder/engine/directorManualEngine";
import {
  renderPrivateDirectorManualHtml,
  renderStaffCollabCardHtml,
} from "@/lib/career-finder/export/directorManualHtml";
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

  const report = body?.report;
  const variant = body?.variant === "staff_card" ? "staff_card" : "private";
  if (!report || typeof report !== "object") {
    return NextResponse.json(
      { error: { code: "INVALID_REPORT", message: "내보낼 분석 결과가 필요해요." } },
      { status: 400, headers: privateJsonHeaders() }
    );
  }

  try {
    const manual =
      report.directorManual && report.directorManual.version === "2.0"
        ? report.directorManual
        : buildDirectorManualV2({
            profile: body?.profile || {},
            profilingSummary: report?.profilingSummary || {},
            chairVerdict: report?.chairVerdict || {},
            editionNumber: Number(report?.directorManual?.editionNumber) || 1,
          });

    const editionNum = Number(manual.editionNumber) || 1;
    const html =
      variant === "staff_card"
        ? renderStaffCollabCardHtml({
            staffCard: manual.staffCollabCard,
            clinicName: auth.clinicName,
            editionNumber: editionNum,
          })
        : renderPrivateDirectorManualHtml({
            report,
            manual,
            directorName: auth.directorName,
            clinicName: auth.clinicName,
          });

    const koFileName =
      variant === "staff_card"
        ? `우리원장님_협업카드_${editionNum}판_공개판.html`
        : `원장님_나설명서_${editionNum}판_비밀판.html`;

    return new NextResponse(html, {
      status: 200,
      headers: privateJsonHeaders({
        "Content-Type": "text/html; charset=utf-8",
        "Content-Disposition": `attachment; filename="director-manual-${editionNum}.html"; filename*=UTF-8''${encodeURIComponent(koFileName)}`,
      }),
    });
  } catch (err: any) {
    console.error("[CareerFinder] export manual error:", err);
    return NextResponse.json(
      { error: { code: "EXPORT_ERROR", message: "설명서 파일 생성 중 오류가 생겼어요." } },
      { status: 500, headers: privateJsonHeaders() }
    );
  }
}
