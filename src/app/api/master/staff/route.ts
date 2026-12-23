import { NextResponse } from "next/server";
import { requireMaster, supabaseAdmin } from "@/lib/serverSecurity";

function generateCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

export async function GET() {
  try {
    const auth = await requireMaster();
    if (!auth.ok) return auth.response;

    // Never expose staff password hashes/plaintexts to client
    const { data: staffData, error: staffError } = await supabaseAdmin
      .from("staff_accounts")
      .select("id, parent_email, phone, name, clinic_name, created_at, is_blocked, allowed_ips")
      .order("created_at", { ascending: false });

    if (staffError && staffError.code !== "42P01") throw staffError;

    const { data: inviteData, error: inviteError } = await supabaseAdmin
      .from("invite_codes")
      .select("code, parent_email, expires_at, created_at")
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false });

    if (inviteError && inviteError.code !== "42P01") throw inviteError;

    const { data: progressData, error: progressError } = await supabaseAdmin
      .from("video_progress")
      .select("*");

    if (progressError && progressError.code !== "PGRST205") throw progressError;

    return NextResponse.json({
      staff: staffData || [],
      invites: inviteData || [],
      progress: progressData || [],
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  // Master generates invite code on behalf of a clinic
  try {
    const auth = await requireMaster();
    if (!auth.ok) return auth.response;

    const body = await req.json();
    const { targetEmail, hours } = body;
    if (!targetEmail) return NextResponse.json({ error: "Target email required" }, { status: 400 });

    const safeHours = Math.min(Math.max(parseInt(hours, 10) || 24, 1), 168);
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + safeHours);

    const code = generateCode();

    const { data, error } = await supabaseAdmin
      .from("invite_codes")
      .insert([
        {
          code,
          parent_email: String(targetEmail).toLowerCase().trim(),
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
  // Master deletes a staff account
  try {
    const auth = await requireMaster();
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 });

    const { error } = await supabaseAdmin.from("staff_accounts").delete().eq("id", id);

    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
