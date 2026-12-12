// Chief Career Decision Chair (수석 커리어 의사결정 의장)
// 4-Axis Quantitative Scoring, Exact Integer Rounding, Verdict Synthesis & Structural Validator

import {
  AGENT_IDS,
  TRAIT_KEYS,
  TRADEOFF_KEYS,
  ENERGY_DRAIN_OPTIONS,
  ENERGY_RECHARGE_OPTIONS
} from "../schema/profiling.js";
import { CAREERS, CAREER_MAP } from "../data/careers.js";
import { WORK_STYLE_LABELS } from "./profiler.js";
import {
  buildCareerClusterRecommendations,
  buildClinicOperationStrategy,
  buildProactiveBriefing
} from "./clinicAdvisor.js";

export const DEFAULT_WEIGHTS = Object.freeze({
  fit: 0.35,
  profitability: 0.25,
  sustainability: 0.25,
  riskResilience: 0.15
});

const DRAIN_LABEL_MAP = Object.fromEntries(ENERGY_DRAIN_OPTIONS.map((o) => [o.id, o.label]));
const RECHARGE_LABEL_MAP = Object.fromEntries(ENERGY_RECHARGE_OPTIONS.map((o) => [o.id, o.label]));

export function clampInt(val, min = 0, max = 100) {
  return Math.max(min, Math.min(max, Math.round(val)));
}

const OVERTIME_RISK_MARKERS = ["온콜", "장애 대응", "야근", "납기 압박", "돌발 업무", "마감 야근", "야간"];

export function hasBatchim(phrase) {
  if (!phrase || typeof phrase !== "string") return false;
  let core = phrase.trim().replace(/['"’”」』\]\}]+$/g, "").trim();
  // Strip trailing parenthetical gloss like "(PM)", "(HRBP)", "(DevRel)" so particle attaches to Korean noun
  core = core.replace(/\s*\([^)]*\)\s*$/g, "").trim();
  if (!core) return false;

  const ch = core[core.length - 1];
  const code = ch.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) {
    return (code - 0xac00) % 28 !== 0;
  }
  if (/[0-9]/.test(ch)) {
    return ["0", "1", "3", "6", "7", "8"].includes(ch);
  }
  if (/[A-Za-z]/.test(ch)) {
    return ["L", "M", "N", "R", "l", "m", "n", "r"].includes(ch);
  }
  return false;
}

export function pickJosa(phrase, josaPair) {
  const batchim = hasBatchim(phrase);
  switch (josaPair) {
    case "을/를":
      return batchim ? "을" : "를";
    case "은/는":
      return batchim ? "은" : "는";
    case "이/가":
      return batchim ? "이" : "가";
    case "과/와":
      return batchim ? "과" : "와";
    default:
      return batchim ? "은" : "는";
  }
}

export function withJosa(phrase, josaPair) {
  return `${phrase}${pickJosa(phrase, josaPair)}`;
}

export function quotedWithJosa(phrase, josaPair) {
  return `'${phrase}'${pickJosa(phrase, josaPair)}`;
}

export function describeDrainGuardrail(drainSet, constraintMatches = []) {
  const hasIsolation = drainSet.has("isolated_no_feedback");
  const hasMeetingOrInterrupt = drainSet.has("meaningless_meetings") || drainSet.has("constant_interruptions");
  const hasMicromanage = drainSet.has("rigid_micromanagement");
  const hasIncome = drainSet.has("unstable_income") || constraintMatches.some((c) => c.id === "constraint_cashflow_floor");
  const hasNoOvertime = constraintMatches.some((c) => c.id === "constraint_no_overtime");
  const hasAmbiguity = drainSet.has("high_ambiguity_no_goal");

  const clauses = [];
  if (hasIsolation && !hasMeetingOrInterrupt) {
    clauses.push("자주 소통하고 바로 반응을 나누는 협업·즉각 피드백 분위기");
  } else if (hasIsolation && hasMeetingOrInterrupt) {
    clauses.push("혼자 집중하는 시간과 정기적인 1:1 대화가 균형 잡힌 방식");
  } else if (hasMeetingOrInterrupt) {
    clauses.push("방해 없이 조용히 집중할 수 있는 시간 보장");
  }

  if (hasNoOvertime) {
    clauses.push("야근과 긴급 호출 없는(무온콜/무야근) 정시 퇴근 규칙");
  } else if (hasIncome) {
    clauses.push("생활비 안전망을 지켜두고 천천히 넓혀가는 규칙");
  }

  if (hasMicromanage && !hasIsolation) {
    clauses.push("사소한 간섭 대신 결과로 믿고 맡기는 자유로운 분위기");
  } else if (hasAmbiguity && clauses.length < 2) {
    clauses.push("무엇을 잘한 것인지 기준을 미리 또렷하게 정해두는 약속");
  }

  if (clauses.length === 0) {
    return "집중할 시간과 편하게 쉬는 시간을 함께 지키는 생활 리듬";
  }
  return clauses.slice(0, 2).join(" 및 ");
}

export function computeWeightedTotal(axisScores, weights = DEFAULT_WEIGHTS) {
  const fit = clampInt(axisScores.fit);
  const profitability = clampInt(axisScores.profitability);
  const sustainability = clampInt(axisScores.sustainability);
  const riskResilience = clampInt(axisScores.riskResilience);
  return Math.round(
    weights.fit * fit +
      weights.profitability * profitability +
      weights.sustainability * sustainability +
      weights.riskResilience * riskResilience
  );
}

export function formatWeightedBreakdown(axisScores, weightedTotal, weights = DEFAULT_WEIGHTS) {
  const wFit = Math.round(weights.fit * 100);
  const wProf = Math.round(weights.profitability * 100);
  const wSust = Math.round(weights.sustainability * 100);
  const wRisk = Math.round(weights.riskResilience * 100);
  return `적합도 ${axisScores.fit}×${wFit}% + 수익성 ${axisScores.profitability}×${wProf}% + 지속성 ${axisScores.sustainability}×${wSust}% + 리스크방어력 ${axisScores.riskResilience}×${wRisk}% = ${weightedTotal}점`;
}

function parseSalaryUpperScore(salaryBand) {
  if (!salaryBand) return 65;
  if (salaryBand.includes("3억")) return 92;
  if (salaryBand.includes("2억")) return 90;
  if (salaryBand.includes("1.8억")) return 88;
  if (salaryBand.includes("1.7억")) return 86;
  if (salaryBand.includes("1.6억")) return 84;
  if (salaryBand.includes("1.5억")) return 82;
  if (salaryBand.includes("1.4억")) return 78;
  if (salaryBand.includes("1.3억")) return 75;
  if (salaryBand.includes("1.2억")) return 72;
  if (salaryBand.includes("1.1억")) return 68;
  if (salaryBand.includes("1.0억")) return 65;
  return 62;
}

function parseDemandScore(demandTrend) {
  if (!demandTrend) return 70;
  if (demandTrend.includes("폭발") || demandTrend.includes("급상승") || demandTrend.includes("매우 높음")) return 92;
  if (demandTrend.includes("높음") || demandTrend.includes("급성장") || demandTrend.includes("강세") || demandTrend.includes("확대")) return 82;
  if (demandTrend.includes("성장") || demandTrend.includes("증가") || demandTrend.includes("필수")) return 76;
  return 70;
}

/**
 * Scores all careers in the KB using the 4-axis quantitative model with exact integer rounding.
 * Sorted descending by weightedTotal, tie-broken by fit descending, then careerId ascending.
 */
