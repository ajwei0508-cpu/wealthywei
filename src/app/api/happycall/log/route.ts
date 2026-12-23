import { NextResponse } from "next/server";
import { requireClinicAuth, supabaseAdmin } from "@/lib/serverSecurity";

export async function POST(request: Request) {
  try {
    const auth = await requireClinicAuth({ allowStaff: true });
    if (!auth.ok) return auth.response;

    const user_email = auth.clinicEmail;
    const created_by = auth.realName || auth.session.user?.name || auth.loggedInEmail;

    const body = await request.json();
    const { patient_id, call_type, status, memo } = body;

    if (!patient_id || !call_type || !status) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    // Verify patient belongs to the authenticated clinic (Blocks Cross-Tenant write)
    const { data: patient, error: patientErr } = await supabaseAdmin
      .from("patients")
      .select("id")
      .eq("id", patient_id)
      .eq("user_email", user_email)
      .single();

    if (patientErr || !patient) {
      return NextResponse.json({ error: "해당 한의원의 환자가 아닙니다." }, { status: 404 });
    }

    const { error } = await supabaseAdmin.from("call_logs").insert({
      patient_id,
      user_email,
      call_type,
      status,
      memo: memo || "",
      created_by,
    });

    if (error) {
      console.error("Error inserting call log:", error);
      return NextResponse.json({ error: "Failed to save call log" }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Log API Error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
