import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import { supabaseAdmin } from "@/lib/serverSecurity";

const ANON_ALLOWED_ACTIONS = new Set(["page_view", "login_attempt"]);

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions).catch(() => null);

    let body: any;
    const contentType = req.headers.get("content-type") || "";

    if (contentType.includes("application/json")) {
      body = await req.json();
    } else {
      const text = await req.text();
      try {
        body = JSON.parse(text);
      } catch {
        body = {};
      }
    }

    const { action_type, path, metadata } = body || {};

    if (!action_type || !path) {
      return NextResponse.json(
        { error: "action_type and path are required" },
        { status: 400 }
      );
    }

    const cleanAction = String(action_type).trim().slice(0, 60);
    const cleanPath = String(path).trim().slice(0, 200);

    // Prevent unauthenticated spoofing / DB pollution
    if (!session?.user?.email && !ANON_ALLOWED_ACTIONS.has(cleanAction)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const verifiedEmail = session?.user?.email
      ? session.user.email.toLowerCase().trim()
      : "anonymous";
    const verifiedRole = session?.user
      ? String((session.user as any).role || "director").slice(0, 30)
      : "guest";

    const safeMetadata =
      metadata && typeof metadata === "object" && !Array.isArray(metadata)
        ? JSON.parse(JSON.stringify(metadata).slice(0, 1500))
        : {};

    const { error } = await supabaseAdmin.from("user_activities").insert([
      {
        user_email: verifiedEmail,
        user_role: verifiedRole,
        action_type: cleanAction,
        path: cleanPath,
        metadata: safeMetadata,
        created_at: new Date().toISOString(),
      },
    ]);

    if (error) {
      console.error("Failed to log activity to Supabase:", error);
      return NextResponse.json({ error: "Failed to log activity" }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Analytics API Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
