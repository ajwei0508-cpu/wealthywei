import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  emailToSafeFolder,
  privateJsonResponse,
  requireClinicAuth,
} from "@/lib/serverSecurity";
import { deleteDirectorEncryptedFiles } from "@/lib/privateJsonStore";
import {
  buildClinicLiveSnapshot,
  buildProactiveBriefingText,
  buildSmsApprovalBatch,
  computeDirectorPersonality,
  dispatchSmsApprovalBatch,
  executeMorningAlertForClinic,
  loadCareerFinderDna,
  readAiPartnerStore,
  refreshDailyManagementInsight,
  runDailySelfCheck,
  runProactiveDiagnosis,
  upsertMorningAlertRegistryEntry,
  writeAiPartnerStore,
} from "@/lib/aiPartnerEngine";
import { readClinicHappyCallStore, resolveEffectiveSmsCredentials } from "@/lib/happycallStore";
import { enqueueAzitAgentCommand, readAzitAgentChannel } from "@/lib/azitAgentChannel";
import { normalizeKoreanPhone } from "@/lib/solapiClient";
import { normalizeCharacterConfig } from "@/lib/partnerCharacterCatalog";
import { reanalyzeExistingApplicants } from "@/lib/applicantAnalyzer";
import type {
  DirectorPersonalityAnswers,
  IssueCategory,
  IssueSeverity,
  IssueStatus,
  MissionStatus,
  MissionTarget,
  SmsDraftFilter,
} from "@/types/aiPartner";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireClinicAuth({ allowStaff: false });
  if (!auth.ok) return auth.response;

  try {
    const clinicEmail = auth.clinicEmail;
    const directorName = auth.realName || auth.session.user?.name || "원장";
    const clinicName = auth.clinicName || "바른 회원 한의원";

    const [store, snapshot, hcStore, careerDna, agentChannel] = await Promise.all([
      readAiPartnerStore(clinicEmail),
      buildClinicLiveSnapshot(clinicEmail, clinicName, directorName),
      readClinicHappyCallStore(clinicEmail),
      loadCareerFinderDna(clinicEmail),
      readAzitAgentChannel(clinicEmail),
    ]);

    if (careerDna) store.careerDna = careerDna;

    const creds = resolveEffectiveSmsCredentials(clinicEmail, hcStore);
    const smsConfigured = Boolean(creds.configured && creds.sender);
    const defaultDirectorPhone = String((auth.session.user as any)?.phone || "").trim();

    runProactiveDiagnosis(store, snapshot, directorName);
    store.lastSelfCheck = runDailySelfCheck(store, snapshot, smsConfigured);
    await refreshDailyManagementInsight(store, snapshot, clinicName, false);
    await writeAiPartnerStore(store);

    return privateJsonResponse({
      ok: true,
      store,
      snapshot,
      agentChannel,
      directorName,
      clinicName,
      smsConfigured,
      defaultDirectorPhone,
    });
  } catch (err: any) {
    console.error("GET /api/ai-partner error:", err);
    return privateJsonResponse(
      { ok: false, error: err?.message || "바른 AI 파트너 정보를 불러오지 못했습니다." },
      500
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireClinicAuth({ allowStaff: false });
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const action = String(body?.action || "").trim();
    const clinicEmail = auth.clinicEmail;
    const directorName = auth.realName || auth.session.user?.name || "원장";
    const clinicName = auth.clinicName || "바른 회원 한의원";

    const store = await readAiPartnerStore(clinicEmail);

    if (action === "save_personality") {
      const answers = body?.answers as DirectorPersonalityAnswers | undefined;
      if (
        !answers ||
        !answers.primaryGoal ||
        !answers.managementStyle ||
        !answers.feedbackStyle ||
        !answers.clinicStage ||
        !answers.painPoint ||
        !answers.teamSize
      ) {
        return NextResponse.json(
          { ok: false, error: "6개 성향 질문에 모두 답해 주세요." },
          { status: 400 }
        );
      }
      store.personality = computeDirectorPersonality(answers);
      const snapshot = await buildClinicLiveSnapshot(clinicEmail, clinicName, directorName);
      runProactiveDiagnosis(store, snapshot, directorName, { postBriefingMessage: true });
      await writeAiPartnerStore(store);
      return privateJsonResponse({ ok: true, store, snapshot });
    }

    if (action === "rescan") {
      const [snapshot, hcStore, careerDna] = await Promise.all([
        buildClinicLiveSnapshot(clinicEmail, clinicName, directorName),
        readClinicHappyCallStore(clinicEmail),
        loadCareerFinderDna(clinicEmail),
      ]);
      if (careerDna) store.careerDna = careerDna;
      const creds = resolveEffectiveSmsCredentials(clinicEmail, hcStore);
      const result = runProactiveDiagnosis(store, snapshot, directorName, {
        forceIncrement: true,
        postBriefingMessage: true,
      });
      store.lastSelfCheck = runDailySelfCheck(store, snapshot, Boolean(creds.configured && creds.sender));
      await refreshDailyManagementInsight(store, snapshot, clinicName, false);
      await writeAiPartnerStore(store);
      return privateJsonResponse({ ok: true, store, snapshot, ...result });
    }

    if (action === "clear_applicants") {
      const safeFolder = emailToSafeFolder(clinicEmail);
      const attachmentIds = Array.from(
        new Set((store.applicants || []).map((a) => a.attachmentId).filter(Boolean) as string[])
      );
      if (attachmentIds.length > 0) {
        await deleteDirectorEncryptedFiles(
          clinicEmail,
          attachmentIds.map((id) => `ai-partner/clinics/${safeFolder}/resumes/${id}.enc`)
        ).catch(() => {});
      }
      store.applicants = [];
      await writeAiPartnerStore(store);
      return privateJsonResponse({ ok: true, store });
    }

    if (action === "delete_applicant") {
      const applicantId = String(body?.applicantId || "").trim();
      const target = (store.applicants || []).find((a) => a.id === applicantId);
      store.applicants = (store.applicants || []).filter((a) => a.id !== applicantId);
      if (target?.attachmentId) {
        const stillUsed = store.applicants.some((a) => a.attachmentId === target.attachmentId);
        if (!stillUsed) {
          const safeFolder = emailToSafeFolder(clinicEmail);
          await deleteDirectorEncryptedFiles(clinicEmail, [
            `ai-partner/clinics/${safeFolder}/resumes/${target.attachmentId}.enc`,
          ]).catch(() => {});
        }
      }
      await writeAiPartnerStore(store);
      return privateJsonResponse({ ok: true, store });
    }

    if (action === "reanalyze_applicants") {
      const clinicRegion = String(body?.clinicRegion || "").trim();
      const targetRole = String(body?.targetRole || "").trim();
      const careerDna = await loadCareerFinderDna(clinicEmail);
      if (careerDna) store.careerDna = careerDna;
      store.applicants = await reanalyzeExistingApplicants(store.applicants || [], {
        clinicRegion,
        targetRole,
        careerDna: store.careerDna,
        personality: store.personality,
        clinicName,
      });
      await writeAiPartnerStore(store);
      return privateJsonResponse({
        ok: true,
        count: store.applicants.length,
        store,
      });
    }

    if (action === "save_character") {
      store.character = normalizeCharacterConfig({
        ...(body?.character || {}),
        updatedAt: new Date().toISOString(),
      });
      await writeAiPartnerStore(store);
      return privateJsonResponse({ ok: true, store });
    }

    if (action === "create_side_chat") {
      const nowIso = new Date().toISOString();
      const rawTitle = String(body?.title || "").trim().slice(0, 26);
      const sideChat = {
        id: `sc_${crypto.randomUUID().slice(0, 8)}`,
        title: rawTitle || "새 사이드 채팅",
        messages: [
          {
            id: `msg_${crypto.randomUUID().slice(0, 8)}`,
            role: "assistant" as const,
            content: `${directorName} 원장님, 새 사이드 채팅을 열었습니다! 메인 대화와 섞이지 않게 이 주제만 집중해서 같이 풀어볼까요?`,
            createdAt: nowIso,
            modelUsed: "rule" as const,
          },
        ],
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      store.sideChats = [sideChat, ...(store.sideChats || [])].slice(0, 20);
      await writeAiPartnerStore(store);
      return privateJsonResponse({ ok: true, sideChat, store });
    }

    if (action === "delete_side_chat") {
      const sideChatId = String(body?.sideChatId || "").trim();
      store.sideChats = (store.sideChats || []).filter((sc) => sc.id !== sideChatId);
      await writeAiPartnerStore(store);
      return privateJsonResponse({ ok: true, store });
    }

    if (action === "refresh_insight") {
      const snapshot = await buildClinicLiveSnapshot(clinicEmail, clinicName, directorName);
      await refreshDailyManagementInsight(store, snapshot, clinicName, true);
      await writeAiPartnerStore(store);
      return NextResponse.json({ ok: true, store, snapshot });
    }

    if (action === "run_self_check") {
      const [snapshot, hcStore] = await Promise.all([
        buildClinicLiveSnapshot(clinicEmail, clinicName, directorName),
        readClinicHappyCallStore(clinicEmail),
      ]);
      const creds = resolveEffectiveSmsCredentials(clinicEmail, hcStore);
      store.lastSelfCheck = runDailySelfCheck(store, snapshot, Boolean(creds.configured && creds.sender));
      await writeAiPartnerStore(store);
      return NextResponse.json({ ok: true, store, snapshot });
    }

    if (action === "update_issue") {
      const issueId = String(body?.issueId || "").trim();
      const status = body?.status as IssueStatus;
      const resolutionNote = String(body?.resolutionNote || "").trim().slice(0, 200);
      if (!issueId || !["open", "in_progress", "resolved", "snoozed"].includes(status)) {
        return NextResponse.json({ ok: false, error: "잘못된 이슈 변경 요청입니다." }, { status: 400 });
      }
      const idx = store.issues.findIndex((i) => i.id === issueId);
      if (idx === -1) {
        return NextResponse.json({ ok: false, error: "해당 문제를 찾을 수 없습니다." }, { status: 404 });
      }
      store.issues[idx] = {
        ...store.issues[idx],
        status,
        resolvedAt: status === "resolved" ? new Date().toISOString() : undefined,
        resolutionNote: resolutionNote || store.issues[idx].resolutionNote,
      };
      await writeAiPartnerStore(store);
      return NextResponse.json({ ok: true, store });
    }

    if (action === "create_issue") {
      const title = String(body?.title || "").trim().slice(0, 80);
      if (!title) {
        return NextResponse.json({ ok: false, error: "문제 제목을 입력해 주세요." }, { status: 400 });
      }
      const nowIso = new Date().toISOString();
      const category = (body?.category || "직원·운영") as IssueCategory;
      const severity = (body?.severity || "주의") as IssueSeverity;
      store.issues.unshift({
        id: `iss_${crypto.randomUUID().slice(0, 8)}`,
        title,
        category,
        severity,
        evidence: String(body?.evidence || "원장님이 직접 등록한 확인 필요 과제").trim().slice(0, 200),
        proposedSolution: String(body?.proposedSolution || "대화창에서 원장님 상황에 맞는 해결 순서를 함께 잡아보세요.").trim().slice(0, 200),
        status: "open",
        firstDetectedAt: nowIso,
        lastMentionedAt: nowIso,
        mentionCount: 1,
      });
      await writeAiPartnerStore(store);
      return NextResponse.json({ ok: true, store });
    }

    if (action === "update_mission") {
      const missionId = String(body?.missionId || "").trim();
      const status = body?.status as MissionStatus;
      if (!missionId || !["pending", "in_progress", "completed", "skipped"].includes(status)) {
        return NextResponse.json({ ok: false, error: "잘못된 미션 변경 요청입니다." }, { status: 400 });
      }
      const idx = store.missions.findIndex((m) => m.id === missionId);
      if (idx === -1) {
        return NextResponse.json({ ok: false, error: "해당 미션을 찾을 수 없습니다." }, { status: 404 });
      }
      store.missions[idx] = {
        ...store.missions[idx],
        status,
        completedAt: status === "completed" ? new Date().toISOString() : undefined,
      };
      await writeAiPartnerStore(store);
      return NextResponse.json({ ok: true, store });
    }

    if (action === "create_mission") {
      const title = String(body?.title || "").trim().slice(0, 80);
      if (!title) {
        return NextResponse.json({ ok: false, error: "미션 제목을 입력해 주세요." }, { status: 400 });
      }
      const target = (
        ["진료", "직원", "원장경영"].includes(body?.target) ? body.target : "직원"
      ) as MissionTarget;
      store.missions.unshift({
        id: `ms_${crypto.randomUUID().slice(0, 8)}`,
        target,
        title,
        description: String(body?.description || title).trim().slice(0, 240),
        expectedImpact: String(body?.expectedImpact || "경영 흐름 개선").trim().slice(0, 80),
        status: "pending",
        dueLabel: String(body?.dueLabel || "이번 주").trim().slice(0, 20),
        createdAt: new Date().toISOString(),
      });
      await writeAiPartnerStore(store);
      return NextResponse.json({ ok: true, store });
    }

    if (action === "reset_chat") {
      const snapshot =
        store.lastSnapshot || (await buildClinicLiveSnapshot(clinicEmail, clinicName, directorName));
      store.messages = [
        {
          id: `msg_${crypto.randomUUID().slice(0, 8)}`,
          role: "assistant",
          content: buildProactiveBriefingText(store, snapshot, directorName, 0),
          createdAt: new Date().toISOString(),
          modelUsed: "rule",
        },
      ];
      await writeAiPartnerStore(store);
      return NextResponse.json({ ok: true, store, snapshot });
    }

    if (action === "draft_sms") {
      const allowedFilters: SmsDraftFilter[] = [
        "vip",
        "planned",
        "vip_or_planned",
        "loyal_regular",
        "upcoming_birthday",
        "first_visit",
        "stage4",
        "stage7",
        "stage8plus",
        "all_uncontacted",
      ];
      const rawFilter = String(body?.filter || "vip_or_planned") as SmsDraftFilter;
      const filter: SmsDraftFilter = allowedFilters.includes(rawFilter)
        ? rawFilter
        : "vip_or_planned";
      const batch = await buildSmsApprovalBatch({
        clinicEmail,
        clinicName,
        filter,
        title: typeof body?.title === "string" ? body.title.slice(0, 60) : undefined,
        customTemplate:
          typeof body?.customTemplate === "string" ? body.customTemplate.slice(0, 600) : undefined,
      });
      if (!batch) {
        return NextResponse.json({
          ok: false,
          empty: true,
          error: "현재 차트에서 해당 조건의 미연락 이탈 환자가 0명입니다. (예약 완료·당일 연락 완료·수신거부 환자는 자동 제외됩니다.)",
        });
      }
      store.approvalQueue = [batch, ...(store.approvalQueue || [])].slice(0, 20);
      await writeAiPartnerStore(store);
      return privateJsonResponse({ ok: true, batch, store });
    }

    if (action === "approve_sms") {
      const batchId = String(body?.batchId || "").trim();
      const mode: "live" | "dry-run" = body?.mode === "live" ? "live" : "dry-run";
      const overrideNightGuard = Boolean(body?.overrideNightGuard);
      const editedRecipients = Array.isArray(body?.editedRecipients)
        ? body.editedRecipients
        : undefined;

      const result = await dispatchSmsApprovalBatch({
        store,
        clinicEmail,
        clinicName,
        sentBy: directorName,
        batchId,
        mode,
        overrideNightGuard,
        editedRecipients,
      });
      await writeAiPartnerStore(store);
      if (!result.ok) {
        return NextResponse.json(
          { ok: false, code: result.code, error: result.error, store },
          { status: 400 }
        );
      }
      return privateJsonResponse({ ok: true, result, store });
    }

    if (action === "reject_sms") {
      const batchId = String(body?.batchId || "").trim();
      const idx = (store.approvalQueue || []).findIndex((b) => b.id === batchId);
      if (idx === -1) {
        return NextResponse.json({ ok: false, error: "결재 카드를 찾을 수 없습니다." }, { status: 404 });
      }
      store.approvalQueue[idx] = {
        ...store.approvalQueue[idx],
        status: "rejected",
        actedAt: new Date().toISOString(),
        resultSummary: "원장님이 보류/취소 처리했습니다.",
      };
      await writeAiPartnerStore(store);
      return NextResponse.json({ ok: true, store });
    }

    if (action === "save_morning_alert") {
      const enabled = Boolean(body?.enabled);
      const recipientPhone = normalizeKoreanPhone(String(body?.recipientPhone || ""));
      const skipClosedDays = body?.skipClosedDays !== false;
      const closedDaysOfWeek = Array.isArray(body?.closedDaysOfWeek)
        ? body.closedDaysOfWeek.map(Number).filter((n: number) => n >= 0 && n <= 6)
        : [0];

      store.morningAlert = {
        ...store.morningAlert,
        enabled,
        sendHourKst: 8,
        recipientPhone,
        skipClosedDays,
        closedDaysOfWeek,
      };
      await writeAiPartnerStore(store);
      await upsertMorningAlertRegistryEntry({
        clinicEmail,
        clinicName,
        directorName,
        enabled,
      });
      return NextResponse.json({ ok: true, store });
    }

    if (action === "enqueue_agent_command") {
      const cmdRes = await enqueueAzitAgentCommand(
        clinicEmail,
        body?.commandType,
        body?.params,
        directorName
      );
      if (!cmdRes.ok) {
        return privateJsonResponse({ ok: false, error: cmdRes.error }, 400);
      }
      return privateJsonResponse({
        ok: true,
        command: cmdRes.command,
        coalesced: cmdRes.coalesced,
        agentChannel: cmdRes.channel,
      });
    }

    if (action === "send_morning_alert_now") {
      const mode: "live" | "dry-run" = body?.mode === "live" ? "live" : "dry-run";
      const execRes = await executeMorningAlertForClinic({
        clinicEmail,
        clinicName,
        directorName,
        mode,
        isCron: false,
      });
      return privateJsonResponse({
        ok: execRes.ok,
        status: execRes.status,
        preview: execRes.preview,
        error: execRes.error,
        store: execRes.store,
        snapshot: execRes.snapshot,
      });
    }

    return NextResponse.json({ ok: false, error: "지원하지 않는 요청입니다." }, { status: 400 });
  } catch (err: any) {
    console.error("POST /api/ai-partner error:", err);
    return NextResponse.json(
      { ok: false, error: err?.message || "요청 처리 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
