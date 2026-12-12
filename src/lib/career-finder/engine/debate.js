// 3-Round Cross-Examination Debate Generator
// Conforms strictly to SPEC.md Section 2.3 invariants

import {
  AGENT_MAP,
  CANONICAL_DEBATE_ROUNDS,
  ENERGY_DRAIN_OPTIONS,
  ENERGY_RECHARGE_OPTIONS
} from "../schema/profiling.js";
import { quotedWithJosa, describeDrainGuardrail } from "./chair.js";

const DRAIN_LABEL_MAP = Object.fromEntries(ENERGY_DRAIN_OPTIONS.map((o) => [o.id, o.label]));
const RECHARGE_LABEL_MAP = Object.fromEntries(ENERGY_RECHARGE_OPTIONS.map((o) => [o.id, o.label]));

export function runCrossExaminationDebate(profilerCtx, scoredList, agentAnalyses) {
  const { profile, profilingSummary, drainSet, rechargeSet, constraintMatches } = profilerCtx;
  const t = profilingSummary.effectiveTraits;
  const top1 = scoredList[0];
  const top2 = scoredList[1];
  const hhAgent = agentAnalyses.find((a) => a.agentId === "headhunter");
  const monAgent = agentAnalyses.find((a) => a.agentId === "monetization");
  const hhPickId = hhAgent?.topPicks[0]?.careerId || top1.career.id;
  const hhCareerEntry = scoredList.find((e) => e.career.id === hhPickId) || top1;
  const hhPickTitle = hhCareerEntry.career.title;
  const monPickId = monAgent?.topPicks[0]?.careerId || top2.career.id;
  const monPickTitle = monAgent?.topPicks[0]?.title || top2.career.title;

  const topRecharge = [...rechargeSet].slice(0, 2).map((id) => RECHARGE_LABEL_MAP[id]).join(", ");
  const topDrain = [...drainSet].slice(0, 2).map((id) => DRAIN_LABEL_MAP[id]).join(", ");
  const guardrailDesc = describeDrainGuardrail(drainSet, constraintMatches);

  const hhPersonaClause =
    t.extraversion >= 65 || t.executionVsPersuasion <= 35
      ? "사람을 설득하고 이끄는 강점이 크실수록 시장에서 대우를 잘 해주는 핵심 자리를 먼저 잡으시면 훨씬 유리해요."
      : t.extraversion <= 42
      ? "조용히 혼자 깊이 집중하는 성향이실수록 시장에서 귀하게 대접받는 전문 분야에 먼저 자리 잡으시는 게 좋아요."
      : "소통과 실행의 균형이 좋으실수록 시장에서 높은 가치를 인정받는 핵심 분야에 먼저 자리 잡으시는 게 유리해요.";

  const r1Title = CANONICAL_DEBATE_ROUNDS[0].title;
  const r2Title = CANONICAL_DEBATE_ROUNDS[1].title;
  const r3Title = CANONICAL_DEBATE_ROUNDS[2].title;

  return [
    // Round 1: 높은 수입과 지치지 않는 즐거움 사이의 균형 (4 entries)
    {
      round: 1,
      roundTitle: r1Title,
      speakerId: "headhunter",
      speakerTitle: AGENT_MAP.headhunter.roleTitle,
      targetAgentId: "psychologist",
      targetCareerId: hhPickId,
      claimType: "argument",
      content: `한국 시장에서 사람을 찾는 수요와 수입 수준(${hhCareerEntry.career.marketReality.koreanSalaryBand})을 보면 '${hhPickTitle}' 쪽이 가장 확실하게 보상을 높일 수 있는 길이에요. ${hhPersonaClause}`
    },
    {
      round: 1,
      roundTitle: r1Title,
      speakerId: "energy_coach",
      speakerTitle: AGENT_MAP.energy_coach.roleTitle,
      targetAgentId: "headhunter",
      targetCareerId: hhPickId,
      claimType: "rebuttal",
      content: `조금 다른 의견도 드려볼게요. 가장 빨리 지치는 순간이 '${topDrain}'이시잖아요. 수입만 보고 매일 지치는 일을 하게 되면 반년 만에 번아웃이 올 수 있어요. 힘이 나는 순간(${topRecharge})을 지킬 수 있는 '${top1.career.title}'(오래가는 힘 ${top1.axisScores.sustainability}점) 조건을 먼저 챙겨야 해요.`
    },
    {
      round: 1,
      roundTitle: r1Title,
      speakerId: "monetization",
      speakerTitle: AGENT_MAP.monetization.roleTitle,
      targetAgentId: "energy_coach",
      targetCareerId: monPickId,
      claimType: "argument",
      content: `덜 지치는 것도 정말 중요하지만, 수입을 키울 기회도 놓치지 않으면 좋겠어요. 수입과 자유(${profile.tradeoffs.compVsAutonomy}점), 혼자 vs 팀(${profile.tradeoffs.soloOwnershipVsTeamScale}점) 성향을 살려서 '${monPickTitle}'처럼 적은 시간으로도 높은 가치를 만드는 방식을 함께 묶어보시면 몸도 편하고 수입도 같이 커져요.`
    },
    {
      round: 1,
      roundTitle: r1Title,
      speakerId: "psychologist",
      speakerTitle: AGENT_MAP.psychologist.roleTitle,
      targetAgentId: "monetization",
      targetCareerId: top1.career.id,
      claimType: "synthesis",
      content: `두 분 말씀이 다 맞아요. 결국 마음속 고민(${profilingSummary.contradictions[0] || "성향과 가치관의 미세한 균형"})을 잘 다독이면서, 돈과 즐거움 중 하나를 포기하는 게 아니라 '${top1.career.title}'처럼 내가 뿌듯함을 느낄수록 자연스럽게 수입도 따라오는 길을 고르는 게 가장 좋아요.`
    },

    // Round 2: AI 시대에도 오래가는 일과 나에게 맞는 분위기 (4 entries)
    {
      round: 2,
      roundTitle: r2Title,
      speakerId: "ai_futurist",
      speakerTitle: AGENT_MAP.ai_futurist.roleTitle,
      targetAgentId: "architect",
      targetCareerId: top1.career.id,
      claimType: "argument",
      content: `${quotedWithJosa(top1.career.title, "은/는")} AI에게 대체될 걱정(${top1.career.marketReality.aiAutomationRisk}/100)은 낮고, AI를 도구로 써서 성과를 키울 여지(${top1.career.marketReality.aiAugmentationUpside}/100)는 아주 커요. 앞으로 5년 뒤에도 흔들리지 않고 더 빛날 수 있는 든든한 분야예요.`
    },
    {
      round: 2,
      roundTitle: r2Title,
      speakerId: "data_analyst",
      speakerTitle: AGENT_MAP.data_analyst.roleTitle,
      targetAgentId: "ai_futurist",
      targetCareerId: top2.career.id,
      claimType: "argument",
      content: `점수로 확인해 봐도 같은 결론이에요. 8가지 성향(분석 깊이 ${t.analyticalDepth}점, 대인 에너지 ${t.extraversion}점, 직접 실행 ${t.executionVsPersuasion}점)과 답변 일관성(${profilingSummary.consistencyScore}/100)을 함께 보면 1순위 '${top1.career.title}'(${top1.weightedTotal}점)과 2순위 ${quotedWithJosa(top2.career.title, "이/가")} 가장 잘 어울려요.`
    },
    {
      round: 2,
      roundTitle: r2Title,
      speakerId: "org_culture",
      speakerTitle: AGENT_MAP.org_culture.roleTitle,
      targetAgentId: "data_analyst",
      targetCareerId: top1.career.id,
      claimType: "rebuttal",
      content: `점수가 높아도 일터 분위기를 꼭 살펴보셔야 해요. 피하고 싶다고 적어주신 내용과 대인 에너지(${t.extraversion}점)를 보면, 눈치 보고 결재가 복잡한 곳에서는 똑같은 '${top1.career.title}' 일이라도 금방 답답해지세요. 직업 이름보다 함께 일하는 분위기가 잘 맞는지 먼저 확인해 보세요.`
    },
    {
      round: 2,
      roundTitle: r2Title,
      speakerId: "architect",
      speakerTitle: AGENT_MAP.architect.roleTitle,
      targetAgentId: "org_culture",
      targetCareerId: top1.career.id,
      claimType: "synthesis",
      content: `좋은 지적이에요! 그래서 1순위 ${quotedWithJosa(top1.career.title, "을/를")} 중심으로 잡되, 강점이 비슷하게 이어지는 ${quotedWithJosa(top2.career.title, "을/를")} 든든한 2순위 대안으로 두시면 분위기가 안 맞을 때도 부담 없이 방향을 조정하실 수 있어요.`
    },

    // Round 3: 현실 점검 전문가의 솔직한 주의점과 안전장치 (4 entries)
    {
      round: 3,
      roundTitle: r3Title,
      speakerId: "devils_advocate",
      speakerTitle: AGENT_MAP.devils_advocate.roleTitle,
      targetAgentId: "headhunter",
      targetCareerId: top1.career.id,
      claimType: "rebuttal",
      content: `[솔직한 주의점 1 — 1순위 '${top1.career.title}'] 다들 좋다고 하시니 저는 조심할 점을 미리 짚어드릴게요. 이 일은 처음 시작할 때 넘어야 할 벽(${top1.career.marketReality.entryBarrier}/100)이 있고 '${top1.career.inherentRisks[0]}' 같은 어려움이 있어요. 또 '${top1.career.inherentRisks[1]}' 부분까지 겹치면(주의 지수 ${top1.axisScores.rawRisk}점) 중간에 지치기 쉬우니 꼭 대비하셔야 해요.`
    },
    {
      round: 3,
      roundTitle: r3Title,
      speakerId: "devils_advocate",
      speakerTitle: AGENT_MAP.devils_advocate.roleTitle,
      targetAgentId: "monetization",
      targetCareerId: top2.career.id,
      claimType: "rebuttal",
      content: `[솔직한 주의점 2 — 2순위 '${top2.career.title}'] 대안인 '${top2.career.title}'도 '${top2.career.inherentRisks[0]}' 같은 고민이 생길 수 있어요. 특히 평소 지치는 요소인 '${topDrain}' 상황이 초반에 자꾸 생기면 '내가 잘 가고 있나?' 하고 흔들릴 수 있으니 3개월 안에 작은 성과부터 확인해 보셔야 해요.`
    },
    {
      round: 3,
      roundTitle: r3Title,
      speakerId: "architect",
      speakerTitle: AGENT_MAP.architect.roleTitle,
      targetAgentId: "devils_advocate",
      targetCareerId: top1.career.id,
      claimType: "defense",
      content: `[안전한 해결 방법 1 — 작게 시험하며 시작하기] 꼭 필요한 말씀이에요. 그래서 한 번에 큰 모험을 하기보다, 첫 30일 동안 '${top1.career.roadmapSeed.day30[0]}'처럼 가볍게 하나를 만들어 보고, 90일 안에 주변 반응을 확인하며 안전하게 나아가도록 계획을 짰어요.`
    },
    {
      round: 3,
      roundTitle: r3Title,
      speakerId: "energy_coach",
      speakerTitle: AGENT_MAP.energy_coach.roleTitle,
      targetAgentId: "devils_advocate",
      targetCareerId: top1.career.id,
      claimType: "defense",
      content: `[안전한 해결 방법 2 — 지치지 않는 보호 장치] 생활비 안전선과 '${guardrailDesc}' 규칙을 실천 계획에 함께 넣어두었어요. 잘하는 일을 덜 지치는 방식으로 차근차근 해나가시면 걱정하신 실패 위험을 크게 줄일 수 있어요.`
    }
  ];
}
