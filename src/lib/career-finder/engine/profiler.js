// 5-Layer Personality Profiler, Contradiction Detector & Korean Free-Text Theme Extractor

import {
  TRAIT_DEFINITIONS,
  TRAIT_KEYS,
  SJ_SCENARIOS,
  SJ_SCENARIO_MAP,
  ENERGY_RECHARGE_OPTIONS,
  ENERGY_DRAIN_OPTIONS
} from "../schema/profiling.js";

const RECHARGE_LABEL_MAP = Object.fromEntries(ENERGY_RECHARGE_OPTIONS.map((o) => [o.id, o.label]));
const DRAIN_LABEL_MAP = Object.fromEntries(ENERGY_DRAIN_OPTIONS.map((o) => [o.id, o.label]));

export const WORK_STYLE_LABELS = {
  autonomous_builder: "혼자 힘으로 직접 만들어 해결하기",
  systems_architect: "체계와 구조를 깔끔하게 설계하기",
  strategic_analyst: "근거와 숫자로 차근차근 분석하기",
  consensus_leader: "사람들과 소통하며 설득하고 이끌기",
  revenue_driver: "기회를 포착해 수익과 성과 만들기",
  creative_explorer: "새로운 아이디어를 엮어 자유롭게 실험하기",
  crisis_fixer: "갑작스러운 문제를 정면으로 해결하기",
  human_caretaker: "사람 마음을 살피며 따뜻하게 돌보기",
  ai_orchestrator: "AI와 자동화를 똑똑하게 활용하기"
};

const FLOW_THEME_RULES = [
  {
    id: "flow_deep_tech",
    theme: "몰입선호: 시스템·아키텍처·기술 난제 해결",
    keywords: ["아키텍처", "시스템", "장애", "코드", "개발", "서버", "데이터", "자동화", "알고리즘", "디버깅", "성능", "파이프라인", "모델"],
    affinityKeywords: ["시스템", "아키텍처", "백엔드", "데이터", "자동화", "개발", "코드", "AI", "성능", "파이프라인"]
  },
  {
    id: "flow_persuasion_deal",
    theme: "몰입선호: 설득·협상·성과 및 비즈니스 성사",
    keywords: ["설득", "계약", "영업", "세일즈", "파트너", "목표", "매출", "성사", "협상", "투자", "리딩", "팀원", "사기", "발표", "피칭"],
    affinityKeywords: ["영업", "세일즈", "설득", "계약", "매출", "협상", "파트너", "리더", "경영", "투자"]
  },
  {
    id: "flow_creative_ip",
    theme: "몰입선호: 창작·브랜드·독립 IP 프로토타이핑",
    keywords: ["브랜드", "콘텐츠", "기획", "디자인", "융합", "창작", "팬덤", "프로토타입", "영상", "글쓰기", "스튜디오", "독립", "오리지널", "런칭", "출시"],
    affinityKeywords: ["크리에이티브", "브랜드", "콘텐츠", "디자인", "자율", "스튜디오", "IP", "프로토타입", "기획"]
  },
  {
    id: "flow_human_care",
    theme: "몰입선호: 사람 이해·코칭·상담 및 변화 지원",
    keywords: ["상담", "코칭", "멘토링", "공감", "사람", "심리", "교육", "강의", "피드백", "성장", "고객", "케어", "인터뷰"],
    affinityKeywords: ["심리", "상담", "코칭", "공감", "사람", "교육", "멘토링", "조직", "고객"]
  },
  {
    id: "flow_analytics_research",
    theme: "몰입선호: 정량 분석·인사이트·구조화 리서치",
    keywords: ["분석", "리서치", "통계", "지표", "대시보드", "인과", "가설", "실험", "보고서", "원인", "추적", "재무", "손익"],
    affinityKeywords: ["분석", "리서치", "지표", "실험", "통계", "데이터", "재무", "전략"]
  }
];

