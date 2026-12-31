import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  buildDirectorManualV2,
  buildFollowUpInterviewQuestion,
  buildMonthlyCheckinQuestions,
  emptyRealitySignals,
} from "@/lib/career-finder/engine/directorManualEngine";
import {
  renderPrivateDirectorManualHtml,
  renderStaffCollabCardHtml,
} from "@/lib/career-finder/export/directorManualHtml";

const ROOT = process.cwd();

async function run() {
  // Set harmless dummy env vars only for pure AES-256-GCM helpers
  process.env.NEXT_PUBLIC_SUPABASE_URL =
    process.env.NEXT_PUBLIC_SUPABASE_URL || "https://example.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY =
    process.env.SUPABASE_SERVICE_ROLE_KEY || "dummy-key-for-pure-crypto-test";
  process.env.NEXTAUTH_SECRET =
    process.env.NEXTAUTH_SECRET || "dummy-secret-for-pure-crypto-test";

  const authStore = await import("@/lib/career-finder/serverAuthStore");

  const secretNote = "비밀메모_절대노출금지_7742";
  const secretEmail = "secret-director@clinic.test";

  const sampleProfile = {
    traits: {
      analyticalDepth: 82,
      extraversion: 38,
      structurePreference: 74,
      executionVsPersuasion: 79,
      riskTolerance: 52,
      empathyVsObjectivity: 68,
      convergentVsDivergent: 61,
      craftDepthVsBreadth: 77,
    },
    situationalChoices: {
      sj_ambiguous_project: "A",
      sj_team_conflict: "B",
      sj_crisis_deadline: "A",
      sj_career_offer: "D",
      sj_routine_vs_pivot: "A",
      sj_ai_disruption: "A",
    },
    energy: {
      recharge: ["deep_solo_flow", "building_tangible", "clear_metrics"],
      drain: ["meaningless_meetings", "constant_interruptions"],
    },
    tradeoffs: {
      compVsAutonomy: 72,
      depthVsInfluence: 35,
      stabilityVsUpside: 55,
      meaningVsMarket: 60,
      soloOwnershipVsTeamScale: 30,
    },
    narrative: {
      flowExperience: "환자 원인을 구조적으로 분석하고 차트를 정리할 때 시간 가는 줄 몰랐어요.",
      avoidanceWork: "끝나지 않는 회의와 감정 소모성 가격 흥정을 피하고 싶어요.",
      lifeConstraints: "주 5일 진료와 가족 저녁 시간을 지키고 싶어요.",
    },
    knowMeMaterials: {
      personalNotes: `${secretNote} <script>alert(1)</script>`,
      externalTests: { mbti: "", gallupTop5: "", other: "" },
      interviewAnswers: [
        {
          category: "현실 대조",
          question: "밀린 재내원 연락의 가장 큰 이유는?",
          answer: "오후에 데스크가 너무 바빠서 자꾸 놓쳐요.",
        },
      ],
    },
  };

  const sampleSummary = {
    effectiveTraits: {
      ...sampleProfile.traits,
      extraversion: 32,
      structurePreference: 80,
    },
  };

  const sampleVerdict = {
    careerClusters: [{ clusterName: "전략·시스템" }],
    clinicStrategy: {
      directorArchetype: "정밀 분석형 시스템 원장",
      keyHireRecommendation: { roleTitle: "운영 실장 (데스크·재내원 전담)" },
    },
  };

  // 1. Honest unlinked data check
  const manualNoData = buildDirectorManualV2({
    profile: sampleProfile,
    profilingSummary: sampleSummary,
    chairVerdict: sampleVerdict,
    realitySignals: emptyRealitySignals(),
    editionNumber: 1,
  });
  assert.equal(manualNoData.version, "2.0");
  assert.equal(manualNoData.realityMirror.hasLiveClinicData, false);
  assert.ok(manualNoData.materialsUsed.some((m) => m.includes("미연결")));

  // 2. Live clinic bottleneck detection
  const realSignals = {
    hasClinicData: true,
    totalPatients: 420,
    vipDropoffCount: 14,
    plannedTreatmentDropoffCount: 9,
    overdueCallCount: 23,
    daysSinceLastSync: 2,
    monthlyRevenue: 85_000_000,
    nonCoveredRatio: 64,
    revenuePerPatient: 202_000,
    activeStaffCount: 4,
    untrainedStaffCount: 1,
    totalMissions: 12,
    completedMissions: 6,
    missionCompletionRate: 50,
    repeatedIssueCount: 3,
    aiChatUserTurns: 18,
    delegationMentionCount: 4,
    recentIssueTitles: ["오후 재내원 연락 누락", "비급여 상담 설명 지연"],
  };

  const manual1 = buildDirectorManualV2({
    profile: sampleProfile,
    profilingSummary: sampleSummary,
    chairVerdict: sampleVerdict,
    realitySignals: realSignals,
    editionNumber: 1,
  });
  assert.equal(manual1.realityMirror.hasLiveClinicData, true);
  assert.ok(manual1.realityMirror.gaps.length >= 2);
  assert.ok(JSON.stringify(manual1.realityMirror.gaps).includes("23"));

  // 3. 7 lenses honesty + MMPI zero fake scores
  assert.ok(manual1.sevenLenses.mbti.source.includes("AI 추정"));
  assert.equal(manual1.sevenLenses.gallup.top5.length, 5);
  assert.equal(manual1.sevenLenses.gallup.bottom5.length, 5);
  assert.equal(manual1.sevenLenses.defenseMechanisms.items.length, 10);
  assert.equal(manual1.sevenLenses.multipleIntelligences.items.length, 8);
  assert.equal(manual1.sevenLenses.bigFive.ranges.length, 5);
  assert.equal(manual1.sevenLenses.holland.scores.length, 6);
  const mmpiSerialized = JSON.stringify(manual1.sevenLenses.mmpi);
  assert.ok(!/T\s*점수\s*[:=]?\s*\d+/.test(mmpiSerialized));
  assert.ok(!/\b[6789]\d점\b/.test(mmpiSerialized));

  // 4. Convergence C = k ÷ 7
  assert.ok(manual1.convergence.conclusions.length >= 2);
  for (const c of manual1.convergence.conclusions) {
    assert.equal(c.totalTools, 7);
    assert.ok(c.ratioFormula.includes("7"));
  }

  // 5. 20 improvements + Medical Law Art. 56 compliance
  assert.equal(manual1.improvement20.items.length, 20);
  assert.equal(manual1.improvement20.weeklyTop3Ids.length, 3);
  const impText = JSON.stringify(manual1.improvement20);
  for (const banned of ["완치", "100% 보장", "부작용 없음", "무조건 낫"]) {
    assert.ok(!impText.includes(banned), `Medical law banned phrase found: ${banned}`);
  }

  // 6. Future projection probabilities & E = Σ(p*v)/100
  for (const horizon of [manual1.futureProjection.year3, manual1.futureProjection.year5]) {
    const pSum = horizon.branches.reduce((s, b) => s + b.probability, 0);
    assert.equal(pSum, 100);
    const expected = Math.round(
      horizon.branches.reduce((s, b) => s + (b.probability * b.value) / 100, 0)
    );
    assert.equal(horizon.expectedValue, expected);
  }

  // 7. Public Staff Card ZERO leaks & Private HTML XSS escaping
  const staffJson = JSON.stringify(manual1.staffCollabCard);
  const staffHtml = renderStaffCollabCardHtml({
    staffCard: manual1.staffCollabCard,
    clinicName: "바른한의원 테스트",
    editionNumber: 1,
  });
  for (const forbidden of [
    secretNote,
    secretEmail,
    "8500만",
    "8,500",
    "420명",
    "방어기제",
    "미성숙",
    "신경증",
    "가격 흥정",
    "<script>",
  ]) {
    assert.ok(!staffJson.includes(forbidden), `Staff card JSON leaked: ${forbidden}`);
    assert.ok(!staffHtml.includes(forbidden), `Staff card HTML leaked: ${forbidden}`);
  }

  const privateHtml = renderPrivateDirectorManualHtml({
    report: { profilingSummary: sampleSummary, chairVerdict: sampleVerdict, directorManual: manual1 },
    manual: manual1,
    directorName: "홍길동",
    clinicName: "바른한의원 테스트",
  });
  assert.ok(!privateHtml.includes("<script>alert(1)</script>"));
  assert.ok((privateHtml.match(/<svg\b/g) || []).length >= 4);

  // 8. Edition diff (1판 → 2판)
  const prevEdition = {
    editionNumber: 1,
    savedAt: "2026-11-29T00:00:00.000Z",
    profile: sampleProfile,
    report: { profilingSummary: sampleSummary, directorManual: manual1 },
    realitySnapshot: realSignals,
  };
  const manual2 = buildDirectorManualV2({
    profile: sampleProfile,
    profilingSummary: {
      effectiveTraits: {
        ...sampleSummary.effectiveTraits,
        structurePreference: 86,
        extraversion: 40,
      },
    },
    chairVerdict: sampleVerdict,
    realitySignals: { ...realSignals, overdueCallCount: 9, completedMissions: 10 },
    previousEdition: prevEdition,
    editionNumber: 2,
  });
  assert.ok(manual2.editionDiff);
  assert.equal(manual2.editionDiff.previousEditionNumber, 1);
  assert.equal(
    manual2.editionDiff.traitDeltas.find((d) => d.key === "structurePreference")?.delta,
    6
  );

  // 9. Per-director AES-256-GCM vault round-trip & isolation
  const payload = { draft: { step: 5 }, history: [{ id: "h1", secret: secretNote }] };
  const encrypted = authStore.encryptDirectorVaultJson("a@clinic.test", payload);
  assert.ok(!encrypted.includes(secretNote));
  assert.deepEqual(authStore.decryptDirectorVaultJson("a@clinic.test", encrypted), payload);
  assert.throws(() => authStore.decryptDirectorVaultJson("b@clinic.test", encrypted));
  assert.deepEqual(
    authStore.decryptDirectorVaultJson("a@clinic.test", JSON.stringify(payload)),
    payload
  );

  // 10. Static security & interview helpers
  const interviewSrc = fs.readFileSync(
    path.join(ROOT, "src/app/api/career-finder/interview/route.ts"),
    "utf8"
  );
  assert.ok(interviewSrc.includes("verifyCareerFinderAccess()"));
  assert.ok(interviewSrc.includes("privateJsonHeaders("));
  assert.ok(interviewSrc.includes("redactPiiForLlm("));

  const q1 = buildFollowUpInterviewQuestion({
    profile: sampleProfile,
    realitySignals: realSignals,
    previousAnswers: [],
  });
  assert.equal(q1.stepNumber, 1);
  assert.equal(
    buildMonthlyCheckinQuestions({
      latestReport: { directorManual: manual1 },
      realitySignals: realSignals,
    }).length,
    3
  );

  console.log("PASS: test-career-finder-v2 (10/10 checks)");
}

run().catch((err) => {
  console.error("FAIL: test-career-finder-v2:", err);
  process.exit(1);
});
