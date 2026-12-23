import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import {
  readClinicHappyCallStore,
  resolveEffectiveSmsCredentials,
  supabaseAdmin,
  writeClinicHappyCallStore,
} from "@/lib/happycallStore";
import {
  calcSmsByteLength,
  getSolapiBalance,
  isNightTimeKST,
  isValidKoreanPhone,
  maskKoreanPhone,
  normalizeKoreanPhone,
  sendSolapiMessages,
} from "@/lib/solapiClient";
import { SmsSendLog } from "@/types/happycall";

interface SendItemInput {
  patient_id: string;
  stage?: string;
  text: string;
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const role = (session.user as any).role || "director";
    const clinicEmail = (
      role === "staff" ? (session.user as any).parent_email : session.user.email
    )
      ?.toLowerCase()
      .trim();
    const sentBy = (session.user as any).realName || session.user.name || "담당자";
    const staffPhone = role === "staff" ? (session.user as any).phone || "staff" : "director";

    if (!clinicEmail) {
      return NextResponse.json({ error: "소속 한의원 계정을 찾을 수 없습니다." }, { status: 400 });
    }

    const body = await req.json();
    const mode: "live" | "dry-run" = body.mode === "live" ? "live" : "dry-run";
    const overrideNightGuard = Boolean(body.overrideNightGuard);
    const testSelf = body.testSelf as { phone?: string; text?: string } | undefined;
    const items = Array.isArray(body.items) ? (body.items as SendItemInput[]) : [];

    const store = await readClinicHappyCallStore(clinicEmail);
    const creds = resolveEffectiveSmsCredentials(clinicEmail, store);

    // Night time guard (21:00 ~ 08:00 KST) for patient broadcasts
    if (!testSelf && creds.publicConfig.nightGuardEnabled && isNightTimeKST() && !overrideNightGuard) {
      return NextResponse.json(
        {
          error:
            "현재 야간 시간대(21:00~08:00 KST)입니다. 정보통신망법 준수를 위해 야간 발송이 차단되었습니다. 불가피한 경우 야간 발송 예외 확인을 체크해 주세요.",
          code: "NIGHT_GUARD_BLOCKED",
        },
        { status: 400 }
      );
    }

    // 1. Self Test Send (1 message to clinic/director's own test phone)
    if (testSelf) {
      const cleanTo = normalizeKoreanPhone(testSelf.phone || "");
      const text = String(testSelf.text || "").trim();
      if (!isValidKoreanPhone(cleanTo)) {
        return NextResponse.json({ error: "올바른 수신 휴대폰 번호를 입력해 주세요." }, { status: 400 });
      }
      if (!text) {
        return NextResponse.json({ error: "발송할 문자 내용을 입력해 주세요." }, { status: 400 });
      }

      const byteInfo = calcSmsByteLength(text);
      if (byteInfo.exceedsMax) {
        return NextResponse.json({ error: "문자 최대 길이(2,000바이트)를 초과했습니다." }, { status: 400 });
      }

      if (mode === "live") {
        if (!creds.configured || !creds.sender) {
          return NextResponse.json(
            { error: "솔라피 API 키 및 발신번호 설정을 먼저 완료해 주세요." },
            { status: 400 }
          );
        }
        const clinicLabel = String((session.user as any)?.clinicName || "").trim() || "한의원";
        const sendRes = await sendSolapiMessages({
          apiKey: creds.apiKey,
          apiSecret: creds.apiSecret,
          from: creds.sender,
          items: [{ to: cleanTo, text, subject: `[${clinicLabel}] 테스트 문자` }],
        });

        const logEntry: SmsSendLog = {
          id: crypto.randomUUID(),
          patient_name: "테스트 발송(본인)",
          phone_masked: maskKoreanPhone(cleanTo),
          stage: "테스트",
          msg_type: byteInfo.msgType,
          bytes: byteInfo.bytes,
          text_preview: text.slice(0, 80),
          provider: creds.provider,
          mode: "live",
          status: sendRes.ok ? "SENT" : "FAILED",
          error_msg: sendRes.error,
          cost_krw: sendRes.ok ? byteInfo.estimatedCostKrw : 0,
          group_id: sendRes.groupId,
          sent_at: new Date().toISOString(),
          sent_by: sentBy,
        };
        store.smsLogs = [logEntry, ...(store.smsLogs || [])];
        await writeClinicHappyCallStore(store);

        if (!sendRes.ok) {
          return NextResponse.json({ error: sendRes.error || "테스트 발송 실패" }, { status: 400 });
        }

        const balance = await getSolapiBalance(creds.apiKey, creds.apiSecret);
        return NextResponse.json({
          success: true,
          mode: "live",
          sentCount: 1,
          blockedCount: 0,
          failedCount: 0,
          totalCostKrw: byteInfo.estimatedCostKrw,
          balance,
          logs: [logEntry],
        });
      }

      // Dry-Run Self Test
      const dryLog: SmsSendLog = {
        id: crypto.randomUUID(),
        patient_name: "테스트 발송(무과금)",
        phone_masked: maskKoreanPhone(cleanTo),
        stage: "테스트",
        msg_type: byteInfo.msgType,
        bytes: byteInfo.bytes,
        text_preview: text.slice(0, 80),
        provider: creds.provider,
        mode: "dry-run",
        status: "DRY_RUN",
        cost_krw: 0,
        sent_at: new Date().toISOString(),
        sent_by: sentBy,
      };
      store.smsLogs = [dryLog, ...(store.smsLogs || [])];
      await writeClinicHappyCallStore(store);

      return NextResponse.json({
        success: true,
        mode: "dry-run",
        sentCount: 1,
        blockedCount: 0,
        failedCount: 0,
        totalCostKrw: 0,
        logs: [dryLog],
      });
    }