export function scoreCareers(profilerCtx, weights = DEFAULT_WEIGHTS) {
  const {
    profile,
    profilingSummary,
    rechargeSet,
    drainSet,
    flowMatches,
    avoidMatches,
    constraintMatches
  } = profilerCtx;
  const { effectiveTraits } = profilingSummary;
  const { tradeoffs } = profile;

  const hasCashflowConstraint =
    drainSet.has("unstable_income") ||
    constraintMatches.some((c) => c.id === "constraint_cashflow_floor");
  const hasRemoteConstraint = constraintMatches.some((c) => c.id === "constraint_remote_focus");
  const hasNoOvertimeConstraint =
    avoidMatches.some((m) => m.id === "avoid_overtime_oncall") ||
    constraintMatches.some((c) => c.id === "constraint_no_overtime");
  const hasAutonomyConstraint =
    rechargeSet.has("autonomy_schedule") ||
    constraintMatches.some((c) => c.id === "constraint_autonomy_time");

  const scored = CAREERS.map((career) => {
    // 1. FIT (0..100)
    let traitSimWeightedSum = 0;
    let traitWeightSum = 0;
    for (const key of TRAIT_KEYS) {
      let imp = career.traitImportance[key] ?? 1.0;
      // Respect non-negotiable strong user poles (especially high empathy or strong objectivity)
      if (key === "empathyVsObjectivity" && (effectiveTraits[key] >= 72 || effectiveTraits[key] <= 28)) {
        imp = Math.max(imp, 1.65);
      } else if (effectiveTraits[key] >= 80 || effectiveTraits[key] <= 20) {
        imp = Math.max(imp, 1.45);
      }
      const diff = Math.abs(effectiveTraits[key] - career.idealProfile[key]);
      const sim = Math.max(0, 100 - diff * 1.25);
      traitSimWeightedSum += sim * imp;
      traitWeightSum += imp;
    }
    const traitFit = traitWeightSum > 0 ? traitSimWeightedSum / traitWeightSum : 50;

    let valueSimSum = 0;
    for (const key of TRADEOFF_KEYS) {
      const vDiff = Math.abs(tradeoffs[key] - career.valueAlignment[key]);
      valueSimSum += Math.max(0, 100 - vDiff * 1.05);
    }
    const valueFit = valueSimSum / TRADEOFF_KEYS.length;

    // Environment fit
    const socialDiff = Math.abs(effectiveTraits.extraversion - career.workEnvironment.socialLoad);
    const socialFit = Math.max(0, 100 - socialDiff * 1.15);
    const desiredAutonomy = 100 - effectiveTraits.structurePreference;
    const autoDiff = Math.abs(desiredAutonomy - career.workEnvironment.autonomyLevel);
    const autoFit = Math.max(0, 100 - autoDiff * 0.9);
    const envFit = 0.6 * socialFit + 0.4 * autoFit;

    // Narrative affinity & avoidance penalty (include inherentRisks for overtime/hazard detection)
    const careerBlob = `${career.title} ${career.cluster} ${career.summary} ${(career.keywords || []).join(" ")}`.toLowerCase();
    const careerRiskBlob = `${careerBlob} ${(career.inherentRisks || []).join(" ")}`.toLowerCase();
    const hasOvertimeRisk = OVERTIME_RISK_MARKERS.some((kw) => careerRiskBlob.includes(kw));

    let narrativeDelta = 0;
    let flowHitCount = 0;
    for (const fm of flowMatches) {
      const overlap = fm.affinityKeywords.filter((kw) => careerBlob.includes(kw.toLowerCase())).length;
      if (overlap > 0) {
        flowHitCount += overlap;
      }
    }
    narrativeDelta += Math.min(8, flowHitCount * 2.5);

    let avoidHitCount = 0;
    for (const am of avoidMatches) {
      const overlap = am.penaltyKeywords.filter((kw) => careerRiskBlob.includes(kw.toLowerCase())).length;
      if (overlap > 0) {
        avoidHitCount += overlap;
      }
    }
    narrativeDelta -= Math.min(18, avoidHitCount * 5);

    if (hasNoOvertimeConstraint && hasOvertimeRisk) {
      narrativeDelta -= 12;
    } else if (hasNoOvertimeConstraint && !hasOvertimeRisk && career.workEnvironment.ambiguityLoad <= 56) {
      narrativeDelta += 4;
    }

    // Recharge / Drain fit modifier inside fit
    const rechargeHits = career.energyMatch.preferredRecharge.filter((id) => rechargeSet.has(id));
    const drainHits = career.energyMatch.highRiskDrains.filter((id) => drainSet.has(id));
    narrativeDelta += Math.min(6, rechargeHits.length * 2.5);
    narrativeDelta -= Math.min(14, drainHits.length * 5);

    const empathyMismatch = Math.abs(effectiveTraits.empathyVsObjectivity - career.idealProfile.empathyVsObjectivity);
    const empathyFitPenalty = empathyMismatch >= 50 ? Math.min(12, Math.round((empathyMismatch - 40) * 0.3)) : 0;

    const rawFit = 0.56 * traitFit + 0.24 * valueFit + 0.20 * envFit + narrativeDelta - empathyFitPenalty;

    // 2. PROFITABILITY (0..100)
    const salaryScore = parseSalaryUpperScore(career.marketReality.koreanSalaryBand);
    const demandScore = parseDemandScore(career.marketReality.demandTrend);
    let rawProfitability =
      0.28 * career.marketReality.scarcity +
      0.28 * career.marketReality.aiAugmentationUpside +
      0.22 * demandScore +
      0.22 * salaryScore;

    // Calibrate slightly for user's market vs meaning / comp vs autonomy
    if (tradeoffs.meaningVsMarket >= 68 && salaryScore >= 80) {
      rawProfitability += 3;
    }
    if (tradeoffs.compVsAutonomy >= 80 && career.workEnvironment.autonomyLevel >= 85) {
      rawProfitability += 3;
    }

    // 3. SUSTAINABILITY (0..100)
    let rawSustainability = 70;
    rawSustainability += Math.min(16, rechargeHits.length * 6);
    rawSustainability -= Math.min(26, drainHits.length * 10);
    if (socialDiff > 32) {
      rawSustainability -= Math.min(16, Math.round((socialDiff - 32) * 0.4));
    } else {
      rawSustainability += 4;
    }
    if (drainSet.has("rigid_micromanagement") && career.workEnvironment.autonomyLevel < 62) {
      rawSustainability -= 10;
    }
    if (hasNoOvertimeConstraint && hasOvertimeRisk) {
      rawSustainability -= 22;
    } else if (hasNoOvertimeConstraint && !hasOvertimeRisk && career.workEnvironment.ambiguityLoad <= 56) {
      rawSustainability += 4;
    }
    if (hasAutonomyConstraint && !hasOvertimeRisk && career.workEnvironment.scheduleFlexibility >= 78) {
      rawSustainability += 5;
    } else if (hasAutonomyConstraint && career.workEnvironment.scheduleFlexibility < 50) {
      rawSustainability -= 9;
    }
    if (hasRemoteConstraint && career.workEnvironment.scheduleFlexibility >= 75) {
      rawSustainability += 4;
    }
    rawSustainability += Math.round((100 - career.marketReality.aiAutomationRisk) * 0.08);
    rawSustainability -= Math.min(12, avoidHitCount * 4);

    // 4. RISK RESILIENCE (0..100), rawRisk = 100 - riskResilience
    let computedRawRisk = 14;
    computedRawRisk += Math.max(0, Math.round((career.marketReality.entryBarrier - 55) * 0.38));
    computedRawRisk += drainHits.length * 7;
    computedRawRisk += avoidHitCount * 6;
    computedRawRisk += Math.round(career.marketReality.aiAutomationRisk * 0.30);
    computedRawRisk += Math.min(10, profilingSummary.contradictions.length * 2.5);

    if (hasNoOvertimeConstraint && hasOvertimeRisk) {
      computedRawRisk += 18;
    }
    if (hasCashflowConstraint && career.workEnvironment.ambiguityLoad >= 72) {
      computedRawRisk += 14;
    }
    if (career.workEnvironment.ambiguityLoad >= 68 && effectiveTraits.riskTolerance < 45) {
      computedRawRisk += 12;
    } else if (effectiveTraits.riskTolerance >= 68 && career.workEnvironment.ambiguityLoad >= 55) {
      computedRawRisk -= 4;
    }
    if (effectiveTraits.analyticalDepth >= 80 && career.marketReality.entryBarrier >= 70) {
      computedRawRisk -= 5;
    }

    // Exact integer rounding FIRST per Section 2.4
    const fit = clampInt(rawFit, 0, 100);
    const profitability = clampInt(rawProfitability, 0, 100);
    const sustainability = clampInt(rawSustainability, 0, 100);
    const riskResilience = clampInt(100 - clampInt(computedRawRisk, 5, 95), 0, 100);
    const rawRisk = 100 - riskResilience;

    const axisScores = { fit, profitability, sustainability, riskResilience, rawRisk };
    const weightedTotal = computeWeightedTotal(axisScores, weights);
    const weightedBreakdown = formatWeightedBreakdown(axisScores, weightedTotal, weights);

    return {
      career,
      axisScores,
      weightedTotal,
      weightedBreakdown,
      diagnostics: {
        traitFit: Math.round(traitFit),
        valueFit: Math.round(valueFit),
        envFit: Math.round(envFit),
        rechargeHits,
        drainHits,
        flowHitCount,
        avoidHitCount
      }
    };
  });

  // Sort descending by weightedTotal, tie-break fit descending, then careerId ascending
  scored.sort(
    (a, b) =>
      b.weightedTotal - a.weightedTotal ||
      b.axisScores.fit - a.axisScores.fit ||
      a.career.id.localeCompare(b.career.id)
  );

  return scored.map((entry, idx) => ({
    ...entry,
    rank: idx + 1
  }));
}

