import { NextResponse } from "next/server";
import { hashPassword } from "@/lib/passwordUtils";
import { MASTER_EMAIL, requireClinicAuth, supabaseAdmin } from "@/lib/serverSecurity";

export async function GET() {
  try {
    const auth = await requireClinicAuth({ allowStaff: false });
    if (!auth.ok) return auth.response;

    const parentEmail = auth.clinicEmail;

    // Fetch staff accounts linked to this director (never return password)
    const { data, error } = await supabaseAdmin
      .from("staff_accounts")
      .select("id, phone, name, clinic_name, created_at, is_blocked")
      .eq("parent_email", parentEmail)
      .order("created_at", { ascending: false });

    if (error) {
      if (error.code === "42P01") return NextResponse.json({ data: [], progress: [] });
      throw error;
    }

    let progressData: any[] = [];
    if (data && data.length > 0) {
      const staffEmails = data.map((s: any) => `staff_${s.phone}@bareun.app`);
      const { data: pData, error: pError } = await supabaseAdmin
        .from("video_progress")
        .select("*")
        .in("staff_phone", staffEmails);

      if (!pError) {
        progressData = pData || [];
      }
    }

    return NextResponse.json({ data, progress: progressData });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { phone, password, name, clinic_name, invite_code } = body;

    if (!phone || !password || !name || !clinic_name || !invite_code) {
      return NextResponse.json({ error: "모든 항목을 입력해주세요." }, { status: 400 });
    }

    const cleanPassword = String(password);
    if (cleanPassword.length < 4) {
      return NextResponse.json({ error: "비밀번호는 4자 이상이어야 합니다." }, { status: 400 });
    }

    // Check invite code
    const { data: inviteData, error: inviteError } = await supabaseAdmin
      .from("invite_codes")
      .select("code, parent_email, expires_at")
      .eq("code", String(invite_code).trim().toUpperCase())
      .gt("expires_at", new Date().toISOString())
      .single();

    if (inviteError || !inviteData) {
      return NextResponse.json({ error: "유효하지 않거나 만료된 초대 코드입니다." }, { status: 400 });
    }

    // Prevent self-invite bypass by unapproved directors
    const inviterEmail = String(inviteData.parent_email || "").toLowerCase().trim();
    if (inviterEmail !== MASTER_EMAIL) {
      const { data: perm } = await supabaseAdmin
        .from("user_permissions")
        .select("approval_status")
        .eq("user_email", inviterEmail)
        .single();

      if (!perm || perm.approval_status !== "approved") {
        return NextResponse.json(
          { error: "승인되지 않은 한의원의 초대 코드는 사용할 수 없습니다." },
          { status: 403 }
        );
      }
    }

    const cleanPhone = String(phone).replace(/-/g, "").trim();
    const { data, error } = await supabaseAdmin
      .from("staff_accounts")
      .insert([
        {
          parent_email: inviterEmail,
          phone: cleanPhone,
          password: hashPassword(cleanPassword),
          name: String(name).trim(),
          clinic_name: String(clinic_name).trim(),
        },
      ])
      .select("id, parent_email, phone, name, clinic_name, created_at")
      .single();

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json({ error: "이미 가입된 휴대폰 번호입니다." }, { status: 400 });
      }
      throw error;
    }

    return NextResponse.json({ data });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const auth = await requireClinicAuth({ allowStaff: false });
    if (!auth.ok) return auth.response;

    const parentEmail = auth.clinicEmail;
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 });

    const { error } = await supabaseAdmin
      .from("staff_accounts")
      .delete()
      .eq("id", id)
      .eq("parent_email", parentEmail);

    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