    // 2. Patient Single / Batch Send
    if (items.length === 0) {
      return NextResponse.json({ error: "발송할 환자를 선택해 주세요." }, { status: 400 });
    }
    if (items.length > 100) {
      return NextResponse.json(
        { error: "안전한 발송을 위해 1회 최대 100명까지 일괄 발송할 수 있습니다." },
        { status: 400 }
      );
    }

    if (mode === "live" && (!creds.configured || !creds.sender)) {
      return NextResponse.json(
        { error: "실제 발송을 위해 먼저 문자 설정에서 솔라피 API 키와 발신번호를 등록해 주세요." },
        { status: 400 }
      );
    }

    const patientIds = Array.from(new Set(items.map((i) => i.patient_id).filter(Boolean)));
    const { data: dbPatients, error: pErr } = await supabaseAdmin
      .from("patients")
      .select("id, chart_no, name, phone")
      .eq("user_email", clinicEmail)
      .in("id", patientIds);

    if (pErr) throw pErr;
    const patientMap = new Map<string, any>();
    (dbPatients || []).forEach((p) => patientMap.set(p.id, p));

    // Fetch latest call log per patient to enforce '거부' block
    const { data: latestLogs } = await supabaseAdmin
      .from("call_logs")
      .select("patient_id, status, call_date")
      .eq("user_email", clinicEmail)
      .in("patient_id", patientIds)
      .order("call_date", { ascending: false });

    const refusedSet = new Set<string>();
    const seenLatest = new Set<string>();
    for (const l of latestLogs || []) {
      if (seenLatest.has(l.patient_id)) continue;
      seenLatest.add(l.patient_id);
      if (l.status === "거부") {
        refusedSet.add(l.patient_id);
      }
    }

    const validDispatchList: Array<{
      patient: any;
      stage: string;
      text: string;
      cleanPhone: string;
      byteInfo: ReturnType<typeof calcSmsByteLength>;
    }> = [];
    const generatedLogs: SmsSendLog[] = [];
    const nowIso = new Date().toISOString();

    for (const item of items) {
      const p = patientMap.get(item.patient_id);
      if (!p) continue;

      const text = String(item.text || "").trim();
      const byteInfo = calcSmsByteLength(text);
      const cleanPhone = normalizeKoreanPhone(p.phone || "");

      if (refusedSet.has(p.id)) {
        generatedLogs.push({
          id: crypto.randomUUID(),
          patient_id: p.id,
          chart_no: p.chart_no,
          patient_name: p.name,
          phone_masked: maskKoreanPhone(cleanPhone),
          stage: item.stage || "해피콜",
          msg_type: byteInfo.msgType,
          bytes: byteInfo.bytes,
          text_preview: text.slice(0, 80),
          provider: creds.provider,
          mode,
          status: "BLOCKED",
          error_msg: "수신 거부('거부' 상태) 환자 자동 차단",
          cost_krw: 0,
          sent_at: nowIso,
          sent_by: sentBy,
        });
        continue;
      }

      if (!isValidKoreanPhone(cleanPhone)) {
        generatedLogs.push({
          id: crypto.randomUUID(),
          patient_id: p.id,
          chart_no: p.chart_no,
          patient_name: p.name,
          phone_masked: maskKoreanPhone(cleanPhone),
          stage: item.stage || "해피콜",
          msg_type: byteInfo.msgType,
          bytes: byteInfo.bytes,
          text_preview: text.slice(0, 80),
          provider: creds.provider,
          mode,
          status: "BLOCKED",
          error_msg: "유효한 휴대폰 번호 없음",
          cost_krw: 0,
          sent_at: nowIso,
          sent_by: sentBy,
        });
        continue;
      }

      if (!text || byteInfo.exceedsMax) {
        generatedLogs.push({
          id: crypto.randomUUID(),
          patient_id: p.id,
          chart_no: p.chart_no,
          patient_name: p.name,
          phone_masked: maskKoreanPhone(cleanPhone),
          stage: item.stage || "해피콜",
          msg_type: byteInfo.msgType,
          bytes: byteInfo.bytes,
          text_preview: text.slice(0, 80),
          provider: creds.provider,
          mode,
          status: "BLOCKED",
          error_msg: !text ? "메시지 내용 없음" : "최대 2,000바이트 초과",
          cost_krw: 0,
          sent_at: nowIso,
          sent_by: sentBy,
        });
        continue;
      }

      validDispatchList.push({
        patient: p,
        stage: item.stage || "해피콜",
        text,
        cleanPhone,
        byteInfo,
      });
    }

