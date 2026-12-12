// 9 Distinct Specialist Agent Analyzers
// Each agent applies its own analytical lens and personalizes findings using the user's 5-layer profile.

import {
  AGENT_MAP,
  TRAIT_DEFINITIONS,
  ENERGY_RECHARGE_OPTIONS,
  ENERGY_DRAIN_OPTIONS
} from "../schema/profiling.js";
import { WORK_STYLE_LABELS } from "./profiler.js";
import { clampInt, quotedWithJosa, withJosa } from "./chair.js";

const TRAIT_LABEL_MAP = Object.fromEntries(TRAIT_DEFINITIONS.map((d) => [d.key, d.label]));
const RECHARGE_LABEL_MAP = Object.fromEntries(ENERGY_RECHARGE_OPTIONS.map((o) => [o.id, o.label]));
const DRAIN_LABEL_MAP = Object.fromEntries(ENERGY_DRAIN_OPTIONS.map((o) => [o.id, o.label]));

function pickTopByLens(scoredList, scorerFn, count = 2) {
  return [...scoredList]
    .map((entry) => ({ entry, lensScore: scorerFn(entry) }))
    .sort((a, b) => b.lensScore - a.lensScore || b.entry.weightedTotal - a.entry.weightedTotal)
    .slice(0, count)
    .map((x) => x.entry);
}

function getTopWorkStyleLabel(profilerCtx) {
  const top = profilerCtx.sortedWorkStyles[0];
  return top ? `${WORK_STYLE_LABELS[top[0]] || top[0]}(${top[1]}회)` : "균형적 상황 대응";
}

function getNarrativeSnippet(text, maxLen = 36) {
  if (!text) return "";
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > maxLen ? `${clean.slice(0, maxLen)}…` : clean;
}