function buildArchetypeTitle(profilingSummary, topCareer) {
  const t = profilingSummary.effectiveTraits;
  const parts = [];
  if (t.analyticalDepth >= 72) parts.push("꼼꼼한 분석");
  else if (t.convergentVsDivergent >= 72) parts.push("창의적 아이디어");
  else if (t.empathyVsObjectivity >= 70) parts.push("따뜻한 공감");
  else parts.push("균형 잡힌 전략");

  if (t.extraversion <= 35) parts.push("조용한 집중");
  else if (t.extraversion >= 70) parts.push("활발한 소통");
  else parts.push("유연한 소통");

  if (t.executionVsPersuasion >= 68) parts.push("직접 만드는 실행가");
  else if (t.executionVsPersuasion <= 35) parts.push("사람을 이끄는 리더");
  else if (t.craftDepthVsBreadth <= 32) parts.push("자유로운 다재다능형");
  else parts.push("체계적인 설계가");

  return `${parts.join(" · ")} (${topCareer.career.cluster})`;
}

function buildCoreStrengths(profilerCtx) {
  const { profilingSummary, sortedWorkStyles, rechargeSet } = profilerCtx;
  const t = profilingSummary.effectiveTraits;
  const strengths = [];

  if (t.analyticalDepth >= 70) {
    strengths.push(`차근차근 따져보는 분석력(${t.analyticalDepth}/100): 복잡한 문제도 원인을 끝까지 찾아내 깔끔하게 정리하는 힘이 아주 좋아요.`);
  }
  if (t.executionVsPersuasion >= 68) {
    strengths.push(`직접 만들어 내는 실행력(${t.executionVsPersuasion}/100): 말로만 끝내지 않고 실제로 돌아가는 결과물을 내 손으로 완성해 내세요.`);
  } else if (t.executionVsPersuasion <= 35) {
    strengths.push(`사람 마음을 움직이는 설득력(${100 - t.executionVsPersuasion}/100): 상대의 이야기를 잘 듣고 믿음을 쌓아 좋은 합의를 이끌어내는 힘이 커요.`);
  }
  if (t.convergentVsDivergent >= 70) {
    strengths.push(`새로운 아이디어를 엮는 창의력(${t.convergentVsDivergent}/100): 서로 다른 분야와 도구를 연결해 색다른 해결책을 잘 떠올리세요.`);
  }
  if (t.craftDepthVsBreadth >= 70) {
    strengths.push(`한 우물을 깊게 파는 장인 기질(${t.craftDepthVsBreadth}/100): 한 분야의 완성도를 남들이 쉽게 따라올 수 없을 만큼 깊게 끌어올리는 끈기가 있어요.`);
  } else if (t.craftDepthVsBreadth <= 32) {
    strengths.push(`여러 분야를 넓게 잇는 감각(${100 - t.craftDepthVsBreadth}/100): 기획·실행·소통을 두루 넘나들며 전체 그림을 잘 잡으세요.`);
  }
  if (t.empathyVsObjectivity >= 68) {
    strengths.push(`따뜻한 공감과 믿음(${t.empathyVsObjectivity}/100): 상대의 숨은 고민과 마음을 잘 읽어내 깊은 신뢰 관계를 만드세요.`);
  }
  if (sortedWorkStyles.length > 0) {
    const [topWs, cnt] = sortedWorkStyles[0];
    strengths.push(`자연스럽게 나오는 행동 스타일: 상황 질문에서 '${WORK_STYLE_LABELS[topWs] || topWs}' 방식을 ${cnt}번이나 일관되게 선택하셨어요.`);
  }
  if (rechargeSet.size > 0) {
    const labels = [...rechargeSet].slice(0, 2).map((id) => RECHARGE_LABEL_MAP[id]);
    strengths.push(`힘이 솟는 순간: '${labels.join(", ")}' 같은 시간이 주어지면 집중력과 성과가 확 올라가요.`);
  }

  return strengths.slice(0, 4);
}

