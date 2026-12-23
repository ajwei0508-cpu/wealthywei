import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import {
  encryptSecret,
  readClinicHappyCallStore,
  resolveEffectiveSmsCredentials,
  supabaseAdmin,
  writeClinicHappyCallStore,
} from "@/lib/happycallStore";
import { getSolapiBalance, normalizeKoreanPhone } from "@/lib/solapiClient";
import { RevisitRecoveryReport } from "@/types/happycall";

function resolveClinicSession(session: any) {
  const role = session?.user?.role || "director";
  const clinicEmail = (
    role === "staff" ? session?.user?.parent_email : session?.user?.email
  )
    ?.toLowerCase()
    .trim();
  return { role, clinicEmail };
}

async function computeRecoveryReport(
  clinicEmail: string,
  smsLogs: any[],
  avgVisitFee: number
): Promise<RevisitRecoveryReport> {
  const liveLogs = smsLogs.filter((l) => l.status === "SENT" && l.mode === "live");
  const dryRunLogs = smsLogs.filter((l) => l.status === "DRY_RUN");
  const totalSmsCostKrw = liveLogs.reduce((acc, l) => acc + Number(l.cost_krw || 0), 0);

  // Track ALL live sent logs per patient so repeat sends are measured accurately
  const sentPatientLogsMap = new Map<string, Array<{ sent_at: string; chart_no: string; patient_name: string }>>();
  for (const log of liveLogs) {
    if (!log.patient_id) continue;
    const list = sentPatientLogsMap.get(log.patient_id) || [];
    list.push({
      sent_at: log.sent_at,
      chart_no: log.chart_no || "",
      patient_name: log.patient_name || "",
    });
    sentPatientLogsMap.set(log.patient_id, list);
  }

  const returnedPatients: RevisitRecoveryReport["returnedPatients"] = [];

  if (sentPatientLogsMap.size > 0) {
    const patientIds = Array.from(sentPatientLogsMap.keys());
    const { data: visits } = await supabaseAdmin
      .from("visit_history")
      .select("patient_id, visit_date")
      .eq("user_email", clinicEmail)
      .in("patient_id", patientIds);

    const visitsByPatient = new Map<string, string[]>();
    for (const v of visits || []) {
      const list = visitsByPatient.get(v.patient_id) || [];
      list.push(v.visit_date);
      visitsByPatient.set(v.patient_id, list);
    }

    for (const [pId, logsList] of sentPatientLogsMap.entries()) {
      const sortedLogs = [...logsList].sort(
        (a, b) => new Date(b.sent_at).getTime() - new Date(a.sent_at).getTime()
      );
      const visitDates = (visitsByPatient.get(pId) || []).sort();

      let matchedInfo: { sent_at: string; chart_no: string; patient_name: string; visitDate: string; diffDays: number } | null = null;
      for (const info of sortedLogs) {
        const sentDateStr = new Date(new Date(info.sent_at).getTime() + 9 * 60 * 60 * 1000)
          .toISOString()
          .split("T")[0];
        const sentMs = new Date(`${sentDateStr}T00:00:00Z`).getTime();

        const matchedVisit = visitDates.find((vd) => {
          const vMs = new Date(`${vd}T00:00:00Z`).getTime();
          const diffDays = Math.round((vMs - sentMs) / 86400000);
          return diffDays >= 1 && diffDays <= 14;
        });

        if (matchedVisit) {
          const vMs = new Date(`${matchedVisit}T00:00:00Z`).getTime();
          const diffDays = Math.round((vMs - sentMs) / 86400000);
          matchedInfo = { ...info, visitDate: matchedVisit, diffDays };
          break;
        }
      }

      if (matchedInfo) {
        returnedPatients.push({
          patient_id: pId,
          chart_no: matchedInfo.chart_no,
          patient_name: matchedInfo.patient_name,
          sent_at: matchedInfo.sent_at,
          returned_visit_date: matchedInfo.visitDate,
          days_to_return: matchedInfo.diffDays,
        });
      }
    }
  }

  const uniquePatientsSent = sentPatientLogsMap.size;
  const returnedPatientsCount = returnedPatients.length;
  const recoveryRatePercent =
    uniquePatientsSent > 0
      ? Math.round((returnedPatientsCount / uniquePatientsSent) * 1000) / 10
      : 0;

  return {
    totalSentLive: liveLogs.length,
    totalSentDryRun: dryRunLogs.length,
    uniquePatientsSent,
    returnedPatientsCount,
    recoveryRatePercent,
    estimatedProtectedRevenue: returnedPatientsCount * avgVisitFee,
    avgVisitFee,
    totalSmsCostKrw,
    returnedPatients: returnedPatients.slice(0, 50),
  };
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
    const creds = resolveEffectiveSmsCredentials(clinicEmail, store);

    let balance = null;
    if (creds.configured && creds.provider === "solapi") {
      balance = await getSolapiBalance(creds.apiKey, creds.apiSecret);
    }

    const report = await computeRecoveryReport(
      clinicEmail,
      store.smsLogs || [],
      creds.publicConfig.avgVisitFee || 35000
    );

    return NextResponse.json({
      config: creds.publicConfig,
      balance,
      report,
      recentLogs: (store.smsLogs || []).slice(0, 60),
      canEditConfig: role !== "staff",
    });
  } catch (err: any) {
    console.error("GET /api/happycall/sms/config error:", err);
    return NextResponse.json({ error: err?.message || "설정 조회 오류" }, { status: 500 });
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
        { error: "문자 연동 API 설정은 원장님 계정에서만 변경할 수 있습니다." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const store = await readClinicHappyCallStore(clinicEmail);

    if (body.clearClinicKeys === true) {
      store.sms.apiKey = "";
      store.sms.apiSecretEnc = "";
    } else {
      if (typeof body.apiKey === "string" && body.apiKey.trim()) {
        store.sms.apiKey = body.apiKey.trim();
      }
      if (typeof body.apiSecret === "string" && body.apiSecret.trim()) {
        store.sms.apiSecretEnc = encryptSecret(body.apiSecret.trim());
      }
    }

    if (body.provider === "solapi" || body.provider === "popbill") {
      store.sms.provider = body.provider;
    }
    if (typeof body.sender === "string") {
      store.sms.sender = normalizeKoreanPhone(body.sender);
    }
    if (typeof body.pfId === "string") {
      store.sms.pfId = body.pfId.trim();
    }
    if (typeof body.dryRunDefault === "boolean") {
      store.sms.dryRunDefault = body.dryRunDefault;
    }
    if (typeof body.nightGuardEnabled === "boolean") {
      store.sms.nightGuardEnabled = body.nightGuardEnabled;
    }
    if (typeof body.reservationUrl === "string") {
      store.sms.reservationUrl = body.reservationUrl.trim();
    }
    if (body.avgVisitFee !== undefined) {
      const fee = Number(body.avgVisitFee);
      if (Number.isFinite(fee) && fee >= 5000 && fee <= 500000) {
        store.sms.avgVisitFee = Math.round(fee);
      }
    }

    store.sms.updatedAt = new Date().toISOString();
    await writeClinicHappyCallStore(store);

    const creds = resolveEffectiveSmsCredentials(clinicEmail, store);
    let balance = null;
    if (creds.configured && creds.provider === "solapi") {
      balance = await getSolapiBalance(creds.apiKey, creds.apiSecret);
    }

    return NextResponse.json({
      success: true,
      config: creds.publicConfig,
      balance,
    });
  } catch (err: any) {
    console.error("POST /api/happycall/sms/config error:", err);
    return NextResponse.json({ error: err?.message || "설정 저장 오류" }, { status: 500 });
  }
}
