// Hybrid Analysis Pipeline: Local Deterministic Baseline + Optional Live Multi-Provider LLM
// Strictly implements SPEC.md Section 2.4, 2.5 & 3.1

import {
  AGENT_DEFINITIONS,
  AGENT_IDS,
  AGENT_MAP,
  CANONICAL_DEBATE_ROUNDS,
  validateProfile
} from "../schema/profiling.js";
import { CAREERS, CAREER_MAP } from "../data/careers.js";
import {
  runLocalPipeline,
  DEFAULT_WEIGHTS,
  computeWeightedTotal,
  formatWeightedBreakdown,
  validateReportStructure
} from "./localPipeline.js";
import { clampInt } from "./chair.js";
import { validateAiConfig, generateHybridAnalysis } from "./llmConnector.js";

function createHybridError(code, message, status = 400, extra = {}) {
  const err = new Error(message);
  err.code = code;
  err.status = status;
  if (extra.details) err.details = extra.details;
  if (extra.preservedInput !== undefined) err.preservedInput = extra.preservedInput;
  if (extra.fallbackAvailable !== undefined) err.fallbackAvailable = extra.fallbackAvailable;
  return err;
}

function buildFallbackReason(errorCode) {
  switch (errorCode) {
    case "MISSING_API_KEY":
      return "외부 AI API 키가 입력되지 않아 입력 내용을 보존한 채 무료 로컬 다차원 엔진으로 분석을 완료했습니다.";
    case "AUTH_ERROR":
      return "외부 AI API 인증에 실패(401/403)하여 입력 내용을 보존한 채 무료 로컬 다차원 엔진으로 분석을 완료했습니다.";
    case "RATE_LIMIT":
      return "외부 AI API 호출 한도(429)를 초과하여 입력 내용을 보존한 채 무료 로컬 다차원 엔진으로 분석을 완료했습니다.";
    case "TIMEOUT":
      return "외부 AI API 응답 시간이 초과되어 입력 내용을 보존한 채 무료 로컬 다차원 엔진으로 분석을 완료했습니다.";
    case "NETWORK_ERROR":
      return "외부 AI API 네트워크 연결에 실패하여 입력 내용을 보존한 채 무료 로컬 다차원 엔진으로 분석을 완료했습니다.";
    case "SCHEMA_ERROR":
      return "외부 AI 응답 형식이 스키마 검증 기준을 충족하지 않아 입력 내용을 보존한 채 무료 로컬 다차원 엔진으로 분석을 완료했습니다.";
    default:
      return "외부 AI API 호출 중 오류가 발생하여 입력 내용을 보존한 채 무료 로컬 다차원 엔진으로 분석을 완료했습니다.";
  }
}

function resolveCareer(rawIdOrTitle) {
  if (typeof rawIdOrTitle !== "string") return null;
  const trimmed = rawIdOrTitle.trim();
  if (!trimmed) return null;
  if (CAREER_MAP[trimmed]) return CAREER_MAP[trimmed];
  return CAREERS.find((c) => c.title === trimmed) || null;
}

function resolveAgentMeta(rawId, rawRoleTitle) {
  if (typeof rawId === "string" && AGENT_MAP[rawId.trim()]) {
    return AGENT_MAP[rawId.trim()];
  }
  if (typeof rawRoleTitle === "string" && rawRoleTitle.trim()) {
    const title = rawRoleTitle.trim();
    return AGENT_DEFINITIONS.find((a) => a.roleTitle === title) || null;
  }
  return null;
}

function normalizeClaimType(raw) {
  const val = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (["argument", "rebuttal", "defense", "synthesis"].includes(val)) {
    return val;
  }
  if (/rebut|counter|critique|challeng|반론|반박|레드팀/.test(val)) return "rebuttal";
  if (/defen|방어|보완/.test(val)) return "defense";
  if (/synth|resolv|조율|통합|종합/.test(val)) return "synthesis";
  return "argument";
}