function buildBlindSpots(profilerCtx, topScored) {
  const { profilingSummary, drainSet, profile } = profilerCtx;
  const t = profilingSummary.effectiveTraits;
  const spots = [];

  if (t.extraversion <= 35 && t.executionVsPersuasion >= 70) {
    spots.push("직접 완성도를 높이는 데 집중하다 보면, 내가 해낸 좋은 성과를 주변이나 고객에게 자연스럽게 알리는 일을 놓치기 쉬워요.");
  }
  if (t.extraversion >= 70 && t.executionVsPersuasion <= 35) {
    spots.push("사람을 이끌고 추진하는 속도가 빠른 만큼, 가끔은 세세한 마무리나 함께 일하는 분들의 피로도를 한 번 더 챙겨 보시면 좋아요.");
  }
  if (t.structurePreference <= 30) {
    spots.push("새롭게 시작하고 아이디어를 펼치는 건 정말 잘하시지만, 반복적인 서류 정리나 꼼꼼한 정산은 지루하게 느끼실 수 있어요.");
  }
  if (t.riskTolerance >= 70 && drainSet.has("unstable_income")) {
    spots.push("새로운 도전을 좋아하시면서도 수입이 들쭉날쭉하면 마음이 불안해지시니, 여유 자금을 먼저 챙겨두고 움직이시면 훨씬 든든해요.");
  }
  if (t.empathyVsObjectivity <= 32) {
    spots.push("사실과 효율을 정확하게 짚어내는 강점이 크지만, 감정이 예민한 자리에서는 조금만 부드럽게 말씀해 주시면 오해를 줄일 수 있어요.");
  }
  if (profile.tradeoffs.compVsAutonomy >= 80) {
    spots.push("자유롭게 혼자 일하는 방식을 택하면 마음은 편하지만, 고객을 모으고 홍보하는 일도 스스로 챙겨야 해서 보조 도구나 파트너가 있으면 좋아요.");
  }
  if (spots.length < 2) {
    spots.push(`1순위로 추천된 '${topScored.career.title}'도 처음 시작할 때 넘어야 할 벽(난이도 ${topScored.career.marketReality.entryBarrier}/100)이 있으니, 조급해하지 말고 차근차근 준비해 보세요.`);
  }

  return spots.slice(0, 4);
}

function buildDevilsAdvocateRisks(scoredEntry, profilerCtx) {
  const { career, axisScores, diagnostics } = scoredEntry;
  const { profile, drainSet, avoidMatches } = profilerCtx;
  const risks = [];

  // 1. Career inherent risk 1 (barrier / market reality)
  risks.push({
    riskType: "시작할 때 넘어야 할 벽",
    description: `${career.inherentRisks[0]} (시작 난이도 ${career.marketReality.entryBarrier}/100, AI 대체 걱정 ${career.marketReality.aiAutomationRisk}/100)`,
    mitigation: `처음 3개월 안에 '${career.roadmapSeed.day90[0]}'처럼 작더라도 눈에 보이는 결과물을 먼저 만들어 보시면 훨씬 수월하게 문턱을 넘으실 수 있어요.`
  });

  // 2. Career inherent risk 2 + personalized drain/burnout overlap
  const drainOverlapText =
    diagnostics.drainHits.length > 0
      ? ` 특히 평소 지치기 쉬운 '${diagnostics.drainHits.map((id) => DRAIN_LABEL_MAP[id]).join(", ")}' 상황이 겹치면 금방 피곤해질 수 있어요.`
      : "";
  const avoidText =
    avoidMatches.length > 0 && diagnostics.avoidHitCount > 0
      ? ` 피하고 싶다고 적어주신 요소와 조금 겹치는 부분이 있으니, 미리 내 역할의 선을 깔끔하게 정해두시는 게 좋아요.`
      : "";

  risks.push({
    riskType: "지치거나 안 맞을 수 있는 상황",
    description: `${career.inherentRisks[1] || "일이 한꺼번에 몰리면 체력이 빨리 떨어질 수 있어요."}${drainOverlapText}${avoidText}`,
    mitigation: `일주일 시간 중 하기 싫은 반복·조율 업무가 30%를 넘지 않도록 선을 긋고, 내 컨디션을 주기적으로 살펴보세요.`
  });

  // 3. Optional cashflow or AI risk if pertinent
  if (drainSet.has("unstable_income") && career.workEnvironment.ambiguityLoad >= 65) {
    risks.push({
      riskType: "수입 변동에 대한 마음 부담",
      description: `이 분야는 초반에 변수가 좀 있는 편(${career.workEnvironment.ambiguityLoad}/100)인데 수입이 불안정하면 쉽게 지치시니 안전장치가 꼭 필요해요.`,
      mitigation: "최소 6~12개월 생활비 여유를 마련해 두거나, 지금 본업을 유지하면서 작게 먼저 시험해 보신 뒤에 옮겨가세요."
    });
  } else if (profile.tradeoffs.compVsAutonomy >= 75 && career.workEnvironment.autonomyLevel < 65) {
    risks.push({
      riskType: "자유도가 줄어들 수 있는 답답함",
      description: `자유롭게 일하는 걸 아주 중요하게 생각하시는데(${profile.tradeoffs.compVsAutonomy}/100), 조직 안에서는 정해진 틀이 많아(자유도 ${career.workEnvironment.autonomyLevel}/100) 답답하게 느끼실 수 있어요.`,
      mitigation: "시작하기 전에 재택이나 유연근무가 가능한지, 내가 직접 결정할 수 있는 범위가 어디까지인지 꼭 먼저 확인해 보세요."
    });
  }

  return risks;
}

function buildAvoidList(scoredList, profilerCtx) {
  const { profile, profilingSummary, drainSet, avoidMatches } = profilerCtx;
  const t = profilingSummary.effectiveTraits;
  const avoidList = [];

  // 1. From bottom-scored careers (worst sustainability/fit)
  const worstCareers = [...scoredList]
    .sort((a, b) => a.weightedTotal - b.weightedTotal || a.axisScores.sustainability - b.axisScores.sustainability)
    .slice(0, 2);

  for (const worst of worstCareers) {
    const c = worst.career;
    const drainDesc =
      worst.diagnostics.drainHits.length > 0
        ? worst.diagnostics.drainHits.map((id) => DRAIN_LABEL_MAP[id]).join(", ")
        : `성향과 거리가 꽤 있어요 (성향 일치 ${worst.axisScores.fit}점, 오래가는 힘 ${worst.axisScores.sustainability}점)`;
    avoidList.push({
      careerOrEnvironment: `${c.title} (${c.cluster})`,
      mismatchMechanism: `이 일이 요구하는 사람 소통 강도(${c.workEnvironment.socialLoad})와 자유도(${c.workEnvironment.autonomyLevel})가 평소 성향(대인 에너지 ${t.extraversion}점, 직접 실행 ${t.executionVsPersuasion}점, 계획 선호 ${t.structurePreference}점)과 많이 달라서 금방 힘드실 수 있어요.`,
      burnoutTrigger: drainDesc,
      warningSign: "아침에 일 시작하기 전부터 이유 없이 하기 싫은 마음이 2주 넘게 이어지고, 잘 해내도 전혀 뿌듯하지 않을 때"
    });
  }

  // 2. From explicit user avoidanceWork & energy drains
  for (const am of avoidMatches) {
    if (avoidList.length >= 4) break;
    avoidList.push({
      careerOrEnvironment: am.avoidLabel,
      mismatchMechanism: `직접 피하고 싶다고 적어주신 '${am.hits.join(", ")}' 분위기가 매일 반복되는 곳이라, 수입이 높아도 오래 버티기 어려워요.`,
      burnoutTrigger: `피하고 싶은 업무 + 평소 지치는 요소(${[...drainSet].slice(0, 2).map((id) => DRAIN_LABEL_MAP[id]).join(", ")})가 한꺼번에 겹칠 때`,
      warningSign: "퇴근하고 쉬어도 피로가 안 풀리고, 사소한 연락이나 요청에도 짜증이 확 올라올 때"
    });
  }

  // 3. Ensure at least 3 entries tailored to user drains / constraints
  const fallbacks = [
    {
      condition: drainSet.has("public_persuasion") || t.extraversion <= 35,
      item: {
        careerOrEnvironment: "낯선 사람에게 계속 영업하고 감정 노동을 해야 하는 환경",
        mismatchMechanism: `조용히 집중할 때 힘이 나는 성향(${t.extraversion}점)이신데 계속 낯선 사람을 설득하고 발표해야 하면 배터리가 회복될 틈 없이 닳아버려요.`,
        burnoutTrigger: "낯선 사람 앞에서의 영업 압박과 쉴 틈 없이 이어지는 미팅",
        warningSign: "미팅이 하루에 2개만 넘어가도 진짜 중요한 일에 집중이 안 되고 저녁에 완전히 녹초가 될 때"
      }
    },
    {
      condition: drainSet.has("rigid_micromanagement") || t.structurePreference <= 35,
      item: {
        careerOrEnvironment: "결재 단계가 복잡하고 사소한 것까지 감시하는 딱딱한 분위기",
        mismatchMechanism: `자유롭고 유연하게 일할 때 빛나는 성향(계획 선호 ${t.structurePreference}점, 수입 vs 자유 ${profile.tradeoffs.compVsAutonomy}점)이 깐깐한 통제에 막히면 좋은 아이디어와 의욕이 뚝 떨어져요.`,
        burnoutTrigger: "결과보다 사소한 과정과 서류 형식을 일일이 간섭받을 때",
        warningSign: "스스로 더 잘해보려는 마음이 사라지고 '그냥 시키는 것만 하고 시간만 때우자'는 생각이 들 때"
      }
    },
    {
      condition: drainSet.has("isolated_no_feedback") || t.extraversion >= 68,
      item: {
        careerOrEnvironment: "사람과 대화나 반응 없이 혼자 외롭게 반복 작업만 하는 곳",
        mismatchMechanism: `사람들과 어울리며 힘을 얻는 성향(${t.extraversion}점)이신데 소통 없이 혼자만 일하면 의욕이 금방 식어버려요.`,
        burnoutTrigger: "아무 반응도 없이 혼자 단순 작업을 계속 반복해야 할 때",
        warningSign: "일하는 동안 자꾸 딴생각이 나고 '내가 여기서 뭘 하고 있지?' 하는 허전함이 커질 때"
      }
    },
    {
      condition: true,
      item: {
        careerOrEnvironment: "AI로 쉽게 대체되고 배울 점이 없는 단순 반복 업무",
        mismatchMechanism: "스스로 판단하거나 나만의 실력이 쌓이지 않고 똑같은 일만 되풀이하면 몇 년 뒤 경쟁력이 떨어져 마음이 불안해져요.",
        burnoutTrigger: "어제와 오늘이 똑같은 지루함과 미래에 대한 막연한 불안",
        warningSign: "1년 전이나 지금이나 하는 일이 똑같고, 새로 배운 게 하나도 없다고 느껴질 때"
      }
    }
  ];

  for (const fb of fallbacks) {
    if (avoidList.length >= 4) break;
    if (fb.condition && !avoidList.some((x) => x.careerOrEnvironment === fb.item.careerOrEnvironment)) {
      avoidList.push(fb.item);
    }
  }

  return avoidList.slice(0, 4);
}

