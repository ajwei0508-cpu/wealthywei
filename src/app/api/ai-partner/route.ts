import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireClinicAuth } from "@/lib/serverSecurity";
import {
  buildClinicLiveSnapshot,
  buildProactiveBriefingText,
  computeDirectorPersonality,
  readAiPartnerStore,
  runProactiveDiagnosis,
  writeAiPartnerStore,
} from "@/lib/aiPartnerEngine";
import type {
  DirectorPersonalityAnswers,
  IssueCategory,
  IssueSeverity,
  IssueStatus,
  MissionStatus,
  MissionTarget,
} from "@/types/aiPartner";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireClinicAuth({ allowStaff: false });
  if (!auth.ok) return auth.response;

  try {
    const clinicEmail = auth.clinicEmail;
    const directorName = auth.realName || auth.session.user?.name || "원장";
    const clinicName = auth.clinicName || "바른 회원 한의원";

    const [store, snapshot] = await Promise.all([
      readAiPartnerStore(clinicEmail),
      buildClinicLiveSnapshot(clinicEmail, clinicName, directorName),
    ]);

    runProactiveDiagnosis(store, snapshot, directorName);
    await writeAiPartnerStore(store);

    return NextResponse.json({
      ok: true,
      store,
      snapshot,
      directorName,
      clinicName,
    });
  } catch (err: any) {
    console.error("GET /api/ai-partner error:", err);
    return NextResponse.json(
      { ok: false, error: err?.message || "바른 AI 파트너 정보를 불러오지 못했습니다." },
      { status: 500 }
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
      return NextResponse.json({ ok: true, store, snapshot });
    }

    if (action === "rescan") {
      const snapshot = await buildClinicLiveSnapshot(clinicEmail, clinicName, directorName);
      const result = runProactiveDiagnosis(store, snapshot, directorName, {
        forceIncrement: true,
        postBriefingMessage: true,
      });
      await writeAiPartnerStore(store);
      return NextResponse.json({ ok: true, store, snapshot, ...result });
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

    return NextResponse.json({ ok: false, error: "지원하지 않는 요청입니다." }, { status: 400 });
  } catch (err: any) {
    console.error("POST /api/ai-partner error:", err);
    return NextResponse.json(
      { ok: false, error: err?.message || "요청 처리 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
