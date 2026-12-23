import { NextResponse } from "next/server";
import { requireClinicAuth, supabaseAdmin } from "@/lib/serverSecurity";

function generateCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // removed confusing I,1,O,0
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

export async function GET() {
  try {
    const auth = await requireClinicAuth({ allowStaff: false, requireApproved: true });
    if (!auth.ok) return auth.response;

    const parentEmail = auth.clinicEmail;

    const { data, error } = await supabaseAdmin
      .from("invite_codes")
      .select("code, parent_email, expires_at, created_at")
      .eq("parent_email", parentEmail)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false });

    if (error) {
      if (error.code === "42P01") return NextResponse.json({ data: [] });
      throw error;
    }

    return NextResponse.json({ data });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const auth = await requireClinicAuth({ allowStaff: false, requireApproved: true });
    if (!auth.ok) return auth.response;

    const parentEmail = auth.clinicEmail;
    const body = await req.json().catch(() => ({}));
    const rawHours = parseInt(body.hours, 10);
    const hours = Number.isFinite(rawHours) ? Math.min(Math.max(rawHours, 1), 168) : 24;

    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + hours);

    const code = generateCode();

    const { data, error } = await supabaseAdmin
      .from("invite_codes")
      .insert([
        {
          code,
          parent_email: parentEmail,
          expires_at: expiresAt.toISOString(),
        },
      ])
      .select("code, parent_email, expires_at, created_at")
      .single();

    if (error) throw error;

    return NextResponse.json({ data });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const auth = await requireClinicAuth({ allowStaff: false, requireApproved: true });
    if (!auth.ok) return auth.response;

    const parentEmail = auth.clinicEmail;
    const { searchParams } = new URL(req.url);
    const code = searchParams.get("code");

    if (!code) return NextResponse.json({ error: "Code required" }, { status: 400 });

    const { error } = await supabaseAdmin
      .from("invite_codes")
      .delete()
      .eq("code", code)
      .eq("parent_email", parentEmail);

    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