function buildDebateResolution(debateRounds, topScored, profilerCtx) {
  const { profilingSummary, drainSet, constraintMatches } = profilerCtx;
  const top1 = topScored[0];
  const top2 = topScored[1];
  const drainNames = [...drainSet].slice(0, 2).map((id) => DRAIN_LABEL_MAP[id]).join(", ");
  const guardrail = describeDrainGuardrail(drainSet, constraintMatches);

  return [
    {
      issue: "높은 수입을 잡을지, 덜 지치는 일을 고를지",
      conflictingAgents: ["채용·시장 스카우터 & 수익·창업 전략가", "마음·성격 심리 전문가 & 에너지·몰입 코치"],
      chairDecision: `당장 돈만 많이 버는 길보다 오래 지치지 않고 잘할 수 있는(오래가는 힘 ${top1.axisScores.sustainability}점) ${quotedWithJosa(top1.career.title, "을/를")} 1순위로 정했어요. 대신 지치는 요인(${drainNames})을 막아주는 ${withJosa(guardrail, "을/를")} 꼭 함께 챙기시는 조건이에요.`
    },
    {
      issue: "AI 시대에도 안전할지, 일터 분위기가 잘 맞을지",
      conflictingAgents: ["AI·미래 직업 연구가 & 진로·경력 설계 전문가", "성향·행동 데이터 분석가 & 조직·사람 관계 전문가"],
      chairDecision: `답변 일관성(${profilingSummary.consistencyScore}/100)과 AI 시너지(${top1.career.marketReality.aiAugmentationUpside}/100)를 함께 살펴본 결과, ${quotedWithJosa(top1.career.title, "을/를")} 중심으로 두고 ${quotedWithJosa(top2.career.title, "을/를")} 든든한 2순위로 함께 챙겨두는 게 가장 안전하고 좋은 선택이에요.`
    },
    {
      issue: "현실 점검 전문가의 걱정: 시작할 때의 벽과 실패 대비",
      conflictingAgents: ["현실 점검 전문가 (악마의 대변인)", "진로 설계 · 에너지 코치 · 수익 전략가"],
      chairDecision: `시작할 때 넘어야 할 벽(${top1.career.marketReality.entryBarrier}/100)과 주의 지수(${top1.axisScores.rawRisk}점)를 솔직하게 반영했어요. 그래서 30일·90일·1년 실천 계획에 '작게 먼저 시험해 보기'와 '생활비·체력 안전장치'를 꼭 넣어두었답니다.`
    }
  ];
}