    let sentCount = 0;
    let failedCount = 0;
    let totalCostKrw = 0;
    let updatedBalance = null;

    if (validDispatchList.length > 0) {
      if (mode === "dry-run") {
        for (const d of validDispatchList) {
          sentCount++;
          generatedLogs.push({
            id: crypto.randomUUID(),
            patient_id: d.patient.id,
            chart_no: d.patient.chart_no,
            patient_name: d.patient.name,
            phone_masked: maskKoreanPhone(d.cleanPhone),
            stage: d.stage,
            msg_type: d.byteInfo.msgType,
            bytes: d.byteInfo.bytes,
            text_preview: d.text.slice(0, 80),
            provider: creds.provider,
            mode: "dry-run",
            status: "DRY_RUN",
            cost_krw: 0,
            sent_at: nowIso,
            sent_by: sentBy,
          });
        }
      } else {
        // LIVE SOLAPI DISPATCH
        const sendRes = await sendSolapiMessages({
          apiKey: creds.apiKey,
          apiSecret: creds.apiSecret,
          from: creds.sender,
          items: validDispatchList.map((d) => ({
            to: d.cleanPhone,
            text: d.text,
            subject: `${d.patient.name}님 안부 안내`,
          })),
        });

        const callLogsToInsert: any[] = [];
        const accessLogsToInsert: any[] = [];

        for (const d of validDispatchList) {
          const itemFailReason = !sendRes.ok
            ? sendRes.error || "솔라피 발송 실패"
            : sendRes.failedPhones[d.cleanPhone];

          if (itemFailReason) {
            failedCount++;
            generatedLogs.push({
              id: crypto.randomUUID(),
              patient_id: d.patient.id,
              chart_no: d.patient.chart_no,
              patient_name: d.patient.name,
              phone_masked: maskKoreanPhone(d.cleanPhone),
              stage: d.stage,
              msg_type: d.byteInfo.msgType,
              bytes: d.byteInfo.bytes,
              text_preview: d.text.slice(0, 80),
              provider: creds.provider,
              mode: "live",
              status: "FAILED",
              error_msg: itemFailReason,
              cost_krw: 0,
              group_id: sendRes.groupId,
              sent_at: nowIso,
              sent_by: sentBy,
            });
          } else {
            sentCount++;
            totalCostKrw += d.byteInfo.estimatedCostKrw;
            generatedLogs.push({
              id: crypto.randomUUID(),
              patient_id: d.patient.id,
              chart_no: d.patient.chart_no,
              patient_name: d.patient.name,
              phone_masked: maskKoreanPhone(d.cleanPhone),
              stage: d.stage,
              msg_type: d.byteInfo.msgType,
              bytes: d.byteInfo.bytes,
              text_preview: d.text.slice(0, 80),
              provider: creds.provider,
              mode: "live",
              status: "SENT",
              cost_krw: d.byteInfo.estimatedCostKrw,
              group_id: sendRes.groupId,
              sent_at: nowIso,
              sent_by: sentBy,
            });

            callLogsToInsert.push({
              patient_id: d.patient.id,
              user_email: clinicEmail,
              call_type: "문자발송",
              status: "성공",
              memo: `[솔라피 ${d.byteInfo.msgType} 발송] ${d.text.slice(0, 90)}${d.text.length > 90 ? "..." : ""}`,
              created_by: sentBy,
              call_date: nowIso,
            });

            accessLogsToInsert.push({
              clinic_email: clinicEmail,
              staff_phone: staffPhone,
              patient_chart_no: d.patient.chart_no,
              action: "SEND_SMS_LIVE",
              ip_address: req.headers.get("x-forwarded-for") || "local",
            });
          }
        }

        if (callLogsToInsert.length > 0) {
          await supabaseAdmin.from("call_logs").insert(callLogsToInsert);
        }
        if (accessLogsToInsert.length > 0) {
          try {
            await supabaseAdmin.from("patient_access_logs").insert(accessLogsToInsert);
          } catch {}
        }

        updatedBalance = await getSolapiBalance(creds.apiKey, creds.apiSecret);
      }
    }

    store.smsLogs = [...generatedLogs, ...(store.smsLogs || [])];
    await writeClinicHappyCallStore(store);

    const blockedCount = generatedLogs.filter((l) => l.status === "BLOCKED").length;

    return NextResponse.json({
      success: failedCount === 0 && (sentCount > 0 || blockedCount > 0),
      mode,
      sentCount,
      blockedCount,
      failedCount,
      totalCostKrw,
      balance: updatedBalance,
      logs: generatedLogs,
    });
  } catch (err: any) {
    console.error("POST /api/happycall/sms/send error:", err);
    return NextResponse.json({ error: err?.message || "문자 발송 처리 오류" }, { status: 500 });
  }
}
