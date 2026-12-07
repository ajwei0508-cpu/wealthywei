import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import {
  issueBarunDeskToken,
  readClinicHappyCallStore,
  revokeBarunDeskToken,
  toPublicBarunDeskStatus,
  writeClinicHappyCallStore,
} from "@/lib/happycallStore";

function resolveClinicSession(session: any) {
  const role = session?.user?.role || "director";
  const clinicEmail = (
    role === "staff" ? session?.user?.parent_email : session?.user?.email
  )
    ?.toLowerCase()
    .trim();
  return { role, clinicEmail };
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { role, clinicEmail } = resolveClinicSession(session);
    if (!clinicEmail) {
      return NextResponse.json({ error: "소속 한의원 계정을 찾을 수 없습니다." }, { status: 400 });
    }

    const store = await readClinicHappyCallStore(clinicEmail);
    return NextResponse.json({
      status: toPublicBarunDeskStatus(store, role !== "staff"),
      canManageToken: role !== "staff",
    });
  } catch (err: any) {
    console.error("GET /api/happycall/sync error:", err);
    return NextResponse.json({ error: err?.message || "동기화 상태 조회 오류" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { role, clinicEmail } = resolveClinicSession(session);
    if (!clinicEmail) {
      return NextResponse.json({ error: "소속 한의원 계정을 찾을 수 없습니다." }, { status: 400 });
    }
    if (role === "staff") {
      return NextResponse.json(
        { error: "Barun Desk 연동 토큰 관리는 원장님 계정에서만 가능합니다." },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => ({}));
    if (body.action === "clear_reservations") {
      const store = await readClinicHappyCallStore(clinicEmail);
      store.reservations = { updatedAt: new Date().toISOString(), entries: [] };
      await writeClinicHappyCallStore(store);
      return NextResponse.json({
        success: true,
        status: toPublicBarunDeskStatus(store, true),
      });
    }

    const { rawToken, status } = await issueBarunDeskToken(clinicEmail);
    return NextResponse.json({
      success: true,
      rawToken,
      status,
    });
  } catch (err: any) {
    console.error("POST /api/happycall/sync error:", err);
    return NextResponse.json({ error: err?.message || "토큰 발급 오류" }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { role, clinicEmail } = resolveClinicSession(session);
    if (!clinicEmail) {
      return NextResponse.json({ error: "소속 한의원 계정을 찾을 수 없습니다." }, { status: 400 });
    }
    if (role === "staff") {
      return NextResponse.json({ error: "원장님 계정에서만 토큰을 폐기할 수 있습니다." }, { status: 403 });
    }

    await revokeBarunDeskToken(clinicEmail);
    const store = await readClinicHappyCallStore(clinicEmail);
    return NextResponse.json({
      success: true,
      status: toPublicBarunDeskStatus(store, true),
    });
  } catch (err: any) {
    console.error("DELETE /api/happycall/sync error:", err);
    return NextResponse.json({ error: err?.message || "토큰 폐기 오류" }, { status: 500 });
  }
}
