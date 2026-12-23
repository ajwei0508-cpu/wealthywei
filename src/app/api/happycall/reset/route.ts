import { NextResponse } from "next/server";
import { requireClinicAuth, supabaseAdmin } from "@/lib/serverSecurity";

export async function POST() {
  try {
    // Only director/master may wipe all clinic HappyCall records
    const auth = await requireClinicAuth({ allowStaff: false });
    if (!auth.ok) return auth.response;

    const user_email = auth.clinicEmail;

    const { error: cError } = await supabaseAdmin
      .from("call_logs")
      .delete()
      .eq("user_email", user_email);
    if (cError) throw cError;

    const { error: vError } = await supabaseAdmin
      .from("visit_history")
      .delete()
      .eq("user_email", user_email);
    if (vError) throw vError;

    await supabaseAdmin
      .from("patient_assignments")
      .delete()
      .eq("clinic_email", user_email);

    const { error: pError } = await supabaseAdmin
      .from("patients")
      .delete()
      .eq("user_email", user_email);
    if (pError) throw pError;

    return NextResponse.json({ message: "성공적으로 모든 데이터가 초기화되었습니다." });
  } catch (error) {
    console.error("HappyCall Data Reset Error:", error);
    return NextResponse.json({ error: "데이터 초기화 중 서버 오류가 발생했습니다." }, { status: 500 });
  }
}
