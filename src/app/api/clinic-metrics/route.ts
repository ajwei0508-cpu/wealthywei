import { NextRequest, NextResponse } from "next/server";
import { requireClinicAuth, supabaseAdmin } from "@/lib/serverSecurity";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireClinicAuth({ allowStaff: false });
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const viewAs = (searchParams.get("viewAs") || "").toLowerCase().trim();

    if (viewAs && viewAs !== auth.clinicEmail && !auth.isMaster) {
      return NextResponse.json(
        { error: "본인 한의원 외 타 계정의 매출 지표는 열람할 수 없습니다." },
        { status: 403 }
      );
    }

    const targetEmail = auth.isMaster && viewAs ? viewAs : auth.clinicEmail;

    const { data, error } = await supabaseAdmin
      .from("clinic_metrics")
      .select("month, metrics")
      .or(`user_id.eq.${targetEmail},user_email.eq.${targetEmail}`)
      .order("month", { ascending: true });

    if (error) throw error;

    return NextResponse.json({
      success: true,
      targetEmail,
      data: data || [],
    });
  } catch (err: any) {
    console.error("GET /api/clinic-metrics error:", err);
    return NextResponse.json({ error: err?.message || "매출 데이터 조회 오류" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireClinicAuth({ allowStaff: false });
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const month = String(body.month || "").trim();
    const metrics = body.metrics;
    const requestedViewAs = String(body.viewAs || "").toLowerCase().trim();

    if (!/^\d{4}-\d{2}$/.test(month)) {
      return NextResponse.json({ error: "올바른 기준월(YYYY-MM) 형식이 아닙니다." }, { status: 400 });
    }
    if (!metrics || typeof metrics !== "object") {
      return NextResponse.json({ error: "유효한 지표 데이터가 필요합니다." }, { status: 400 });
    }

    if (requestedViewAs && requestedViewAs !== auth.clinicEmail && !auth.isMaster) {
      return NextResponse.json(
        { error: "타 한의원의 매출 데이터는 수정할 수 없습니다." },
        { status: 403 }
      );
    }

    const isImpersonating = auth.isMaster && Boolean(requestedViewAs && requestedViewAs !== auth.clinicEmail);
    const targetEmail = isImpersonating ? requestedViewAs : auth.clinicEmail;
    const targetName = isImpersonating
      ? "마스터 (관리자 대행)"
      : auth.realName || auth.session.user?.name || "";

    const { error } = await supabaseAdmin.from("clinic_metrics").upsert(
      {
        user_id: targetEmail,
        user_email: targetEmail,
        user_name: targetName,
        month,
        metrics,
      },
      { onConflict: "user_id,month" }
    );

    if (error) throw error;

    return NextResponse.json({ success: true, targetEmail, month });
  } catch (err: any) {
    console.error("POST /api/clinic-metrics error:", err);
    return NextResponse.json({ error: err?.message || "매출 데이터 저장 오류" }, { status: 500 });
  }
}
