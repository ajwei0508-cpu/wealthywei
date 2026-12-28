import { NextResponse } from "next/server";
import { timingSafeEqualString } from "@/lib/passwordUtils";
import {
  executeMorningAlertForClinic,
  readMorningAlertRegistry,
} from "@/lib/aiPartnerEngine";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  // Fail-Closed Cron Auth Check (identical pattern to cron/backup-logs)
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    console.error("[cron/ai-partner-morning] CRON_SECRET is not configured. Denying request.");
    return new NextResponse("Cron secret not configured", { status: 503 });
  }
  const authHeader = req.headers.get("authorization") || "";
  const expected = `Bearer ${cronSecret}`;
  if (!timingSafeEqualString(authHeader, expected)) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  try {
    const entries = await readMorningAlertRegistry();
    const enabledEntries = entries.filter((e) => e.enabled && e.clinicEmail);

    let sent = 0;
    let skipped = 0;
    let failed = 0;
    const details: Array<{ clinicEmail: string; status: string; reason?: string }> = [];

    for (const entry of enabledEntries) {
      try {
        const res = await executeMorningAlertForClinic({
          clinicEmail: entry.clinicEmail,
          clinicName: entry.clinicName || "한의원",
          directorName: entry.directorName || "원장",
          mode: "live",
          isCron: true,
        });
        if (res.skipped) {
          skipped += 1;
          details.push({ clinicEmail: entry.clinicEmail, status: "SKIPPED", reason: res.skipReason });
        } else if (res.ok) {
          sent += 1;
          details.push({ clinicEmail: entry.clinicEmail, status: res.status });
        } else {
          failed += 1;
          details.push({ clinicEmail: entry.clinicEmail, status: "FAILED", reason: res.error });
        }
      } catch (err: any) {
        failed += 1;
        details.push({
          clinicEmail: entry.clinicEmail,
          status: "FAILED",
          reason: err?.message || "unexpected error",
        });
      }
    }

    return NextResponse.json({
      ok: true,
      processed: enabledEntries.length,
      sent,
      skipped,
      failed,
      details,
    });
  } catch (err: any) {
    console.error("[cron/ai-partner-morning] Error:", err);
    return NextResponse.json({ ok: false, error: err?.message || "cron error" }, { status: 500 });
  }
}
