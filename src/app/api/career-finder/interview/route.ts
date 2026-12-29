import { NextRequest, NextResponse } from "next/server";
import { analyzeWithHybridEngine } from "@/lib/career-finder/engine/hybridPipeline.js";
import {
  buildDirectorManualV2,
  buildFollowUpInterviewQuestion,
  buildMonthlyCheckinQuestions,
  InterviewAnswerItem,
} from "@/lib/career-finder/engine/directorManualEngine";
import { collectDirectorRealitySignals } from "@/lib/career-finder/collectRealitySignals";
import { redactPiiForLlm } from "@/lib/serverSecurity";
import {
  verifyCareerFinderAccess,
  readDirectorPrivateStore,
  upsertDirectorHistory,
  getServerAiKeyBundle,
  privateJsonHeaders,
} from "@/lib/career-finder/serverAuthStore";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  const auth = await verifyCareerFinderAccess();
  if (!auth.ok) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: auth.error } },
      { status: auth.status, headers: privateJsonHeaders() }
    );
  }

  try {
    const [store, realitySignals] = await Promise.all([
      readDirectorPrivateStore(auth.ownerEmail),
      collectDirectorRealitySignals(auth.ownerEmail, auth.clinicName, auth.directorName),
    ]);
    const latest = store.history?.[0] || null;

    const materialsChecklist = [
      {
        label: "실제 한의원 재내원·예정치료 기록",
        ready: realitySignals.totalPatients > 0,
        detail:
          realitySignals.totalPatients > 0
            ? `환자 ${realitySignals.totalPatients}명 · 밀린 연락 ${realitySignals.overdueCallCount}명 확인됨`
            : "오케이차트 엑셀 연결 시 자동 대조됩니다",
      },
      {
        label: "실제 한의원 월 매출·비급여 지표",
        ready: realitySignals.monthlyRevenue !== null,
        detail:
          realitySignals.monthlyRevenue !== null
            ? `비급여 비중 ${realitySignals.nonCoveredRatio ?? 0}% 확인됨`
            : "매출 지표 입력 시 자동 반영됩니다",
      },
      {
        label: "아지트 미션·직원 교육 기록",
        ready: realitySignals.totalMissions > 0 || realitySignals.activeStaffCount > 0,
        detail: `활성 직원 ${realitySignals.activeStaffCount}명 · 미션 ${realitySignals.totalMissions}건 (완료 ${realitySignals.completedMissions}건)`,
      },
      {
        label: "이전 판 나 설명서 기록",
        ready: Boolean(latest),
        detail: latest
          ? `최근 ${latest.editionNumber || store.history.length}판 저장됨 (${new Date(latest.savedAt).toLocaleDateString("ko-KR")})`
          : "아직 첫 분석 전이에요 (완료하면 1판 생성)",
      },
    ];

    const firstFollowUpQuestion = buildFollowUpInterviewQuestion({
      profile: latest?.profile || store.draft?.profile || {},
      realitySignals,
      previousAnswers: [],
    });

    const monthlyCheckinQuestions = buildMonthlyCheckinQuestions({
      latestReport: latest?.report || null,
      realitySignals,
    });

    return NextResponse.json(
      {
        ok: true,
        realitySignals,
        materialsChecklist,
        existingEditionCount: store.history.length,
        latestEditionNumber: latest ? Number(latest.editionNumber) || store.history.length : 0,
        monthlyCheckinQuestions,
        firstFollowUpQuestion,
      },
      { status: 200, headers: privateJsonHeaders() }
    );
  } catch (err: any) {
    console.error("[CareerFinder] interview GET error:", err);
    return NextResponse.json(
      { error: { code: "INTERVIEW_ERROR", message: "재료 점검 정보를 불러오지 못했어요." } },
      { status: 500, headers: privateJsonHeaders() }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await verifyCareerFinderAccess();
  if (!auth.ok) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: auth.error } },
      { status: auth.status, headers: privateJsonHeaders() }
    );
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: { code: "INVALID_JSON", message: "요청 형식이 올바르지 않아요." } },
      { status: 400, headers: privateJsonHeaders() }
    );
  }

  const mode = String(body?.mode || "followup").trim();

  try {
    const [store, realitySignals] = await Promise.all([
      readDirectorPrivateStore(auth.ownerEmail),
      collectDirectorRealitySignals(auth.ownerEmail, auth.clinicName, auth.directorName),
    ]);

    if (mode === "followup") {
      const rawPrev: any[] = Array.isArray(body?.interviewAnswers) ? body.interviewAnswers : [];
      const cleanedPrev: InterviewAnswerItem[] = rawPrev
        .filter((item) => item && typeof item.answer === "string" && item.answer.trim())
        .slice(0, 20)
        .map((item) => ({
          question: String(item.question || "").slice(0, 300),
          answer: redactPiiForLlm(String(item.answer).trim().slice(0, 1000)),
          category: String(item.category || "").slice(0, 40),
        }));

      const nextQ = buildFollowUpInterviewQuestion({
        profile: body?.profile || {},
        realitySignals,
        previousAnswers: cleanedPrev,
      });

      return NextResponse.json(
        { ok: true, nextQuestion: nextQ, answeredCount: cleanedPrev.length },
        { status: 200, headers: privateJsonHeaders() }
      );
    }

    if (mode === "evolve") {
      const previousEdition = store.history?.[0] || null;
      const baseProfile = body?.profile || previousEdition?.profile;
      if (!baseProfile) {
        return NextResponse.json(
          { error: { code: "NO_BASE_PROFILE", message: "먼저 1판 분석을 완료해 주세요." } },
          { status: 400, headers: privateJsonHeaders() }
        );
      }

      const monthlyAnswers: InterviewAnswerItem[] = Array.isArray(body?.monthlyAnswers)
        ? body.monthlyAnswers
            .filter((item: any) => item && typeof item.answer === "string" && item.answer.trim())
            .slice(0, 5)
            .map((item: any) => ({
              question: String(item.question || "").slice(0, 300),
              answer: redactPiiForLlm(String(item.answer).trim().slice(0, 1000)),
              category: "월간재점검",
            }))
        : [];

      const existingAnswers: InterviewAnswerItem[] = Array.isArray(
        baseProfile?.knowMeMaterials?.interviewAnswers
      )
        ? baseProfile.knowMeMaterials.interviewAnswers
        : [];

      const mergedProfile = {
        ...baseProfile,
        knowMeMaterials: {
          ...(baseProfile.knowMeMaterials || {}),
          interviewAnswers: [...existingAnswers, ...monthlyAnswers].slice(-20),
        },
      };

      const { resolvedKeys, defaultServerProvider } = getServerAiKeyBundle();
      const aiConfig = defaultServerProvider
        ? {
            mode: "auto",
            provider: defaultServerProvider,
            apiKey: resolvedKeys[defaultServerProvider],
          }
        : { mode: "local" };

      const report: any = await analyzeWithHybridEngine({
        profile: mergedProfile,
        aiConfig,
      });

      const editionNumber = previousEdition
        ? (Number(previousEdition.editionNumber) || store.history.length || 1) + 1
        : 1;

      report.directorManual = buildDirectorManualV2({
        profile: mergedProfile,
        profilingSummary: report?.profilingSummary || {},
        chairVerdict: report?.chairVerdict || {},
        realitySignals,
        previousEdition,
        editionNumber,
      });

      const savedReportId = `rep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const updatedItems = await upsertDirectorHistory(auth.ownerEmail, {
        id: savedReportId,
        savedAt: report?.meta?.analyzedAt || new Date().toISOString(),
        editionNumber,
        profile: mergedProfile,
        report,
        realitySnapshot: realitySignals,
        monthlyCheckin: {
          checkedAt: new Date().toISOString(),
          answers: monthlyAnswers,
        },
        brainMessages: [],
        brainMemory: previousEdition?.brainMemory || [],
      });

      return NextResponse.json(
        {
          ok: true,
          savedReportId,
          editionNumber,
          report,
          profile: mergedProfile,
          items: updatedItems,
        },
        { status: 200, headers: privateJsonHeaders() }
      );
    }

    return NextResponse.json(
      { error: { code: "INVALID_MODE", message: "지원하지 않는 요청 방식이에요." } },
      { status: 400, headers: privateJsonHeaders() }
    );
  } catch (err: any) {
    console.error("[CareerFinder] interview POST error:", err);
    return NextResponse.json(
      { error: { code: "INTERVIEW_ERROR", message: err?.message || "처리 중 오류가 생겼어요." } },
      { status: 500, headers: privateJsonHeaders() }
    );
  }
}