const AVOID_THEME_RULES = [
  {
    id: "avoid_sales_politics",
    theme: "기피신호: 과장 영업·사내 정치·의례적 보고",
    keywords: ["영업", "과장", "정치", "사내 정치", "의례적", "회의", "결재", "눈치", "발표 압박", "접대", "콜드콜"],
    penaltyKeywords: ["영업", "세일즈", "네트워킹", "정치", "협상", "발표"],
    avoidLabel: "과장 영업·사내 정치·비생산적 보고 중심 직무"
  },
  {
    id: "avoid_micromanage_bureaucracy",
    theme: "기피신호: 엄격한 통제·관료주의·반복 서류 실무",
    keywords: ["통제", "출퇴근", "관료주의", "반복", "서류", "규격화", "마이크로매니징", "위계", "지시만", "결재 라인", "단순 작업"],
    penaltyKeywords: ["체계", "매뉴얼", "법", "규칙", "컴플라이언스", "결산", "운영"],
    avoidLabel: "상명하복·경직된 결재·반복 규격화 행정 환경"
  },
  {
    id: "avoid_isolation_monotony",
    theme: "기피신호: 사람 단절·고립된 단순 반복 작업",
    keywords: ["단절", "혼자", "고립", "단순 수치", "입력만", "폐쇄", "침묵", "반응 없는"],
    penaltyKeywords: ["단독", "보안", "추적", "백엔드", "로그", "침투"],
    avoidLabel: "대인 교류·즉각 피드백이 차단된 고립형 단순 실무"
  },
  {
    id: "avoid_chaos_instability",
    theme: "기피신호: 무질서·목표 불명확·수입 불안정",
    keywords: ["불안정", "주먹구구", "모호", "방향 없는", "변동성"],
    penaltyKeywords: ["초기", "변동", "불확실"],
    avoidLabel: "목표·수익 기반이 부재한 무질서·고변동 환경"
  },
  {
    id: "avoid_overtime_oncall",
    theme: "기피신호: 잦은 야근·온콜·개인 시간 붕괴",
    keywords: ["야근", "온콜", "주말 출근", "밤샘", "개인 시간", "납기 압박", "갈아넣", "체력 소모"],
    penaltyKeywords: ["온콜", "장애 대응", "야근", "야간", "납기 압박", "돌발 업무", "마감 야근"],
    avoidLabel: "잦은 야근·긴급 온콜·개인 시간이 무너지는 고강도 환경"
  }
];

const CONSTRAINT_RULES = [
  {
    id: "constraint_remote_focus",
    theme: "현실제약: 원격·조용한 집중 근무 환경 선호",
    keywords: ["원격", "재택", "조용", "집중", "지방", "대전", "출퇴근 없이"]
  },
  {
    id: "constraint_cashflow_floor",
    theme: "현실제약: 안정적 현금흐름·고정 수입 하한선 필요",
    keywords: ["현금흐름", "고정비", "생활비", "안정", "월급", "고정 수입", "대출", "가족", "부양"]
  },
  {
    id: "constraint_no_overtime",
    theme: "현실제약: 정시 퇴근·무야근·가족 돌봄 가능 리듬 필수",
    keywords: ["야근 없", "야근이 없", "무야근", "정시 퇴근", "칼퇴", "가족 돌봄", "돌봄", "육아", "개인 시간", "주 40"]
  },
  {
    id: "constraint_autonomy_time",
    theme: "현실제약: 시간·장소 자율성 및 지속 가능한 리듬",
    keywords: ["자율", "워라밸", "주 50", "리듬", "유연"]
  },
  {
    id: "constraint_upside_equity",
    theme: "현실제약: 성과 연동 보상·지분·독립 IP 확보 지향",
    keywords: ["인센티브", "성과", "지분", "스톡옵션", "독립", "IP", "브랜드", "스튜디오", "창업"]
  }
];

function clampInt(val, min = 0, max = 100) {
  return Math.max(min, Math.min(max, Math.round(val)));
}

function extractRuleMatches(text, rules) {
  const lower = (text || "").toLowerCase();
  const matched = [];
  for (const rule of rules) {
    const hits = rule.keywords.filter((kw) => lower.includes(kw.toLowerCase()));
    if (hits.length > 0) {
      matched.push({ ...rule, hits });
    }
  }
  return matched;
}