function getClusterRoadmapProfile(cluster) {
  switch (cluster) {
    case "설득·수익·리더십":
      return {
        d30Deliverable1: "내 강점과 제안을 쉽게 담은 소개서 1장 및 첫 미팅 대화 시나리오",
        d30Checkpoint1: "관심 분야의 담당자나 파트너 10명 이상과 가볍게 만나 솔직한 반응 듣기",
        d30Deliverable2: "관심 업종·고객 10곳 정리표와 내가 꼭 지킬 현실 조건표",
        d90Deliverable1: "매출·계약·제휴처럼 눈에 보이는 성과 사례 2건",
        d90Checkpoint1: "실제 고객이나 파트너 3명 이상에게 피드백을 받아 제안 다듬기",
        d90Deliverable2: "AI 조사·제안서 도우미 템플릿 + 든든한 2순위 대안 계획",
        d90Checkpoint2: "실제 계약·작은 제휴·합격 제안 등 실제 시장 반응 1건 이상 확인",
        y1Deliverable1: "대표 성과 포트폴리오와 믿고 연락할 수 있는 인맥 지도",
        y1Deliverable2: "신뢰 관계를 바탕으로 꾸준히 이어지는 자문·성과형 수익 구조",
        y1Checkpoint2: "한 곳에만 매이지 않는 든든한 평판과 여러 선택지 확보"
      };
    case "크리에이티브·미디어·독립 크리에이터":
      return {
        d30Deliverable1: "나만의 스타일 소개서와 작게 만들어 본 첫 작품·콘텐츠 1건",
        d30Checkpoint1: "내 리듬에 맞는 작업 시간 정하기 & 외부에 보여줄 첫 결과물 완성",
        d30Deliverable2: "내 콘텐츠를 좋아할 독자·고객 10명 반응 메모와 생활비 안전선 표",
        d90Deliverable1: "조회수·구독·유료 구매 등 실제 반응이 나온 작품 사례 2건",
        d90Checkpoint1: "초기 팬이나 첫 고객 3명 이상에게 솔직한 소감을 듣고 보완하기",
        d90Deliverable2: "AI로 제작 시간을 줄여주는 작업 틀 + 든든한 2순위 대안 계획",
        d90Checkpoint2: "첫 유료 의뢰·구독 수입·프로젝트 계약 등 실제 수익 반응 1건 이상 달성",
        y1Deliverable1: "내 이름이 담긴 대표 브랜드 작품집과 팬·고객 성장 기록",
        y1Deliverable2: "구독·정기 의뢰·디지털 상품이 함께 쌓이는 나만의 독립 수익원",
        y1Checkpoint2: "특정 플랫폼이나 한 고객에 흔들리지 않는 나만의 단단한 브랜드 확보"
      };
    case "휴먼케어·임상·HR·교육":
      return {
        d30Deliverable1: "상대를 이해하기 쉽게 돕는 상담·코칭·강의 안내서 1종",
        d30Checkpoint1: "마음 편히 준비할 시간 확보 & 첫 시범 안내서 완성",
        d30Deliverable2: "필요로 하는 기관·대상자 10곳 정리표와 감정 피로 예방 기준표",
        d90Deliverable1: "함께한 사람의 긍정적 변화와 만족도가 담긴 실제 사례 2건",
        d90Checkpoint1: "동료 전문가나 시범 참여자 3명 이상에게 따뜻한 피드백 받아 다듬기",
        d90Deliverable2: "AI로 서류·기록 시간을 줄이는 도우미 흐름 + 든든한 2순위 대안 계획",
        d90Checkpoint2: "정규 자리 제안·기관 강의·유료 상담 등 실제 반응 1건 이상 확인",
        y1Deliverable1: "나만의 전문 분야 사례집과 만족도·효과 정리 리포트",
        y1Deliverable2: "감정이 소진되지 않게 쉬는 습관 + 특화 프로그램·기업 자문 확장",
        y1Checkpoint2: "마음이 지치지 않는 주간 리듬과 여러 활동 기회 함께 지키기"
      };
    case "프로덕트·전략·리서치":
      return {
        d30Deliverable1: "핵심 문제를 알기 쉽게 정리한 기획서·아이디어 메모 1종",
        d30Checkpoint1: "일주일에 8시간 이상 방해 없이 생각할 시간 확보 & 첫 기획서 완성",
        d30Deliverable2: "관심 분야·자리 10곳 분석표와 내가 원하는 일터 조건표",
        d90Deliverable1: "고객 반응이나 성과가 좋아진 실제 프로젝트 사례 2건",
        d90Checkpoint1: "현업 기획자나 선배 3명 이상에게 보여주고 현실적인 조언 반영하기",
        d90Deliverable2: "AI로 조사와 시안 제작 속도를 높인 데모 + 든든한 2순위 대안 계획",
        d90Checkpoint2: "실제 면접·사내 채택·자문 요청 등 실제 시장 반응 1건 이상 확인",
        y1Deliverable1: "내가 주도해서 성과를 낸 대표 프로젝트 기록집",
        y1Deliverable2: "분야별 노하우 모음집과 자문·콘텐츠로 이어지는 지식 자산",
        y1Checkpoint2: "어디서나 믿고 찾는 기획·전략 전문가 평판과 여유로운 선택지 확보"
      };
    case "운영·재무·AI 네이티브 스페셜리스트":
      return {
        d30Deliverable1: "비용과 업무 흐름을 한눈에 보는 점검표 및 표준 매뉴얼 1종",
        d30Checkpoint1: "차분히 정리할 집중 시간 확보 & 바로 써볼 수 있는 초안 완성",
        d30Deliverable2: "관심 업종·기업 10곳 특징 정리표와 안정 근무 조건표",
        d90Deliverable1: "비용 절감·실수 감소·시간 단축 효과가 확인된 실제 적용 사례 2건",
        d90Checkpoint1: "현업 운영 담당자나 고객 3명 이상에게 써보게 하고 피드백 반영하기",
        d90Deliverable2: "AI·노코드 자동화 시범 도구 + 든든한 2순위 대안 계획",
        d90Checkpoint2: "정규 제안·시범 도입·관리 계약 등 실제 시장 반응 1건 이상 확인",
        y1Deliverable1: "누구나 따라 하기 쉬운 표준 운영·자동화 가이드와 성과 기록",
        y1Deliverable2: "다른 곳에도 바로 적용해 줄 수 있는 자동화 묶음·정기 자문 모델",
        y1Checkpoint2: "예측 가능한 편안한 근무 리듬과 든든한 전문 자문 수입 함께 확보"
      };
    default: // 테크·데이터 빌더
      return {
        d30Deliverable1: "핵심 구조를 정리한 설계 메모와 작게 돌아가는 시범 프로그램 1종",
        d30Checkpoint1: "일주일에 10시간 이상 조용히 집중할 시간 확보 & 시범 버전 완성",
        d30Deliverable2: "관심 기술 팀·자리 10곳 조건 분석표와 원하는 근무 환경 표",
        d90Deliverable1: "속도·정확도·비용이 실제로 좋아진 프로젝트 사례 2건",
        d90Checkpoint1: "선배 개발자나 기술 리더 3명 이상에게 리뷰를 받고 완성도 높이기",
        d90Deliverable2: "AI 자동화·점검 도구 시범 데모 + 든든한 2순위 대안 계획",
        d90Checkpoint2: "기술 면접 통과·합격 제안·시범 도입 등 실제 시장 반응 1건 이상 확인",
        y1Deliverable1: "실제 서비스로 안정적으로 돌아가는 대표 작품집과 성과 지표",
        y1Deliverable2: "공개 프로젝트·자동화 도구·기술 자문으로 꾸준히 쌓이는 자산",
        y1Checkpoint2: "한 회사에 매이지 않는 귀한 기술력과 여러 선택지 함께 확보"
      };
  }
}

function buildRoadmap(topEntry, secondEntry, profilerCtx) {
  const top = topEntry.career;
  const sec = secondEntry.career;
  const { constraintMatches, drainSet, avoidMatches } = profilerCtx;
  const hasCashflowFloor =
    drainSet.has("unstable_income") ||
    constraintMatches.some((c) => c.id === "constraint_cashflow_floor");
  const hasNoOvertime =
    avoidMatches.some((m) => m.id === "avoid_overtime_oncall") ||
    constraintMatches.some((c) => c.id === "constraint_no_overtime");
  const cp = getClusterRoadmapProfile(top.cluster);

  const day30 = [
    {
      phase: "1~30일",
      action: `[가볍게 첫걸음 떼기] ${top.roadmapSeed.day30[0]}`,
      deliverable: `${top.title} 기준 ${cp.d30Deliverable1}`,
      checkpoint: hasNoOvertime
        ? `정시 퇴근과 가족·개인 시간을 지키는 선에서 ${cp.d30Checkpoint1}`
        : cp.d30Checkpoint1
    },
    {
      phase: "1~30일",
      action: `[현실 조건과 강점 점검] ${top.roadmapSeed.day30[1] || `${withJosa(sec.title, "과/와")} 함께 겹치는 나의 강점을 가볍게 정리해 보세요.`}`,
      deliverable: cp.d30Deliverable2,
      checkpoint: hasCashflowFloor
        ? "마음 편히 준비할 최소 6개월 생활비 안전망과 고정 수입 기준 정하기"
        : "내 강점 3가지를 알기 쉽게 담은 1장짜리 소개서 완성하기"
    }
  ];

  const day90 = [
    {
      phase: "31~90일",
      action: `[작은 실전 사례 만들기] ${top.roadmapSeed.day90[0]}`,
      deliverable: cp.d90Deliverable1,
      checkpoint: cp.d90Checkpoint1
    },
    {
      phase: "31~90일",
      action: `[시장 반응 확인 & 안전장치 챙기기] ${top.roadmapSeed.day90[1]}`,
      deliverable: `${cp.d90Deliverable2} (든든한 2순위 대안: ${sec.title})`,
      checkpoint: cp.d90Checkpoint2
    }
  ];

  const year1 = [
    {
      phase: "3~12개월",
      action: `[안정적으로 자리 잡기] ${top.roadmapSeed.year1[0]}`,
      deliverable: `${top.title} ${cp.y1Deliverable1}`,
      checkpoint: hasNoOvertime
        ? "원하는 수입 수준에 안착하고 무야근·정시 퇴근 생활 리듬 꾸준히 지키기"
        : "원하는 수입 수준에 안착하고 지치지 않는 주간 컨디션 꾸준히 지키기"
    },
    {
      phase: "3~12개월",
      action: `[수익 넓히기 & AI 시대 강점 다지기] ${top.roadmapSeed.year1[1]}`,
      deliverable: cp.y1Deliverable2,
      checkpoint: cp.y1Checkpoint2
    }
  ];

  return {
    targetCareerTitle: top.title,
    day30,
    day90,
    year1
  };
}