export function runSpecialistAgents(profilerCtx, scoredList) {
  const { profile, profilingSummary, rechargeSet, drainSet, sjDetails, flowMatches, avoidMatches } = profilerCtx;
  const t = profilingSummary.effectiveTraits;
  const v = profile.tradeoffs;
  const topWs = getTopWorkStyleLabel(profilerCtx);
  const topRecharge = [...rechargeSet].slice(0, 2).map((id) => RECHARGE_LABEL_MAP[id]).join(", ");
  const topDrain = [...drainSet].slice(0, 2).map((id) => DRAIN_LABEL_MAP[id]).join(", ");
  const flowSnippet = getNarrativeSnippet(profile.narrative.flowExperience);
  const avoidSnippet = getNarrativeSnippet(profile.narrative.avoidanceWork);

  // 1. psychologist
  const psychMeta = AGENT_MAP.psychologist;
  const psychPicks = pickTopByLens(
    scoredList,
    (e) => e.axisScores.fit * 0.55 + e.axisScores.sustainability * 0.45 - Math.abs(e.career.idealProfile.empathyVsObjectivity - t.empathyVsObjectivity) * 0.25
  );
  const psychStance =
    t.extraversion <= 35
      ? `조용히 혼자 깊이 집중하는 성향(대인 에너지 ${t.extraversion}점)과 ${t.empathyVsObjectivity >= 60 ? "상대 마음을 잘 헤아리는 따뜻함" : "원리를 차근차근 파고드는 탐구심"}(${t.empathyVsObjectivity}점)이 가장 큰 힘이에요. 마음이 지치지 않는 차분한 환경이 무엇보다 중요해요.`
      : t.extraversion >= 70
      ? `사람들과 어울리며 힘을 얻는 성향(${t.extraversion}점)과 함께 움직이며 영향력을 넓히고 싶은 마음(깊이 vs 영향력 ${v.depthVsInfluence}점)이 어우러져, 누군가와 호흡을 맞추고 좋은 반응을 얻을 때 큰 보람을 느끼세요.`
      : `혼자 집중하는 시간과 사람들과 함께하는 시간을 상황에 맞게 잘 오가는 균형 잡힌 성향(대인 에너지 ${t.extraversion}점)이세요. 스스로 결정할 수 있는 자유와 일의 보람(${v.meaningVsMarket}점)이 잘 맞을 때 가장 행복하세요.`;

  const psychFindings = [
    `[힘이 나는 이유] 적어주신 경험('${flowSnippet || "즐거웠던 경험"}')과 힘이 나는 순간(${topRecharge})을 보면, 겉으로 보이는 칭찬보다 '내 힘으로 진짜 잘 해냈다'는 뿌듯함이 가장 큰 원동력이에요.`,
    profilingSummary.contradictions.length > 0
      ? `[마음속 균형 포인트] ${profilingSummary.contradictions[0]}`
      : `[탄탄한 일관성] 평소 성향과 상황별 선택이 서로 아주 잘 맞아떨어져서(일관성 ${profilingSummary.consistencyScore}/100), 일할 때 마음속 갈등이 적고 에너지가 낭비되지 않아요.`,
    `[미리 챙길 마음 건강] 금방 지치는 순간(${topDrain})이 오래 쌓이면 의욕이 뚝 떨어질 수 있으니, 이런 상황을 미리 줄여두는 게 좋아요.`
  ];

  const psychologist = {
    agentId: psychMeta.agentId,
    roleTitle: psychMeta.roleTitle,
    perspectiveFocus: psychMeta.perspectiveFocus,
    stanceSummary: psychStance,
    keyFindings: psychFindings,
    topPicks: psychPicks.map((e) => ({
      careerId: e.career.id,
      title: e.career.title,
      reason: `성향과 아주 잘 맞고(${e.axisScores.fit}점), '${e.career.energyMatch.preferredRecharge.map((id) => RECHARGE_LABEL_MAP[id]).slice(0, 2).join(" / ")}'에서 힘을 얻을 수 있어 마음이 덜 지쳐요.`
    })),
    cautions: [
      avoidSnippet
        ? `피하고 싶다고 적어주신 분위기('${avoidSnippet}')를 수입 때문에 억지로 참으면 반년 안에 금방 지칠 수 있어요.`
        : `기운이 빠지는 일(${topDrain})이 하루 일과의 30%를 넘지 않도록 환경을 고르시는 게 좋아요.`
    ],
    confidence: clampInt(78 + (profilingSummary.consistencyScore - 60) * 0.25, 70, 94)
  };

  // 2. architect
  const archMeta = AGENT_MAP.architect;
  const archPicks = pickTopByLens(
    scoredList,
    (e) => e.weightedTotal * 0.65 + e.axisScores.fit * 0.35 - Math.abs(e.career.idealProfile.craftDepthVsBreadth - t.craftDepthVsBreadth) * 0.2
  );
  const craftLabel = t.craftDepthVsBreadth >= 65 ? "한 우물을 깊게 파는 장인형" : t.craftDepthVsBreadth <= 35 ? "여러 분야를 넓게 연결하는 융합형" : "핵심 전문성 위에 넓게 뻗어가는 균형형";
  const architect = {
    agentId: archMeta.agentId,
    roleTitle: archMeta.roleTitle,
    perspectiveFocus: archMeta.perspectiveFocus,
    stanceSummary: `전문성 깊이(${t.craftDepthVsBreadth}점)와 직접 실행 성향(${t.executionVsPersuasion}점)을 함께 보면 '${craftLabel}'으로 차근차근 경력을 쌓아가실 때 가장 잘 풀려요.`,
    keyFindings: [
      `[앞으로 3~5년 길잡이] 상황 질문에서 자주 선택하신 '${topWs}' 강점이 시간이 갈수록 더 큰 실력으로 쌓이는 일을 고르시는 게 좋아요.`,
      `[잘 옮겨가는 강점] 분석 깊이(${t.analyticalDepth}점)와 아이디어 확장력(${t.convergentVsDivergent}점)을 합치면 ${archPicks[0].career.cluster} 분야에서 가장 돋보일 수 있어요.`,
      `[여유 있는 선택지] '혼자 꾸리기 vs 큰 팀(${v.soloOwnershipVsTeamScale}점)' 성향을 살려, 초반에 실력을 쌓은 뒤 원하는 방향으로 넓혀갈 수 있게 준비해 보세요.`
    ],
    topPicks: archPicks.map((e) => ({
      careerId: e.career.id,
      title: e.career.title,
      reason: `직접 실행(${t.executionVsPersuasion}점)과 전문성 스타일(${t.craftDepthVsBreadth}점)이 3~5년 뒤 더 좋은 자리로 자연스럽게 이어지는 구조예요.`
    })),
    cautions: [
      `당장 수입만 보고 다른 곳으로 옮기기 어려운 단순 잡무가 많은 자리에 오래 머무르면, 나중에 선택지가 좁아질 수 있어요.`
    ],
    confidence: clampInt(82 + (archPicks[0].axisScores.fit - 70) * 0.25, 72, 95)
  };

  // 3. headhunter
  const hhMeta = AGENT_MAP.headhunter;
  const hhPicks = pickTopByLens(
    scoredList,
    (e) => e.axisScores.profitability * 0.45 + e.career.marketReality.scarcity * 0.15 + e.axisScores.fit * 0.40
  );
  const headhunter = {
    agentId: hhMeta.agentId,
    roleTitle: hhMeta.roleTitle,
    perspectiveFocus: hhMeta.perspectiveFocus,
    stanceSummary: `한국 시장에서 사람을 많이 찾고(희소성 ${hhPicks[0].career.marketReality.scarcity}/100, 수요 ${hhPicks[0].career.marketReality.demandTrend}) 대우도 좋은 쪽으로 강점을 잘 보여주면 훨씬 좋은 조건을 받으실 수 있어요.`,
    keyFindings: [
      `[시장에서 인정받는 가치] 요즘 시장에서는 단순 실무보다 '${hhPicks[0].career.title}'처럼 AI·데이터·현장 문제 해결을 함께 할 줄 아는 분께 ${hhPicks[0].career.marketReality.koreanSalaryBand} 수준의 좋은 대우를 해줘요.`,
      `[강점 어필 팁] 수입과 자유(${v.compVsAutonomy}점), 시장 수요 선호(${v.meaningVsMarket}점)를 보면 눈에 보이는 성과를 숫자로 정리해 두실수록 유리해요.`,
      `[스카우터가 본 매력] 상황 질문에서 보여주신 '${topWs}' 모습은 어디서나 '믿고 맡길 수 있는 사람'으로 크게 호감을 얻는 포인트예요.`
    ],
    topPicks: hhPicks.map((e) => ({
      careerId: e.career.id,
      title: e.career.title,
      reason: `수입·성장 점수 ${e.axisScores.profitability}점, 희소성 ${e.career.marketReality.scarcity}점으로 한국 시장에서 대우(${e.career.marketReality.koreanSalaryBand})가 아주 탄탄해요.`
    })),
    cautions: [
      `성격이 잘 맞아도 '내가 실제로 만들어 낸 결과물'이 없으면 처음 들어갈 때 벽(난이도 ${hhPicks[0].career.marketReality.entryBarrier}/100)이 높게 느껴질 수 있으니 작은 사례부터 꼭 챙겨두세요.`
    ],
    confidence: clampInt(80 + (hhPicks[0].axisScores.profitability - 70) * 0.2, 74, 94)
  };

  // 4. data_analyst
  const daMeta = AGENT_MAP.data_analyst;
  const daPicks = pickTopByLens(scoredList, (e) => e.axisScores.fit * 0.75 + e.weightedTotal * 0.25);
  const highestTrait = Object.entries(t).sort((a, b) => b[1] - a[1])[0];
  const lowestTrait = Object.entries(t).sort((a, b) => a[1] - b[1])[0];
  const highestTraitLabel = TRAIT_LABEL_MAP[highestTrait[0]] || highestTrait[0];
  const lowestTraitLabel = TRAIT_LABEL_MAP[lowestTrait[0]] || lowestTrait[0];
  const data_analyst = {
    agentId: daMeta.agentId,
    roleTitle: daMeta.roleTitle,
    perspectiveFocus: daMeta.perspectiveFocus,
    stanceSummary: `8가지 성향 점수와 6가지 상황 선택을 함께 비교해 보니 답변 일관성은 ${profilingSummary.consistencyScore}/100점이고, 1위와 2위 추천 직업의 종합 점수 차이는 ${scoredList[0].weightedTotal - scoredList[1].weightedTotal}점이에요.`,
    keyFindings: [
      `[가장 뚜렷한 성향] 가장 높게 나온 항목은 '${highestTraitLabel}'(${highestTrait[1]}점), 가장 낮게 나온 항목은 '${lowestTraitLabel}'(${lowestTrait[1]}점)으로 나의 색깔이 아주 분명해요.`,
      `[점수로 본 1순위] '${daPicks[0].career.title}'은(는) 성향 일치 ${daPicks[0].axisScores.fit}점, 종합 ${daPicks[0].weightedTotal}점으로 전체 34개 직업 가운데 가장 잘 맞는 편이에요.`.replace("은(는)", withJosa(daPicks[0].career.title, "은/는").slice(daPicks[0].career.title.length)),
      flowMatches.length > 0
        ? `[적어주신 이야기 반영] 직접 적어주신 키워드(${flowMatches.map((m) => m.hits.slice(0, 2).join(", ")).join(" / ")})가 상위 추천 직업의 특징과 자연스럽게 잘 이어졌어요.`
        : `[적어주신 이야기 반영] 직접 적어주신 좋아하는 점과 피하고 싶은 조건을 점수 계산에 꼼꼼히 반영해 드렸어요.`
    ],
    topPicks: daPicks.map((e) => ({
      careerId: e.career.id,
      title: e.career.title,
      reason: `성향 일치 ${e.axisScores.fit}점, 가치관 일치 ${e.diagnostics.valueFit}점, 업무 분위기 일치 ${e.diagnostics.envFit}점으로 가장 고르게 높은 점수가 나왔어요.`
    })),
    cautions: [
      profilingSummary.contradictions.length > 0
        ? `답변 일관성(${profilingSummary.consistencyScore}/100) 속에 보이는 마음속 고민(${profilingSummary.contradictions.length}가지)을 잘 조율하지 않고 한쪽으로만 치우치면 막상 일할 때 답답할 수 있어요.`
        : `답변 일관성(${profilingSummary.consistencyScore}/100)이 높아서 큰 모순은 없어요. 다만 가장 강한 성향('${highestTraitLabel}' ${highestTrait[1]}점)만 믿고 협업이나 여유 관리를 놓치지 않도록 균형을 챙겨 보시면 더 좋아요.`
    ],
    confidence: clampInt(84 + (profilingSummary.consistencyScore - 65) * 0.25, 76, 97)
  };

  // 5. ai_futurist
  const aiMeta = AGENT_MAP.ai_futurist;
  const aiChoice = sjDetails.find((s) => s.scenarioKey === "sj_ai_disruption");
  const aiPicks = pickTopByLens(
    scoredList,
    (e) =>
      e.career.marketReality.aiAugmentationUpside * 0.50 +
      (100 - e.career.marketReality.aiAutomationRisk) * 0.25 +
      e.axisScores.fit * 0.25
  );
  const humanMoat =
    t.executionVsPersuasion <= 45 || t.extraversion >= 65
      ? "진심으로 신뢰를 쌓는 사람 설득과 리더십"
      : t.convergentVsDivergent >= 65 || profile.tradeoffs.soloOwnershipVsTeamScale <= 35
      ? "독창적 맥락 기획과 여러 분야를 엮어내는 나만의 감각"
      : t.empathyVsObjectivity >= 65
      ? "사람 마음을 따뜻하게 이해하고 보듬어 주는 공감 능력"
      : "복잡한 문제를 깔끔하게 정리하고 책임 있게 결정하는 힘";

  const ai_futurist = {
    agentId: aiMeta.agentId,
    roleTitle: aiMeta.roleTitle,
    perspectiveFocus: aiMeta.perspectiveFocus,
    stanceSummary: `AI 변화 질문에서 고르신 선택(${aiChoice?.choice}: '${getNarrativeSnippet(aiChoice?.option.label, 28)}')과 성향을 함께 보면, AI를 똑똑한 도우미로 삼아 실력을 몇 배 키우는 일이 앞으로 5년 이상 훨씬 유리해요.`,
    keyFindings: [
      `[AI 시대 안전성] 추천 1순위 ${quotedWithJosa(aiPicks[0].career.title, "은/는")} AI에게 대체될 걱정(${aiPicks[0].career.marketReality.aiAutomationRisk}/100)은 낮고, AI 덕분에 성과가 커질 가능성(${aiPicks[0].career.marketReality.aiAugmentationUpside}/100)은 아주 높아요.`,
      `[나만의 대체 불가 강점] ${withJosa(humanMoat, "은/는")} 아무리 AI가 발전해도 사람만이 할 수 있는 소중한 강점으로 계속 남을 거예요.`,
      `[AI 활용 궁합] 아이디어 성향(${t.convergentVsDivergent}점)과 계획 성향(${t.structurePreference}점)을 보면 새로운 AI 도구를 일에 녹여내는 속도가 꽤 빠르실 거예요.`
    ],
    topPicks: aiPicks.map((e) => ({
      careerId: e.career.id,
      title: e.career.title,
      reason: `AI와 함께할 때 시너지(${e.career.marketReality.aiAugmentationUpside}/100)가 크고 대체 위험(${e.career.marketReality.aiAutomationRisk}/100)은 낮아 앞으로 10년도 든든해요.`
    })),
    cautions: [
      `단순 요약이나 정해진 틀대로 반복하는 문서·기초 작업만 계속하면 앞으로 2년 안에 가치가 빠르게 떨어질 수 있으니, AI를 관리하고 판단하는 쪽으로 한 걸음 올라서시는 게 좋아요.`
    ],
    confidence: 86
  };

  // 6. monetization
  const monMeta = AGENT_MAP.monetization;
  const monPicks = pickTopByLens(
    scoredList,
    (e) =>
      e.axisScores.profitability * 0.45 +
      (v.soloOwnershipVsTeamScale <= 40 ? e.career.workEnvironment.autonomyLevel * 0.35 : e.career.marketReality.scarcity * 0.35) +
      e.axisScores.fit * 0.20
  );
  const monModelHint =
    v.soloOwnershipVsTeamScale <= 35
      ? "내 이름의 브랜드·콘텐츠·자동화 도구처럼 혼자서도 꾸준히 쌓이는 수익 구조"
      : v.soloOwnershipVsTeamScale >= 70
      ? "성과 보상·지분·큰 제휴처럼 팀과 함께 규모를 키우는 수익 구조"
      : "든든한 본업 수입 위에 자문·콘텐츠·디지털 상품을 하나씩 얹는 안전한 투트랙 구조";

  const monetization = {
    agentId: monMeta.agentId,
    roleTitle: monMeta.roleTitle,
    perspectiveFocus: monMeta.perspectiveFocus,
    stanceSummary: `도전 성향(${t.riskTolerance}점), 수입과 자유 균형(${v.compVsAutonomy}점), 혼자 vs 팀(${v.soloOwnershipVsTeamScale}점)을 보면 '${monModelHint}'가 가장 잘 맞아요.`,
    keyFindings: [
      `[수입을 키우는 방법] 내 시간만 계속 갈아 넣는 방식보다 '${monPicks[0].career.title}'처럼 좋은 결과물과 시스템이 반복해서 가치를 만들어 주는 구조가 훨씬 편해요.`,
      drainSet.has("unstable_income")
        ? `[마음 편한 수입 관리] '수입 불안감'에 쉽게 지치시므로, 처음부터 무리하게 다 바꾸기보다 안정적인 고정 수입을 지켜두면서 천천히 새 수익원을 붙이시는 게 좋아요.`
        : `[성장 기회 잡기] 기본 생활비만 안정적으로 챙겨두시면, 성과 연동 보상이나 독립 수익 모델에서 수입이 크게 늘어날 가능성이 높아요.`,
      `[잘 팔리는 주제 고르기] 시장 수요 선호(${v.meaningVsMarket}점)를 살려, 고객이 기꺼이 비용을 지불할 만큼 꼭 필요한 고민을 해결해 주는 쪽에 집중해 보세요.`
    ],
    topPicks: monPicks.map((e) => ({
      careerId: e.career.id,
      title: e.career.title,
      reason: `수입·성장 가능성(${e.axisScores.profitability}점)과 확장할 여지가 모두 좋아서 시간이 갈수록 든든하게 쌓이는 분야예요.`
    })),
    cautions: [
      `실제로 돈을 낼 사람이 있는지 확인하기도 전에 혼자 완벽하게만 만들거나, 가격을 너무 낮춰 일하면 몸만 힘들어질 수 있으니 작게라도 먼저 반응을 확인해 보세요.`
    ],
    confidence: 82
  };

  // 7. org_culture
  const orgMeta = AGENT_MAP.org_culture;
  const orgPicks = pickTopByLens(
    scoredList,
    (e) =>
      e.axisScores.fit * 0.40 +
      e.axisScores.sustainability * 0.40 -
      Math.abs(e.career.workEnvironment.socialLoad - t.extraversion) * 0.35
  );
  const orgPrefDesc =
    t.structurePreference <= 35 && v.compVsAutonomy >= 70
      ? "간섭이 적고 자유로운 소규모 팀이나 1인 스튜디오 분위기"
      : t.extraversion >= 70 && v.soloOwnershipVsTeamScale >= 65
      ? "서로 활기차게 소통하며 빠르게 성장하는 리더십 팀 분위기"
      : "불필요한 회의 대신 깔끔한 메모와 신뢰로 일하는 전문가 팀 분위기";

  const org_culture = {
    agentId: orgMeta.agentId,
    roleTitle: orgMeta.roleTitle,
    perspectiveFocus: orgMeta.perspectiveFocus,
    stanceSummary: `함께 일하는 분위기 면에서는 '${orgPrefDesc}'에서 스트레스가 가장 적고, 눈치 보고 위계적인 곳에서는 금방 지치실 수 있어요.`,
    keyFindings: [
      `[사람 소통 강도] 평소 대인 에너지(${t.extraversion}점)와 추천 직업의 소통량(${orgPicks[0].career.workEnvironment.socialLoad}/100)이 비슷해서 사람 때문에 받는 피로가 적어요.`,
      `[소통 스타일] 공감 vs 효율(${t.empathyVsObjectivity}점) 성향을 보면 ${t.empathyVsObjectivity <= 35 ? "사실과 원칙을 솔직하게 말하는 편이라 체면만 따지는 딱딱한 조직과는 부딪히기 쉬워요." : "상대의 기분과 상황을 따뜻하게 살피는 편이라 여러 사람 사이에서 깊은 믿음을 얻으세요."}`,
      avoidMatches.length > 0
        ? `[피하면 좋은 분위기] 적어주신 피하고 싶은 요소(${avoidMatches.map((m) => m.hits[0]).join(", ")})가 강한 경직된 조직은 처음부터 피하시는 게 마음 편해요.`
        : `[행복한 일터 기준] 회의가 얼마나 잦은지, 내가 스스로 결정할 수 있는 범위가 얼마나 넓은지가 만족도의 대부분을 결정해요.`
    ],
    topPicks: orgPicks.map((e) => ({
      careerId: e.career.id,
      title: e.career.title,
      reason: `사람 소통 강도(${e.career.workEnvironment.socialLoad})와 자유도(${e.career.workEnvironment.autonomyLevel})가 평소 일하는 성향과 아주 부드럽게 맞아요.`
    })),
    cautions: [
      `새로운 일이나 협업처를 고르실 때는 조건만 보지 마시고 '일주일에 회의가 얼마나 있는지', '의사결정 방식이 편한지' 꼭 미리 물어보세요.`
    ],
    confidence: 83
  };

  // 8. energy_coach
  const ecMeta = AGENT_MAP.energy_coach;
  const ecPicks = pickTopByLens(
    scoredList,
    (e) => e.axisScores.sustainability * 0.70 + e.axisScores.fit * 0.30
  );
  const ecFlowBlock = rechargeSet.has("deep_solo_flow")
    ? "누구에게도 방해받지 않는 조용한 집중 시간"
    : rechargeSet.has("persuading_crowd") || rechargeSet.has("mentoring_leading")
    ? "사람들과 활기차게 소통하고 이끄는 시간"
    : "마음 편히 몰입할 수 있는 핵심 시간";

  const energy_coach = {
    agentId: ecMeta.agentId,
    roleTitle: ecMeta.roleTitle,
    perspectiveFocus: ecMeta.perspectiveFocus,
    stanceSummary: `에너지 패턴을 살펴보니 '${topRecharge}'에서 기운이 쑥 올라가고, '${topDrain}'에서 배터리가 빠르게 닳으세요. 오래 지치지 않는 힘(${ecPicks[0].axisScores.sustainability}점)을 챙기는 게 가장 중요해요.`,
    keyFindings: [
      `[힘을 채우는 습관] 하루 중 가장 맑은 시간에 '${ecFlowBlock}'과 힘이 나는 순간(${topRecharge})을 꼭 넣어두실 수 있는 환경이 좋아요.`,
      `[피로 주의 신호] 지치는 순간(${topDrain})이 일주일에 두 번 이상 계속되면 금방 쉬고 싶고 그만두고 싶은 마음이 들 수 있어요.`,
      `[시간 여유] ${withJosa(ecPicks[0].career.title, "은/는")} 시간 조절 유연성(${ecPicks[0].career.workEnvironment.scheduleFlexibility}/100)이 좋아서 나만의 컨디션 리듬을 지키기 편해요.`
    ],
    topPicks: ecPicks.map((e) => ({
      careerId: e.career.id,
      title: e.career.title,
      reason: `오래가는 힘 ${e.axisScores.sustainability}점으로 지칠 위험이 적고, 힘이 나는 순간(${e.diagnostics.rechargeHits.length}가지 일치)을 자주 느낄 수 있어요.`
    })),
    cautions: [
      `처음에 잘해보려는 욕심으로 지치는 일(${topDrain})을 억지로 떠안으시면 1년 안에 몸과 마음이 크게 지칠 수 있으니 미리 선을 그어두세요.`
    ],
    confidence: clampInt(81 + (ecPicks[0].axisScores.sustainability - 70) * 0.2, 74, 95)
  };

  // 9. devils_advocate
  const daAdvMeta = AGENT_MAP.devils_advocate;
  const consensusTop = scoredList[0];
  const hedgedPicks = pickTopByLens(
    scoredList,
    (e) => e.axisScores.riskResilience * 0.65 + e.axisScores.fit * 0.35
  );
  const devils_advocate = {
    agentId: daAdvMeta.agentId,
    roleTitle: daAdvMeta.roleTitle,
    perspectiveFocus: daAdvMeta.perspectiveFocus,
    stanceSummary: `솔직하게 미리 짚어드릴게요. 많은 전문가가 '${consensusTop.career.title}'(${consensusTop.weightedTotal}점)을 추천했지만, 시작할 때 넘어야 할 벽(${consensusTop.career.marketReality.entryBarrier}/100)과 현실적인 주의점(주의 지수 ${consensusTop.axisScores.rawRisk}점)도 함께 보고 움직이셔야 안전해요.`,
    keyFindings: [
      `[1순위 미리 점검] ${quotedWithJosa(consensusTop.career.title, "은/는")} 매력이 크지만 '${consensusTop.career.inherentRisks[0]}' 같은 어려움이 따라올 수 있어요.`,
      profilingSummary.contradictions.length > 0
        ? `[마음속 갈등 점검] ${profilingSummary.contradictions[0]} 이 부분을 미리 정리해 두지 않으면 중간에 흔들리기 쉬워요.`
        : `[기대치 현실 점검] 아주 잘 된 소수의 사례만 보고 시작하면 초반 준비 기간이 생각보다 길어졌을 때 조급해질 수 있으니 여유 있게 보시는 게 좋아요.`,
      `[현실 조건 점검] ${profile.narrative.lifeConstraints ? `적어주신 현실 조건('${getNarrativeSnippet(profile.narrative.lifeConstraints, 35)}')과 부딪히는 무리한 변화는 안전장치를 먼저 마련하고 움직이셔야 해요.` : "생활비와 준비 기간을 버틸 6개월 여유 없이 한 번에 다 바꾸는 건 부담이 커요."}`
    ],
    topPicks: hedgedPicks.map((e) => ({
      careerId: e.career.id,
      title: e.career.title,
      reason: `위험을 버티는 힘 ${e.axisScores.riskResilience}점(주의 지수 ${e.axisScores.rawRisk}점)으로 변수가 생겨도 가장 안전하게 버티고 회복할 수 있는 선택지예요.`
    })),
    cautions: [
      `아무리 1순위로 추천된 길이라도 3개월(90일) 안에 실제 반응이 나오지 않으면 2순위 안전 대안으로 방향을 바꿀 기준을 미리 정해두세요.`,
      `잘하는 강점만 믿고 약한 부분(${t.extraversion <= 35 ? "내 성과를 밖에 알리고 소통하는 일" : "세세한 마무리와 일정 챙기기"})을 놓치지 않도록 가볍게 보완해 두시면 훨씬 탄탄해요.`
    ],
    confidence: 88
  };

  return [
    psychologist,
    architect,
    headhunter,
    data_analyst,
    ai_futurist,
    monetization,
    org_culture,
    energy_coach,
    devils_advocate
  ];
}