export function buildProfilerContext(profile) {
  const { traits, situationalChoices, energy, tradeoffs, narrative } = profile;

  // 1. Aggregate SJ deltas, workStyleSignals, riskSignals
  const rawDeltas = Object.fromEntries(TRAIT_KEYS.map((k) => [k, 0]));
  const workStyleCounts = {};
  const riskCounts = { low: 0, medium: 0, high: 0 };
  const sjDetails = [];

  for (const scenario of SJ_SCENARIOS) {
    const choiceKey = situationalChoices[scenario.key];
    const option = scenario.options[choiceKey];
    sjDetails.push({
      scenarioKey: scenario.key,
      scenarioTitle: scenario.title,
      choice: choiceKey,
      option
    });

    for (const [traitKey, delta] of Object.entries(option.traitDeltas || {})) {
      if (traitKey in rawDeltas) {
        rawDeltas[traitKey] += delta;
      }
    }
    for (const ws of option.workStyleSignals || []) {
      workStyleCounts[ws] = (workStyleCounts[ws] || 0) + 1;
    }
    riskCounts[option.riskSignal] = (riskCounts[option.riskSignal] || 0) + 1;
  }

  // 2. Compute effectiveTraits (base + dampened SJ adjustment, clamped 0..100 int)
  const effectiveTraits = {};
  for (const key of TRAIT_KEYS) {
    const netShift = Math.max(-18, Math.min(18, Math.round(rawDeltas[key] * 0.5)));
    effectiveTraits[key] = clampInt(traits[key] + netShift, 0, 100);
  }

  // 3. Extract Korean free-text themes
  const flowMatches = extractRuleMatches(narrative.flowExperience, FLOW_THEME_RULES);
  const avoidMatches = extractRuleMatches(narrative.avoidanceWork, AVOID_THEME_RULES);
  const constraintMatches = extractRuleMatches(narrative.lifeConstraints, CONSTRAINT_RULES);

  const freeTextThemes = [];
  for (const m of flowMatches) freeTextThemes.push(m.theme);
  for (const m of avoidMatches) freeTextThemes.push(m.theme);
  for (const m of constraintMatches) freeTextThemes.push(m.theme);

  if (freeTextThemes.length === 0) {
    if (narrative.flowExperience.length >= 5) {
      freeTextThemes.push(`몰입서술 핵심: "${narrative.flowExperience.slice(0, 42)}${narrative.flowExperience.length > 42 ? "…" : ""}"`);
    }
    if (narrative.avoidanceWork.length >= 5) {
      freeTextThemes.push(`기피서술 핵심: "${narrative.avoidanceWork.slice(0, 42)}${narrative.avoidanceWork.length > 42 ? "…" : ""}"`);
    }
  }

  // 4. Dominant signals
  const sortedWorkStyles = Object.entries(workStyleCounts)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

  const dominantSignals = [];
  // Top 3 pronounced trait poles (distance from 50)
  const pronouncedTraits = TRAIT_DEFINITIONS
    .map((def) => ({
      def,
      val: effectiveTraits[def.key],
      dist: Math.abs(effectiveTraits[def.key] - 50)
    }))
    .sort((a, b) => b.dist - a.dist)
    .slice(0, 3);

  for (const item of pronouncedTraits) {
    const pole = item.val >= 50 ? item.def.highLabel : item.def.lowLabel;
    dominantSignals.push(`${item.def.label}: ${pole} (${item.val}/100)`);
  }

  if (sortedWorkStyles.length > 0) {
    const topWsLabels = sortedWorkStyles.slice(0, 2).map(([ws, cnt]) => `${WORK_STYLE_LABELS[ws] || ws}(${cnt}회)`);
    dominantSignals.push(`상황별 행동 스타일: ${topWsLabels.join(", ")}`);
  }

  const rechargeNames = energy.recharge.slice(0, 2).map((id) => RECHARGE_LABEL_MAP[id]).filter(Boolean);
  const drainNames = energy.drain.slice(0, 2).map((id) => DRAIN_LABEL_MAP[id]).filter(Boolean);
  if (rechargeNames.length > 0) {
    dominantSignals.push(`힘이 나는 순간: ${rechargeNames.join(" / ")}`);
  }
  if (drainNames.length > 0) {
    dominantSignals.push(`금방 지치는 순간: ${drainNames.join(" / ")}`);
  }

  // 5. Contradiction & psychological tension detection
  const contradictions = [];
  const rechargeSet = new Set(energy.recharge);
  const drainSet = new Set(energy.drain);

  if (effectiveTraits.riskTolerance >= 62 && tradeoffs.stabilityVsUpside <= 38) {
    contradictions.push(
      `[도전하고 싶은 마음과 안정 사이의 고민] 새로운 도전을 즐기는 편(${effectiveTraits.riskTolerance}점)이시지만, 한편으로는 마음 편한 안정성(안정 vs 성장 ${tradeoffs.stabilityVsUpside}점)도 중요하게 생각하세요. 그래서 기본 안전망을 지켜두고 새 시도를 해보는 방식이 가장 편해요.`
    );
  } else if (effectiveTraits.riskTolerance <= 40 && tradeoffs.stabilityVsUpside >= 66) {
    contradictions.push(
      `[안정 성향과 큰 성장 욕심 사이의 고민] 평소엔 안전하고 확실한 길(${effectiveTraits.riskTolerance}점)이 편하시지만, 마음 한편에선 크게 성장하고 싶은 바람(${tradeoffs.stabilityVsUpside}점)도 크세요. 지금의 고정 수입을 지킨 채 작은 부업이나 새 프로젝트로 천천히 넓혀가는 게 좋아요.`
    );
  }

  const persuasionSJCount = (workStyleCounts.consensus_leader || 0) + (workStyleCounts.revenue_driver || 0);
  if (effectiveTraits.extraversion <= 36 && (persuasionSJCount >= 2 || rechargeSet.has("persuading_crowd") || rechargeSet.has("mentoring_leading"))) {
    contradictions.push(
      `[조용한 성격과 사람을 이끄는 역할 사이의 균형] 원래는 혼자 조용히 집중할 때(${effectiveTraits.extraversion}점) 편하지만, 사람을 설득하고 돕는 일에도 관심이 크세요. 많은 사람을 만나는 모임보다 한두 명과 깊게 소통하는 방식이 훨씬 덜 지쳐요.`
    );
  }

  if (effectiveTraits.extraversion >= 68 && effectiveTraits.executionVsPersuasion >= 68) {
    contradictions.push(
      `[소통도 좋고 직접 만들기도 좋은 성향] 사람들과 어울리는 것(${effectiveTraits.extraversion}점)도 좋아하시지만, 직접 내 손으로 결과물을 만드는 것(${effectiveTraits.executionVsPersuasion}점)도 즐거워하세요. 혼자 숨어 일하기보다 팀과 활기차게 소통하며 함께 만드는 자리가 딱 맞아요.`
    );
  }

  if (effectiveTraits.structurePreference <= 35 && tradeoffs.compVsAutonomy <= 35) {
    contradictions.push(
      `[자유로움과 높은 수입 사이의 균형] 자유롭고 유연한 분위기(계획 선호 ${effectiveTraits.structurePreference}점)를 좋아하면서도 높은 수입(수입 vs 자유 ${tradeoffs.compVsAutonomy}점)을 원하세요. 깐깐한 간섭 없이 성과로 보상받는 환경을 찾으시는 게 중요해요.`
    );
  }

  if (drainSet.has("unstable_income") && (effectiveTraits.riskTolerance >= 65 || tradeoffs.stabilityVsUpside >= 65)) {
    contradictions.push(
      `[도전 욕구와 수입 불안 사이의 고민] 큰 도전을 해보고 싶지만 '수입이 들쭉날쭉한 불안감'에는 쉽게 지치는 편이세요. 독립이나 새로운 일을 시작할 때는 최소 6~12개월 생활비 여유를 먼저 마련해 두시면 마음이 훨씬 편해져요.`
    );
  }

  if (effectiveTraits.craftDepthVsBreadth >= 68 && tradeoffs.depthVsInfluence >= 68) {
    contradictions.push(
      `[한 우물 깊이와 큰 영향력을 함께 원하는 마음] 한 분야를 깊게 파는 것(${effectiveTraits.craftDepthVsBreadth}점)도 좋고, 많은 사람에게 좋은 영향력을 주고 싶은 마음(${tradeoffs.depthVsInfluence}점)도 크세요. 평범한 관리직보다 전문 실력으로 인정받는 수석 전문가나 자문 역할이 잘 어울려요.`
    );
  }

  if (effectiveTraits.analyticalDepth >= 72 && effectiveTraits.empathyVsObjectivity >= 68) {
    contradictions.push(
      `[차분한 분석력과 따뜻한 공감을 모두 가진 강점] 논리적으로 따져보는 힘(${effectiveTraits.analyticalDepth}점)과 사람 마음을 살피는 따뜻함(${effectiveTraits.empathyVsObjectivity}점)이 함께 있으세요. 차갑기만 한 숫자 일이나 감정만 쓰는 일보다, 두 가지를 함께 쓰는 상담·연구·기획 분야에서 크게 빛나요.`
    );
  }

  if (rechargeSet.has("deep_solo_flow") && drainSet.has("isolated_no_feedback")) {
    contradictions.push(
      `[혼자 집중하고 싶지만 너무 외로운 건 싫은 마음] 방해 없이 혼자 집중할 때 힘이 나지만, 아무 반응 없이 오래 고립되면 또 지치세요. 혼자 집중하는 시간과 가볍게 의견을 나누는 시간이 골고루 섞인 환경이 가장 좋아요.`
    );
  }

  if (avoidMatches.some((m) => m.id === "avoid_sales_politics") && (effectiveTraits.executionVsPersuasion <= 35 || rechargeSet.has("persuading_crowd"))) {
    contradictions.push(
      `[억지 영업은 싫지만 진심 어린 설득은 잘하는 성향] 억지로 과장하거나 눈치 보는 영업은 꼭 피하고 싶지만, 원래 사람을 잘 설득하는 힘이 있으세요. 억지 판매가 아니라 전문 지식과 진심으로 신뢰를 얻는 상담·제휴 쪽이 훨씬 잘 맞아요.`
    );
  }

  // 6. Consistency Score (0..100)
  // Measure alignment between base traits and SJ implied direction, energy vs traits, tradeoffs vs traits
  let alignmentPoints = 92;

  // Base trait vs SJ directional alignment
  for (const key of TRAIT_KEYS) {
    const baseOffset = traits[key] - 50;
    const delta = rawDeltas[key];
    if (Math.abs(baseOffset) >= 20 && Math.abs(delta) >= 8) {
      if (Math.sign(baseOffset) !== Math.sign(delta)) {
        alignmentPoints -= 5;
      } else {
        alignmentPoints += 1;
      }
    }
  }

  // Energy vs traits
  if (effectiveTraits.extraversion <= 35 && rechargeSet.has("persuading_crowd")) alignmentPoints -= 6;
  if (effectiveTraits.extraversion >= 70 && drainSet.has("public_persuasion")) alignmentPoints -= 6;
  if (effectiveTraits.structurePreference <= 35 && drainSet.has("high_ambiguity_no_goal")) alignmentPoints -= 4;
  if (effectiveTraits.structurePreference >= 70 && drainSet.has("rigid_micromanagement")) alignmentPoints -= 3;

  // Tradeoff vs traits
  const riskDiff = Math.abs(effectiveTraits.riskTolerance - tradeoffs.stabilityVsUpside);
  if (riskDiff > 40) alignmentPoints -= Math.round((riskDiff - 40) * 0.25);

  const depthDiff = Math.abs((100 - effectiveTraits.craftDepthVsBreadth) - tradeoffs.depthVsInfluence);
  if (depthDiff > 55) alignmentPoints -= 4;

  // Subtract minor penalty for acute contradictions
  alignmentPoints -= Math.min(18, contradictions.length * 4);

  const consistencyScore = clampInt(alignmentPoints, 38, 98);

  const profilingSummary = {
    effectiveTraits,
    dominantSignals,
    contradictions,
    freeTextThemes,
    consistencyScore
  };

  return {
    profile,
    profilingSummary,
    rawDeltas,
    sjDetails,
    workStyleCounts,
    sortedWorkStyles,
    riskCounts,
    rechargeSet,
    drainSet,
    flowMatches,
    avoidMatches,
    constraintMatches
  };
}

export function analyzeProfile(profile) {
  return buildProfilerContext(profile).profilingSummary;
}