export function buildChairVerdict(profilerCtx, scoredList, agentAnalyses, debateRounds, weights = DEFAULT_WEIGHTS) {
  const { profilingSummary, profile } = profilerCtx;
  const top4 = scoredList.slice(0, 4);
  const top1 = top4[0];
  const top2 = top4[1];

  const recommendations = top4.map((entry) => {
    const c = entry.career;
    const devilsAdvocateRisks = buildDevilsAdvocateRisks(entry, profilerCtx);

    const matchingAgents = agentAnalyses
      .filter((a) => a.topPicks.some((p) => p.careerId === c.id))
      .map((a) => a.roleTitle);

    const agentHighlights =
      matchingAgents.length > 0
        ? `${matchingAgents.slice(0, 4).join(", ")} 분들이 공통으로 추천해 주셨어요.`
        : `4가지 평가 기준 전체에서 ${c.cluster} 분야 중 가장 탄탄한 점수를 받았어요.`;

    const rechargeSummary =
      entry.diagnostics.rechargeHits.length > 0
        ? `힘이 나는 순간(${entry.diagnostics.rechargeHits.map((id) => RECHARGE_LABEL_MAP[id]).join(", ")})과 잘 맞아서`
        : "일하는 분위기가 잘 맞아서";

    const chairRationale = `${withJosa(c.title, "은/는")} 성향 일치 ${entry.axisScores.fit}점, 수입·성장 ${entry.axisScores.profitability}점, 오래가는 힘 ${entry.axisScores.sustainability}점, 위험 대비 ${entry.axisScores.riskResilience}점으로 종합 ${entry.weightedTotal}점(${entry.rank}위)이 나왔어요. ${rechargeSummary} 즐겁게 오래 일하면서도 한국 시장 대우(${c.marketReality.koreanSalaryBand})까지 잘 챙길 수 있는 균형 잡힌 길이에요.`;

    const entryStrategy = `먼저 '${c.roadmapSeed.day30[0]}'부터 가볍게 시작해 보시고, 3개월 안에 '${c.roadmapSeed.day90[0]}'처럼 작은 성공 사례를 하나 만들어 보세요.`;

    return {
      rank: entry.rank,
      careerId: c.id,
      title: c.title,
      cluster: c.cluster,
      axisScores: { ...entry.axisScores },
      weightedTotal: entry.weightedTotal,
      weightedBreakdown: entry.weightedBreakdown,
      chairRationale,
      agentHighlights,
      devilsAdvocateRisks,
      entryStrategy
    };
  });

  const personalitySummary = {
    effectiveTraits: { ...profilingSummary.effectiveTraits },
    archetypeTitle: buildArchetypeTitle(profilingSummary, top1),
    narrativeSynthesis: `답변해 주신 8가지 성향과 상황 선택(일관성 ${profilingSummary.consistencyScore}/100점)을 모아보니 '${buildArchetypeTitle(profilingSummary, top1)}' 유형에 가장 가까우세요. 특히 '${profilingSummary.dominantSignals.slice(0, 2).join(" / ")}' 특징이 뚜렷하고, 수입과 자유(${profile.tradeoffs.compVsAutonomy}점)·전문성과 영향력(${profile.tradeoffs.depthVsInfluence}점) 사이의 균형이 앞으로의 방향을 잘 잡아주고 있어요.`,
    coreStrengths: buildCoreStrengths(profilerCtx),
    blindSpots: buildBlindSpots(profilerCtx, top1),
    contradictions: [...profilingSummary.contradictions],
    consistencyScore: profilingSummary.consistencyScore
  };

  const debateResolution = buildDebateResolution(debateRounds, top4, profilerCtx);
  const avoidList = buildAvoidList(scoredList, profilerCtx);
  const roadmap = buildRoadmap(top1, top2, profilerCtx);
  const careerClusters = buildCareerClusterRecommendations(scoredList, profilerCtx);
  const clinicStrategy = buildClinicOperationStrategy(profilerCtx, scoredList, careerClusters);
  const proactiveBriefing = buildProactiveBriefing(profilerCtx, scoredList, careerClusters, clinicStrategy);

  const executiveVerdict =
    `9명의 전문가 의견을 하나로 모아 정리해 드릴게요. 지금 성향에 가장 잘 어울리는 1순위는 '${top1.career.title}'(종합 ${top1.weightedTotal}점)이고, 든든한 2순위 대안은 '${top2.career.title}'(종합 ${top2.weightedTotal}점)이에요. 유행만 따라가기보다 내가 덜 지치고 힘이 나는 방식에 AI 시너지(${top1.career.marketReality.aiAugmentationUpside}/100)를 더해, 처음 3개월 안에 작은 결과물부터 하나 만들어 보시는 게 가장 좋아요. 반대로 아래 '피하면 좋은 환경'에 나온 분위기는 수입이 높아도 과감히 피해 가시는 걸 추천해요.`;

  return {
    weights: { ...weights },
    personalitySummary,
    debateResolution,
    recommendations,
    careerClusters,
    clinicStrategy,
    proactiveBriefing,
    avoidList,
    roadmap,
    executiveVerdict
  };
}

/**
 * Validates any full analysis report (Local or Live LLM) against SPEC Section 2.3, 2.4, 2.5 invariants.
 * Returns { valid: boolean, errors: string[] }
 */