function normalizeRoadmapSteps(rawSteps, baselineSteps, defaultPhase) {
  const validSteps = Array.isArray(rawSteps)
    ? rawSteps
        .filter((s) => s && typeof s === "object" && typeof s.action === "string" && s.action.trim())
        .map((s) => ({
          phase: typeof s.phase === "string" && s.phase.trim() ? s.phase.trim() : defaultPhase,
          action: s.action.trim(),
          deliverable: typeof s.deliverable === "string" ? s.deliverable.trim() : "",
          checkpoint: typeof s.checkpoint === "string" ? s.checkpoint.trim() : ""
        }))
    : [];

  if (validSteps.length < 2 && Array.isArray(baselineSteps)) {
    for (const fallbackStep of baselineSteps) {
      if (validSteps.length >= 2) break;
      if (!validSteps.some((s) => s.action === fallbackStep.action)) {
        validSteps.push(fallbackStep);
      }
    }
  }
  return validSteps;
}

function normalizeAndValidateLiveReport({ rawAnalysis, baselineReport, provider, model, requestedMode }) {
  if (!rawAnalysis || typeof rawAnalysis !== "object" || Array.isArray(rawAnalysis)) {
    throw createHybridError("SCHEMA_ERROR", "외부 AI 응답이 JSON 객체 형식이 아닙니다.", 502);
  }

  // 1. Normalize agentAnalyses (9 canonical agentIds)
  if (!Array.isArray(rawAnalysis.agentAnalyses)) {
    throw createHybridError("SCHEMA_ERROR", "외부 AI 응답에 agentAnalyses 배열이 누락되었습니다.", 502);
  }

  const baseAgentMap = Object.fromEntries((baselineReport.agentAnalyses || []).map((a) => [a.agentId, a]));

  const seenAgentIds = new Set();
  const normalizedAgents = [];
  for (const item of rawAnalysis.agentAnalyses) {
    if (!item || typeof item !== "object") continue;
    const meta = resolveAgentMeta(item.agentId, item.roleTitle);
    if (!meta || seenAgentIds.has(meta.agentId)) continue;
    seenAgentIds.add(meta.agentId);

    const baseAgent = baseAgentMap[meta.agentId];
    let topPicks = Array.isArray(item.topPicks)
      ? item.topPicks
          .map((p) => {
            const career = resolveCareer(p?.careerId) || resolveCareer(p?.title);
            if (!career) return null;
            return {
              careerId: career.id,
              title: typeof p.title === "string" && p.title.trim() ? p.title.trim() : career.title,
              reason: typeof p.reason === "string" && p.reason.trim() ? p.reason.trim() : career.summary
            };
          })
          .filter(Boolean)
      : [];
    if (topPicks.length === 0 && baseAgent?.topPicks?.length) {
      topPicks = [...baseAgent.topPicks];
    }

    let keyFindings = Array.isArray(item.keyFindings)
      ? item.keyFindings.filter((x) => typeof x === "string" && x.trim()).map((x) => x.trim())
      : [];
    if (keyFindings.length === 0 && baseAgent?.keyFindings?.length) {
      keyFindings = [...baseAgent.keyFindings];
    }

    let cautions = Array.isArray(item.cautions)
      ? item.cautions.filter((x) => typeof x === "string" && x.trim()).map((x) => x.trim())
      : [];
    if (cautions.length === 0 && baseAgent?.cautions?.length) {
      cautions = [...baseAgent.cautions];
    }

    const stanceSummary =
      typeof item.stanceSummary === "string" && item.stanceSummary.trim()
        ? item.stanceSummary.trim()
        : baseAgent?.stanceSummary || "";

    const confNum = typeof item.confidence === "number" && Number.isFinite(item.confidence) ? item.confidence : 82;

    normalizedAgents.push({
      agentId: meta.agentId,
      roleTitle: typeof item.roleTitle === "string" && item.roleTitle.trim() ? item.roleTitle.trim() : meta.roleTitle,
      perspectiveFocus:
        typeof item.perspectiveFocus === "string" && item.perspectiveFocus.trim()
          ? item.perspectiveFocus.trim()
          : meta.perspectiveFocus,
      stanceSummary,
      keyFindings,
      topPicks,
      cautions,
      confidence: clampInt(confNum, 0, 100)
    });
  }

  if (normalizedAgents.length < 6) {
    throw createHybridError(
      "SCHEMA_ERROR",
      `agentAnalyses의 유효 에이전트 수가 부족합니다 (${normalizedAgents.length}/9).`,
      502
    );
  }
  if (normalizedAgents.length < 9) {
    for (const agentId of AGENT_IDS) {
      if (!seenAgentIds.has(agentId) && baseAgentMap[agentId]) {
        normalizedAgents.push(baseAgentMap[agentId]);
        seenAgentIds.add(agentId);
      }
    }
  }

  // Sort canonically if all 9 distinct agents are present
  const orderIndex = new Map(AGENT_IDS.map((id, idx) => [id, idx]));
  normalizedAgents.sort((a, b) => (orderIndex.get(a.agentId) ?? 99) - (orderIndex.get(b.agentId) ?? 99));

  // 2. Normalize debateRounds
  if (!Array.isArray(rawAnalysis.debateRounds)) {
    throw createHybridError("SCHEMA_ERROR", "외부 AI 응답에 debateRounds 배열이 누락되었습니다.", 502);
  }

  const roundTitleMap = Object.fromEntries(CANONICAL_DEBATE_ROUNDS.map((r) => [r.round, r.title]));
  let normalizedDebate = [];
  for (const d of rawAnalysis.debateRounds) {
    if (!d || typeof d !== "object") continue;
    const speakerMeta = resolveAgentMeta(d.speakerId, d.speakerTitle);
    if (!speakerMeta) continue;
    const content = typeof d.content === "string" ? d.content.trim() : "";
    if (!content) continue;
    const rawRound = Number(d.round);
    if (!Number.isFinite(rawRound)) continue;
    const round = Math.min(3, Math.max(1, Math.round(rawRound)));

    let targetAgentId = d.targetAgentId === undefined || d.targetAgentId === "" ? null : d.targetAgentId;
    if (targetAgentId !== null && !AGENT_MAP[targetAgentId]) {
      targetAgentId = null;
    }

    let targetCareerId = d.targetCareerId === undefined || d.targetCareerId === "" ? null : d.targetCareerId;
    if (targetCareerId !== null) {
      const matchedCareer = resolveCareer(targetCareerId);
      targetCareerId = matchedCareer ? matchedCareer.id : null;
    }

    normalizedDebate.push({
      round,
      roundTitle:
        typeof d.roundTitle === "string" && d.roundTitle.trim()
          ? d.roundTitle.trim()
          : roundTitleMap[round] || `라운드 ${round}`,
      speakerId: speakerMeta.agentId,
      speakerTitle:
        typeof d.speakerTitle === "string" && d.speakerTitle.trim()
          ? d.speakerTitle.trim()
          : speakerMeta.roleTitle,
      targetAgentId,
      targetCareerId,
      claimType: normalizeClaimType(d.claimType),
      content
    });
  }

  if (normalizedDebate.length === 0) {
    normalizedDebate = [...(baselineReport.debateRounds || [])];
  } else {
    const presentRounds = new Set(normalizedDebate.map((d) => d.round));
    for (const r of [1, 2, 3]) {
      if (!presentRounds.has(r)) {
        const baselineEntries = (baselineReport.debateRounds || []).filter((d) => d.round === r);
        if (baselineEntries.length > 0) {
          normalizedDebate.push(baselineEntries[0]);
        }
      }
    }
    const hasRound3Devil = normalizedDebate.some((d) => d.round === 3 && d.speakerId === "devils_advocate");
    if (!hasRound3Devil) {
      const baselineDevil = (baselineReport.debateRounds || []).find(
        (d) => d.round === 3 && d.speakerId === "devils_advocate"
      );
      if (baselineDevil) {
        normalizedDebate.push(baselineDevil);
      }
    }
  }

  // 3. Normalize chairVerdict & enforce server-side 4-axis rounding/sorting + profilingSummary alignment
  const rawChair = rawAnalysis.chairVerdict;
  if (!rawChair || typeof rawChair !== "object" || Array.isArray(rawChair)) {
    throw createHybridError("SCHEMA_ERROR", "외부 AI 응답에 chairVerdict 객체가 누락되었습니다.", 502);
  }

  if (!Array.isArray(rawChair.recommendations) || rawChair.recommendations.length < 3) {
    throw createHybridError("SCHEMA_ERROR", "chairVerdict.recommendations는 최소 3개 이상이어야 합니다.", 502);
  }

  const weights = { ...DEFAULT_WEIGHTS };
  const seenRecCareerIds = new Set();
  const recomputedRecs = [];
  for (const rec of rawChair.recommendations) {
    if (!rec || typeof rec !== "object") {
      throw createHybridError("SCHEMA_ERROR", "recommendation 항목이 올바르지 않습니다.", 502);
    }
    const career = resolveCareer(rec.careerId);
    if (!career) {
      throw createHybridError("SCHEMA_ERROR", `존재하지 않는 추천 careerId입니다: ${rec.careerId}`, 502);
    }
    if (seenRecCareerIds.has(career.id)) continue;
    seenRecCareerIds.add(career.id);

    const ax = rec.axisScores;
    if (!ax || typeof ax !== "object") {
      throw createHybridError("SCHEMA_ERROR", `${career.id} 추천에 axisScores가 누락되었습니다.`, 502);
    }
    for (const key of ["fit", "profitability", "sustainability", "riskResilience"]) {
      if (typeof ax[key] !== "number" || !Number.isFinite(ax[key])) {
        throw createHybridError("SCHEMA_ERROR", `${career.id}.axisScores.${key} 값이 유효한 숫자가 아닙니다.`, 502);
      }
    }

    const fit = clampInt(ax.fit, 0, 100);
    const profitability = clampInt(ax.profitability, 0, 100);
    const sustainability = clampInt(ax.sustainability, 0, 100);
    const riskResilience = clampInt(ax.riskResilience, 0, 100);
    const rawRisk = 100 - riskResilience;
    const axisScores = { fit, profitability, sustainability, riskResilience, rawRisk };

    const weightedTotal = computeWeightedTotal(axisScores, weights);
    const weightedBreakdown = formatWeightedBreakdown(axisScores, weightedTotal, weights);

    const risks = Array.isArray(rec.devilsAdvocateRisks)
      ? rec.devilsAdvocateRisks
          .filter(
            (r) =>
              r &&
              typeof r === "object" &&
              typeof r.description === "string" &&
              r.description.trim().length > 0
          )
          .map((r) => ({
            riskType: typeof r.riskType === "string" && r.riskType.trim() ? r.riskType.trim() : "리스크 경고",
            description: r.description.trim(),
            mitigation:
              typeof r.mitigation === "string" && r.mitigation.trim()
                ? r.mitigation.trim()
                : "초기 파일럿 검증 및 업무 경계 설정으로 위험 노출을 통제하십시오."
          }))
      : [];

    if (risks.length === 0) {
      throw createHybridError(
        "SCHEMA_ERROR",
        `${career.id} 추천의 devilsAdvocateRisks는 최소 1개 이상 포함되어야 합니다.`,
        502
      );
    }
    if (risks.length < 2) {
      const fallbackDesc = career.inherentRisks?.[1] || career.inherentRisks?.[0] || "역할 과부하 및 시장 변동성에 따른 지속 가능성 저하 위험이 존재합니다.";
      risks.push({
        riskType: "번아웃·현실 장벽 보강 경고",
        description: fallbackDesc,
        mitigation: "초기 90일 파일럿 검증 지표와 주간 에너지 한도를 명시적으로 설정해 리스크를 통제하십시오."
      });
    }

    recomputedRecs.push({
      rank: 0,
      careerId: career.id,
      title: typeof rec.title === "string" && rec.title.trim() ? rec.title.trim() : career.title,
      cluster: typeof rec.cluster === "string" && rec.cluster.trim() ? rec.cluster.trim() : career.cluster,
      axisScores,
      weightedTotal,
      weightedBreakdown,
      chairRationale:
        typeof rec.chairRationale === "string" && rec.chairRationale.trim()
          ? rec.chairRationale.trim()
          : `${career.title}은(는) ${weightedBreakdown} 기준으로 상위 추천 경로에 선정되었습니다.`,
      agentHighlights:
        typeof rec.agentHighlights === "string" && rec.agentHighlights.trim()
          ? rec.agentHighlights.trim()
          : "9인 전문가 다차원 검증 결과 핵심 역량과 시장성이 균형을 이룹니다.",
      devilsAdvocateRisks: risks,
      entryStrategy:
        typeof rec.entryStrategy === "string" && rec.entryStrategy.trim()
          ? rec.entryStrategy.trim()
          : career.roadmapSeed.day30[0]
    });
  }

  if (recomputedRecs.length < 3) {
    throw createHybridError("SCHEMA_ERROR", "유효한 고유 추천 직업 수가 최소 3개 미만입니다.", 502);
  }

  // Sort descending by weightedTotal, tie-break fit descending, then careerId ascending
  recomputedRecs.sort(
    (a, b) =>
      b.weightedTotal - a.weightedTotal ||
      b.axisScores.fit - a.axisScores.fit ||
      a.careerId.localeCompare(b.careerId)
  );
  const topRecommendations = recomputedRecs.slice(0, 5);
  for (let i = 0; i < topRecommendations.length; i++) {
    topRecommendations[i].rank = i + 1;
  }

  const basePs = baselineReport.chairVerdict.personalitySummary;
  const rawPs = rawChair.personalitySummary && typeof rawChair.personalitySummary === "object"
    ? rawChair.personalitySummary
    : {};

  const personalitySummary = {
    effectiveTraits: { ...baselineReport.profilingSummary.effectiveTraits },
    archetypeTitle:
      typeof rawPs.archetypeTitle === "string" && rawPs.archetypeTitle.trim()
        ? rawPs.archetypeTitle.trim()
        : basePs.archetypeTitle,
    narrativeSynthesis:
      typeof rawPs.narrativeSynthesis === "string" && rawPs.narrativeSynthesis.trim()
        ? rawPs.narrativeSynthesis.trim()
        : basePs.narrativeSynthesis,
    coreStrengths:
      Array.isArray(rawPs.coreStrengths) && rawPs.coreStrengths.length > 0
        ? rawPs.coreStrengths.filter((s) => typeof s === "string" && s.trim())
        : basePs.coreStrengths,
    blindSpots:
      Array.isArray(rawPs.blindSpots) && rawPs.blindSpots.length > 0
        ? rawPs.blindSpots.filter((s) => typeof s === "string" && s.trim())
        : basePs.blindSpots,
    contradictions: [...baselineReport.profilingSummary.contradictions],
    consistencyScore: baselineReport.profilingSummary.consistencyScore
  };

  const debateResolution =
    Array.isArray(rawChair.debateResolution) && rawChair.debateResolution.length > 0
      ? rawChair.debateResolution
      : baselineReport.chairVerdict.debateResolution;

  const avoidList = Array.isArray(rawChair.avoidList)
    ? rawChair.avoidList.filter(
        (a) => a && typeof a === "object" && typeof a.careerOrEnvironment === "string" && a.careerOrEnvironment.trim()
      )
    : [];
  if (avoidList.length < 3) {
    for (const baseAvoid of baselineReport.chairVerdict.avoidList || []) {
      if (avoidList.length >= 3) break;
      if (!avoidList.some((x) => x.careerOrEnvironment === baseAvoid.careerOrEnvironment)) {
        avoidList.push(baseAvoid);
      }
    }
  }

  const rawRoadmap = rawChair.roadmap && typeof rawChair.roadmap === "object" ? rawChair.roadmap : {};
  const baseRoadmap = baselineReport.chairVerdict.roadmap || {};
  const roadmap = {
    targetCareerTitle:
      typeof rawRoadmap.targetCareerTitle === "string" && rawRoadmap.targetCareerTitle.trim()
        ? rawRoadmap.targetCareerTitle.trim()
        : topRecommendations[0].title,
    day30: normalizeRoadmapSteps(rawRoadmap.day30, baseRoadmap.day30, "1~30일"),
    day90: normalizeRoadmapSteps(rawRoadmap.day90, baseRoadmap.day90, "31~90일"),
    year1: normalizeRoadmapSteps(rawRoadmap.year1, baseRoadmap.year1, "3~12개월")
  };

  const chairVerdict = {
    weights,
    personalitySummary,
    debateResolution,
    recommendations: topRecommendations,
    careerClusters: baselineReport.chairVerdict.careerClusters,
    clinicStrategy: baselineReport.chairVerdict.clinicStrategy,
    proactiveBriefing: baselineReport.chairVerdict.proactiveBriefing,
    avoidList,
    roadmap,
    executiveVerdict:
      typeof rawChair.executiveVerdict === "string" && rawChair.executiveVerdict.trim()
        ? rawChair.executiveVerdict.trim()
        : baselineReport.chairVerdict.executiveVerdict
  };

  const mergedReport = {
    meta: {
      engineMode: "live",
      requestedMode,
      provider,
      model,
      fallbackReason: null,
      errorCode: null,
      analyzedAt: new Date().toISOString()
    },
    profilingSummary: baselineReport.profilingSummary,
    agentAnalyses: normalizedAgents,
    debateRounds: normalizedDebate,
    chairVerdict
  };

  const validation = validateReportStructure(mergedReport);
  if (!validation.valid) {
    throw createHybridError(
      "SCHEMA_ERROR",
      `외부 AI 응답이 필수 스키마를 충족하지 않습니다: ${validation.errors[0]}`,
      502,
      { details: validation.errors }
    );
  }

  return mergedReport;
}

