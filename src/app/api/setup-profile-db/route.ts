import { NextResponse } from "next/server";
import { requireMaster } from "@/lib/serverSecurity";

export async function GET() {
  const auth = await requireMaster();
  if (!auth.ok) return auth.response;

  return NextResponse.json({
    message:
      "Deprecated debug route. Use supabase/migrations/20261223_phase0_security_hardening.sql in Supabase SQL Editor.",
  });
}