export function validateReportStructure(report) {
  const errors = [];
  if (!report || typeof report !== "object") {
    return { valid: false, errors: ["리포트가 객체가 아닙니다."] };
  }

  const { profilingSummary, agentAnalyses, debateRounds, chairVerdict } = report;

  if (!profilingSummary || typeof profilingSummary !== "object") {
    errors.push("profilingSummary가 누락되었습니다.");
  } else {
    for (const k of TRAIT_KEYS) {
      const v = profilingSummary.effectiveTraits?.[k];
      if (!Number.isInteger(v) || v < 0 || v > 100) {
        errors.push(`profilingSummary.effectiveTraits.${k} 값이 0..100 정수가 아닙니다.`);
      }
    }
    if (!Array.isArray(profilingSummary.contradictions)) {
      errors.push("profilingSummary.contradictions는 배열이어야 합니다.");
    }
    if (!Number.isInteger(profilingSummary.consistencyScore)) {
      errors.push("profilingSummary.consistencyScore는 정수여야 합니다.");
    }
  }

  // Validate 9 agents
  const canonicalAgentSet = new Set(AGENT_IDS);
  if (!Array.isArray(agentAnalyses) || agentAnalyses.length !== 9) {
    errors.push(`agentAnalyses는 9명이어야 합니다 (현재 ${Array.isArray(agentAnalyses) ? agentAnalyses.length : 0}명).`);
  } else {
    const seenAgents = new Set();
    for (const a of agentAnalyses) {
      if (!canonicalAgentSet.has(a.agentId)) {
        errors.push(`알 수 없는 agentId: ${a.agentId}`);
      } else {
        seenAgents.add(a.agentId);
      }
      if (!a.stanceSummary || typeof a.stanceSummary !== "string") {
        errors.push(`${a.agentId}: stanceSummary 누락`);
      }
      if (!Array.isArray(a.keyFindings) || a.keyFindings.length < 1) {
        errors.push(`${a.agentId}: keyFindings 최소 1개 필요`);
      }
      if (!Array.isArray(a.topPicks) || a.topPicks.length < 1) {
        errors.push(`${a.agentId}: topPicks 최소 1개 필요`);
      } else {
        for (const p of a.topPicks) {
          if (!CAREER_MAP[p.careerId]) {
            errors.push(`${a.agentId}: 존재하지 않는 careerId '${p.careerId}'`);
          }
        }
      }
      if (!Array.isArray(a.cautions) || a.cautions.length < 1) {
        errors.push(`${a.agentId}: cautions 최소 1개 필요`);
      }
    }
    if (seenAgents.size !== 9) {
      errors.push("9명의 고유 에이전트 ID가 모두 포함되지 않았습니다.");
    }
  }

  // Validate debateRounds
  const validClaimTypes = new Set(["argument", "rebuttal", "defense", "synthesis"]);
  if (!Array.isArray(debateRounds) || debateRounds.length < 3) {
    errors.push("debateRounds는 최소 3개 이상의 발언이 필요합니다.");
  } else {
    const roundsPresent = new Set();
    let hasRound3DevilsAdvocate = false;
    for (const d of debateRounds) {
      roundsPresent.add(d.round);
      if (d.round === 3 && d.speakerId === "devils_advocate") {
        hasRound3DevilsAdvocate = true;
      }
      if (!validClaimTypes.has(d.claimType)) {
        errors.push(`debateRounds 잘못된 claimType: ${d.claimType}`);
      }
      if (d.targetAgentId !== null && !canonicalAgentSet.has(d.targetAgentId)) {
        errors.push(`debateRounds 잘못된 targetAgentId: ${d.targetAgentId}`);
      }
      if (d.targetCareerId !== null && !CAREER_MAP[d.targetCareerId]) {
        errors.push(`debateRounds 존재하지 않는 targetCareerId: ${d.targetCareerId}`);
      }
      if (!d.content || typeof d.content !== "string") {
        errors.push("debateRounds 발언 content 누락");
      }
    }
    if (!roundsPresent.has(1) || !roundsPresent.has(2) || !roundsPresent.has(3)) {
      errors.push("debateRounds에는 라운드 1, 2, 3이 모두 포함되어야 합니다.");
    }
    if (!hasRound3DevilsAdvocate) {
      errors.push("debateRounds 라운드 3에는 반드시 devils_advocate 발언이 포함되어야 합니다.");
    }
  }

  // Validate chairVerdict
  if (!chairVerdict || typeof chairVerdict !== "object") {
    errors.push("chairVerdict가 누락되었습니다.");
  } else {
    const ps = chairVerdict.personalitySummary;
    if (!ps || typeof ps !== "object") {
      errors.push("chairVerdict.personalitySummary 누락");
    } else if (profilingSummary) {
      for (const k of TRAIT_KEYS) {
        if (ps.effectiveTraits?.[k] !== profilingSummary.effectiveTraits?.[k]) {
          errors.push(`personalitySummary.effectiveTraits.${k}가 profilingSummary와 불일치합니다.`);
        }
      }
      if (ps.consistencyScore !== profilingSummary.consistencyScore) {
        errors.push("personalitySummary.consistencyScore가 profilingSummary와 불일치합니다.");
      }
      if (JSON.stringify(ps.contradictions) !== JSON.stringify(profilingSummary.contradictions)) {
        errors.push("personalitySummary.contradictions가 profilingSummary와 불일치합니다.");
      }
    }

    const recs = chairVerdict.recommendations;
    if (!Array.isArray(recs) || recs.length < 3 || recs.length > 5) {
      errors.push("chairVerdict.recommendations는 3~5개여야 합니다.");
    } else {
      for (let i = 0; i < recs.length; i++) {
        const r = recs[i];
        if (r.rank !== i + 1) {
          errors.push(`recommendation rank 불일치: 기대 ${i + 1}, 실제 ${r.rank}`);
        }
        if (!CAREER_MAP[r.careerId]) {
          errors.push(`recommendation 존재하지 않는 careerId: ${r.careerId}`);
        }
        const ax = r.axisScores;
        if (!ax) {
          errors.push(`recommendation[${i}] axisScores 누락`);
        } else {
          for (const axisKey of ["fit", "profitability", "sustainability", "riskResilience"]) {
            if (!Number.isInteger(ax[axisKey]) || ax[axisKey] < 0 || ax[axisKey] > 100) {
              errors.push(`recommendation[${i}].axisScores.${axisKey}는 0..100 정수여야 합니다.`);
            }
          }
          if (ax.rawRisk !== 100 - ax.riskResilience) {
            errors.push(`recommendation[${i}].axisScores.rawRisk !== 100 - riskResilience`);
          }
          const expectedTotal = computeWeightedTotal(ax, chairVerdict.weights || DEFAULT_WEIGHTS);
          if (r.weightedTotal !== expectedTotal) {
            errors.push(`recommendation[${i}].weightedTotal(${r.weightedTotal}) !== ${expectedTotal}`);
          }
        }
        if (!Array.isArray(r.devilsAdvocateRisks) || r.devilsAdvocateRisks.length < 2) {
          errors.push(`recommendation[${i}].devilsAdvocateRisks는 최소 2개 이상이어야 합니다.`);
        }
        if (i > 0 && recs[i - 1].weightedTotal < r.weightedTotal) {
          errors.push("recommendations가 weightedTotal 내림차순으로 정렬되지 않았습니다.");
        }
      }
    }

    if (!Array.isArray(chairVerdict.avoidList) || chairVerdict.avoidList.length < 3) {
      errors.push("chairVerdict.avoidList는 최소 3개 이상이어야 합니다.");
    }

    const rm = chairVerdict.roadmap;
    if (
      !rm ||
      !Array.isArray(rm.day30) || rm.day30.length < 2 ||
      !Array.isArray(rm.day90) || rm.day90.length < 2 ||
      !Array.isArray(rm.year1) || rm.year1.length < 2
    ) {
      errors.push("chairVerdict.roadmap은 30일/90일/1년 각 최소 2개 이상의 실행 항목이 필요합니다.");
    }

    if (!chairVerdict.executiveVerdict || typeof chairVerdict.executiveVerdict !== "string") {
      errors.push("chairVerdict.executiveVerdict가 누락되었습니다.");
    }
  }

  return { valid: errors.length === 0, errors };
}