/**
 * Orchestrates Hybrid Analysis (Local Engine + Optional Live LLM API with graceful fallback).
 * @param {{ profile: object, aiConfig?: object }} payload
 * @param {{ fetchImpl?: typeof fetch }} [deps]
 */
export async function analyzeWithHybridEngine(payload, { fetchImpl = globalThis.fetch } = {}) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw createHybridError("INVALID_PROFILE", "요청 본문은 profile 객체를 포함해야 합니다.", 400);
  }

  // 1. Validate profile strictly FIRST
  const profileCheck = validateProfile(payload.profile);
  if (!profileCheck.valid) {
    throw createHybridError(
      "INVALID_PROFILE",
      profileCheck.errors[0] || "프로필 입력 검증에 실패했습니다.",
      400,
      { details: profileCheck.errors }
    );
  }
  const normalizedProfile = profileCheck.normalizedProfile;

  // 2. Validate aiConfig strictly BEFORE any outbound fetch or fallback
  const aiCheck = validateAiConfig(payload.aiConfig);
  if (!aiCheck.valid) {
    throw createHybridError(
      "INVALID_AI_CONFIG",
      aiCheck.errors[0] || "AI 엔진 설정이 올바르지 않습니다.",
      400,
      { details: aiCheck.errors }
    );
  }
  const config = aiCheck.normalizedConfig;

  // 3. Deterministic Local Baseline (guarantees scoring math & fallback availability)
  const baselineReport = runLocalPipeline(normalizedProfile, {
    engineMode: "local",
    requestedMode: config.mode,
    provider: null,
    model: null,
    fallbackReason: null,
    errorCode: null
  });

  // 4. Local-only or Auto with empty API key
  if (config.mode === "local" || (config.mode === "auto" && !config.apiKey)) {
    return baselineReport;
  }

  // 5. Explicit Live mode with empty API key
  if (config.mode === "live" && !config.apiKey) {
    if (config.fallbackOnError !== false) {
      return {
        ...baselineReport,
        meta: {
          ...baselineReport.meta,
          engineMode: "local-fallback",
          requestedMode: "live",
          provider: config.provider,
          model: null,
          fallbackReason: buildFallbackReason("MISSING_API_KEY"),
          errorCode: "MISSING_API_KEY"
        }
      };
    }
    throw createHybridError(
      "MISSING_API_KEY",
      "실시간 AI 모드(live)를 사용하려면 API 키를 입력해야 합니다.",
      400,
      { preservedInput: true, fallbackAvailable: true }
    );
  }

  // 6. Live LLM execution with strict validation & fallback handling
  try {
    const llmResult = await generateHybridAnalysis(
      {
        profile: normalizedProfile,
        baselineReport,
        aiConfig: config
      },
      { fetchImpl }
    );

    return normalizeAndValidateLiveReport({
      rawAnalysis: llmResult.rawAnalysis,
      baselineReport,
      provider: llmResult.provider,
      model: llmResult.model,
      requestedMode: config.mode
    });
  } catch (err) {
    if (err?.code === "INVALID_AI_CONFIG") {
      throw err;
    }

    const errorCode = err?.code || "NETWORK_ERROR";
    const httpStatus = err?.status || (errorCode === "AUTH_ERROR" ? 401 : errorCode === "TIMEOUT" ? 504 : 502);

    if (config.fallbackOnError !== false) {
      console.warn(`[ART CAREER STUDIO] Live LLM fallback (${config.provider}/${errorCode}): ${err?.message || ""}`);
      return {
        ...baselineReport,
        meta: {
          ...baselineReport.meta,
          engineMode: "local-fallback",
          requestedMode: config.mode,
          provider: config.provider,
          model: null,
          fallbackReason: buildFallbackReason(errorCode),
          errorCode
        }
      };
    }

    throw createHybridError(
      errorCode,
      err?.message || "외부 AI API 호출에 실패했습니다.",
      httpStatus,
      {
        details: err?.details,
        preservedInput: true,
        fallbackAvailable: true
      }
    );
  }
}
