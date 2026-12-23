import { NextRequest, NextResponse } from "next/server";
import { requireClinicAuth, supabaseAdmin } from "@/lib/serverSecurity";

export async function POST(req: NextRequest) {
  try {
    const auth = await requireClinicAuth({ allowStaff: true });
    if (!auth.ok) return auth.response;

    const body = await req.json();
    const { patient_id, chart_no, action } = body;

    if (!patient_id || !action) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const userEmail = auth.clinicEmail;
    const staffPhone = auth.isStaff ? auth.staffPhone || "STAFF" : "DIRECTOR";

    // 1. Fetch patient strictly scoped to the authenticated clinic (Blocks Cross-Tenant IDOR)
    const { data: patient, error } = await supabaseAdmin
      .from("patients")
      .select("id, chart_no, name, phone")
      .eq("id", patient_id)
      .eq("user_email", userEmail)
      .single();

    if (error || !patient) {
      // Audit attempted unauthorized / invalid patient access without returning any data
      try {
        await supabaseAdmin.from("patient_access_logs").insert([
          {
            clinic_email: userEmail,
            staff_phone: staffPhone,
            patient_chart_no: String(chart_no || patient_id),
            action: `${action}_DENIED_NOT_IN_CLINIC`,
            ip_address: req.headers.get("x-forwarded-for") || "unknown",
            created_at: new Date().toISOString(),
          },
        ]);
      } catch {}
      return NextResponse.json({ error: "해당 한의원에서 환자를 찾을 수 없습니다." }, { status: 404 });
    }

    // 2. Log authorized access for auditing
    try {
      await supabaseAdmin.from("patient_access_logs").insert([
        {
          clinic_email: userEmail,
          staff_phone: staffPhone,
          patient_chart_no: patient.chart_no || chart_no || patient_id,
          action: String(action).slice(0, 60),
          ip_address: req.headers.get("x-forwarded-for") || "unknown",
          created_at: new Date().toISOString(),
        },
      ]);
    } catch {}

    return NextResponse.json({ name: patient.name, phone: patient.phone });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
