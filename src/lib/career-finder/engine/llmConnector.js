// Server-side Hybrid LLM Connector (OpenAI / Google Gemini / Anthropic Claude)
// Strictly implements SPEC.md Section 3.1 auth headers, validation, timeout & error mapping.

import {
  AGENT_DEFINITIONS,
  CANONICAL_DEBATE_ROUNDS,
  TRAIT_DEFINITIONS,
  TRADEOFF_DEFINITIONS,
  ENERGY_RECHARGE_OPTIONS,
  ENERGY_DRAIN_OPTIONS
} from "../schema/profiling.js";
import { CAREERS } from "../data/careers.js";

export const DEFAULT_TIMEOUT_MS = 90000;
export const MIN_TIMEOUT_MS = 1000;
export const MAX_TIMEOUT_MS = 180000;

export const SUPPORTED_PROVIDERS = [
  {
    id: "openai",
    label: "OpenAI (또는 호환 API)",
    defaultModel: "gpt-4.1-mini",
    defaultBaseUrl: "https://api.openai.com/v1",
    authHeaderHint: "Authorization: Bearer <API Key>",
    supportsCustomBaseUrl: true
  },
  {
    id: "gemini",
    label: "Google Gemini",
    defaultModel: "gemini-2.5-flash",
    defaultBaseUrl: "https://generativelanguage.googleapis.com/v1beta",
    authHeaderHint: "x-goog-api-key: <API Key> (URL 쿼리 노출 없음)",
    supportsCustomBaseUrl: true
  },
  {
    id: "anthropic",
    label: "Anthropic Claude",
    defaultModel: "claude-sonnet-4-20250514",
    defaultBaseUrl: "https://api.anthropic.com/v1",
    authHeaderHint: "x-api-key: <API Key>",
    supportsCustomBaseUrl: true
  }
];

export const PROVIDER_MAP = Object.fromEntries(SUPPORTED_PROVIDERS.map((p) => [p.id, p]));
const VALID_MODES = new Set(["auto", "local", "live"]);

function makeAiConfigError(message, details = []) {
  const err = new Error(message);
  err.code = "INVALID_AI_CONFIG";
  err.status = 400;
  err.details = details.length > 0 ? details : [message];
  return err;
}

function makeConnectorError(code, message, status = 502) {
  const err = new Error(message);
  err.code = code;
  err.status = status;
  return err;
}

/**
 * Validates and normalizes aiConfig strictly per SPEC.md Section 3.1.
 * Rejects non-http(s) baseUrl protocols (file:, javascript:, data:, etc.) with INVALID_AI_CONFIG.
 */
export function validateAiConfig(rawConfig = {}) {
  if (rawConfig !== undefined && rawConfig !== null && (typeof rawConfig !== "object" || Array.isArray(rawConfig))) {
    return {
      valid: false,
      normalizedConfig: null,
      errors: ["aiConfig 설정은 올바른 객체 형식이어야 합니다."]
    };
  }

  const cfg = rawConfig || {};
  const errors = [];

  const mode = cfg.mode === undefined || cfg.mode === null || cfg.mode === "" ? "auto" : cfg.mode;
  if (typeof mode !== "string" || !VALID_MODES.has(mode)) {
    errors.push("분석 모드(mode)는 'auto', 'local', 'live' 중 하나여야 합니다.");
  }

  const provider =
    cfg.provider === undefined || cfg.provider === null || cfg.provider === "" ? "openai" : cfg.provider;
  if (typeof provider !== "string" || !PROVIDER_MAP[provider]) {
    errors.push("AI 제공자(provider)는 'openai', 'gemini', 'anthropic' 중 하나여야 합니다.");
  }

  let apiKey = "";
  if (cfg.apiKey !== undefined && cfg.apiKey !== null) {
    if (typeof cfg.apiKey !== "string") {
      errors.push("API Key는 문자열 형식이어야 합니다.");
    } else {
      apiKey = cfg.apiKey.trim();
    }
  }

  let model = "";
  if (cfg.model !== undefined && cfg.model !== null) {
    if (typeof cfg.model !== "string") {
      errors.push("모델 이름(model)은 문자열 형식이어야 합니다.");
    } else {
      model = cfg.model.trim();
    }
  }

  let baseUrl = "";
  if (cfg.baseUrl !== undefined && cfg.baseUrl !== null) {
    if (typeof cfg.baseUrl !== "string") {
      errors.push("baseUrl은 문자열 형식이어야 합니다.");
    } else {
      const trimmedUrl = cfg.baseUrl.trim();
      if (trimmedUrl.length > 0) {
        let parsed = null;
        try {
          parsed = new URL(trimmedUrl);
        } catch {
          errors.push("baseUrl이 올바른 URL 형식이 아닙니다.");
        }
        if (parsed && parsed.protocol !== "http:" && parsed.protocol !== "https:") {
          errors.push(`허용되지 않는 baseUrl 프로토콜입니다(${parsed.protocol}). http: 또는 https: 만 허용됩니다.`);
        } else if (parsed) {
          baseUrl = trimmedUrl.replace(/\/+$/, "");
        }
      }
    }
  }

  let timeoutMs = DEFAULT_TIMEOUT_MS;
  if (cfg.timeoutMs !== undefined && cfg.timeoutMs !== null && cfg.timeoutMs !== "") {
    if (
      typeof cfg.timeoutMs !== "number" ||
      !Number.isFinite(cfg.timeoutMs) ||
      cfg.timeoutMs < MIN_TIMEOUT_MS ||
      cfg.timeoutMs > MAX_TIMEOUT_MS
    ) {
      errors.push(`timeoutMs는 ${MIN_TIMEOUT_MS}ms 이상 ${MAX_TIMEOUT_MS}ms 이하의 숫자여야 합니다.`);
    } else {
      timeoutMs = Math.round(cfg.timeoutMs);
    }
  }

  let fallbackOnError = true;
  if (cfg.fallbackOnError !== undefined && cfg.fallbackOnError !== null) {
    if (typeof cfg.fallbackOnError !== "boolean") {
      errors.push("fallbackOnError는 불리언(true/false) 값이어야 합니다.");
    } else {
      fallbackOnError = cfg.fallbackOnError;
    }
  }

  if (errors.length > 0) {
    return { valid: false, normalizedConfig: null, errors };
  }

  const providerMeta = PROVIDER_MAP[provider];
  return {
    valid: true,
    normalizedConfig: {
      mode,
      provider,
      apiKey,
      model: model || providerMeta.defaultModel,
      baseUrl: baseUrl || providerMeta.defaultBaseUrl,
      timeoutMs,
      fallbackOnError
    },
    errors: []
  };
}

/**
 * Strips markdown code fences (e.g. ```json ... ```) and parses JSON safely.
 */
export function parseLlmJsonResponse(rawText) {
  if (typeof rawText !== "string" || !rawText.trim()) {
    throw makeConnectorError("SCHEMA_ERROR", "외부 AI 응답이 비어 있습니다.", 502);
  }

  let cleaned = rawText.trim();
  const fenceMatch = cleaned.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenceMatch) {
    cleaned = fenceMatch[1].trim();
  } else if (cleaned.includes("```")) {
    const innerMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
    if (innerMatch) {
      cleaned = innerMatch[1].trim();
    }
  }

  try {
    return JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
      } catch {
        // fall through
      }
    }
    throw makeConnectorError("SCHEMA_ERROR", "외부 AI 응답을 유효한 JSON으로 파싱할 수 없습니다.", 502);
  }
}

function buildHybridPrompts({ profile, baselineReport }) {
  const careerCatalog = CAREERS.map((c) => ({
    careerId: c.id,
    title: c.title,
    cluster: c.cluster,
    koreanSalaryBand: c.marketReality.koreanSalaryBand,
    entryBarrier: c.marketReality.entryBarrier,
    aiAutomationRisk: c.marketReality.aiAutomationRisk,
    aiAugmentationUpside: c.marketReality.aiAugmentationUpside
  }));

  const rechargeMap = Object.fromEntries(ENERGY_RECHARGE_OPTIONS.map((o) => [o.id, o.label]));
  const drainMap = Object.fromEntries(ENERGY_DRAIN_OPTIONS.map((o) => [o.id, o.label]));

  const systemPrompt = [
    "당신은 ART CAREER STUDIO의 9명의 친절한 진로 전문가와 이들을 따뜻하게 종합해 주는 '총괄 커리어 멘토' 역할을 함께 수행하는 맞춤 진로 분석 시스템입니다.",
    "반드시 순수 JSON 객체 하나만 출력하십시오. 마크다운 설명이나 여분의 텍스트를 붙이지 마십시오.",
    "★ 말투·단어 절대 원칙 (가장 중요): 모든 한국어 문장은 옆에서 차 한 잔 나누며 조언해 주는 친절하고 부드러운 선배·코치처럼 **따뜻하고 쉬운 해요체(~해요, ~해 보세요, ~드릴게요, ~할 때 가장 잘 맞아요)**로 작성하십시오.",
    "어려운 한자어, 딱딱한 보고서 문어체(~하십시오, ~함이 관측됩니다, ~에 기인합니다), 과도한 영어·컨설팅 전문용어(예: 트레이드오프, 아키타입, 레버리지, 옵셔널리티, 오케스트레이션, 트랙레코드, 피칭 덱, 리테이너, 메커니즘, 정합성 등)는 절대 쓰지 말고, 누구나 한 번만 읽어도 바로 고개가 끄덕여지는 쉽고 다정한 일상 한국어로 풀어 쓰십시오.",
    "단, 다정하고 쉽게 쓰되 내용은 가볍지 않게 — 사용자의 실제 성향 점수와 상황 선택을 바탕으로 진심 어린 강점과 솔직한 주의점, 구체적인 실천 방법을 알기 쉽게 담아내십시오.",
    "반드시 아래 구조 제약을 엄격히 준수하십시오:",
    `1) agentAnalyses: 정확히 9명의 고유 agentId (${AGENT_DEFINITIONS.map((a) => a.agentId).join(", ")})를 모두 포함해야 합니다. devils_advocate를 포함한 9명 전원이 topPicks(최소 1개, 유효한 careerId), keyFindings(최소 1개), cautions(최소 1개)를 반드시 포함해야 합니다.`,
    "2) debateRounds: 라운드 1, 2, 3이 모두 포함되어야 하며, 라운드 3에는 반드시 speakerId='devils_advocate'의 현실 주의점 의견이 포함되어야 합니다. speakerId는 반드시 9개 canonical agentId 중 하나여야 하며 'chair' 등 의장 ID를 speakerId로 넣지 마십시오. targetAgentId는 반드시 null 또는 9개 canonical agentId 중 하나여야 합니다('all' 또는 한글 사용 금지). targetCareerId는 null 또는 careerCatalog의 유효한 careerId 중 하나여야 합니다. claimType은 반드시 'argument' | 'rebuttal' | 'defense' | 'synthesis' 중 하나입니다.",
    "3) targetCareerId 및 topPicks[].careerId 및 chairVerdict.recommendations[].careerId는 반드시 제공된 careerCatalog 목록의 유효한 careerId 중 하나여야 합니다.",
    "4) chairVerdict.recommendations는 3~5개(기본 4개)이며 각 항목은 fit, profitability, sustainability, riskResilience (0..100 정수)와 devilsAdvocateRisks(최소 2개 이상 현실적인 주의점 및 쉬운 대비 방법)를 포함해야 합니다.",
    "5) chairVerdict.avoidList는 반드시 최소 3개 이상이어야 합니다. chairVerdict.roadmap.day30, day90, year1은 각각 반드시 최소 2개 이상의 쉬운 실천 항목을 포함해야 합니다."
  ].join("\n");

  const userPayload = {
    userProfile: {
      traits: profile.traits,
      traitLabels: Object.fromEntries(TRAIT_DEFINITIONS.map((t) => [t.key, t.label])),
      situationalChoices: profile.situationalChoices,
      energy: {
        recharge: profile.energy.recharge.map((id) => ({ id, label: rechargeMap[id] })),
        drain: profile.energy.drain.map((id) => ({ id, label: drainMap[id] }))
      },
      tradeoffs: profile.tradeoffs,
      tradeoffLabels: Object.fromEntries(TRADEOFF_DEFINITIONS.map((t) => [t.key, t.label])),
      narrative: profile.narrative
    },
    quantitativeBaseline: {
      profilingSummary: baselineReport.profilingSummary,
      topLocalCandidates: baselineReport.chairVerdict.recommendations.map((r) => ({
        careerId: r.careerId,
        title: r.title,
        axisScores: r.axisScores,
        weightedTotal: r.weightedTotal
      }))
    },
    canonicalAgents: AGENT_DEFINITIONS.map((a) => ({
      agentId: a.agentId,
      roleTitle: a.roleTitle,
      perspectiveFocus: a.perspectiveFocus
    })),
    canonicalDebateRounds: CANONICAL_DEBATE_ROUNDS,
    careerCatalog,
    requiredOutputShape: {
      agentAnalyses: [
        {
          agentId: "psychologist",
          roleTitle: "임상·성격심리학자",
          perspectiveFocus: "...",
          stanceSummary: "...",
          keyFindings: ["...", "..."],
          topPicks: [{ careerId: "valid_career_id", title: "...", reason: "..." }],
          cautions: ["..."],
          confidence: 85
        }
      ],
      debateRounds: [
        {
          round: 1,
          roundTitle: CANONICAL_DEBATE_ROUNDS[0].title,
          speakerId: "headhunter",
          speakerTitle: "시니어 헤드헌터(스카우터)",
          targetAgentId: "energy_coach",
          targetCareerId: "valid_career_id",
          claimType: "argument",
          content: "..."
        },
        {
          round: 2,
          roundTitle: CANONICAL_DEBATE_ROUNDS[1].title,
          speakerId: "ai_futurist",
          speakerTitle: "미래직업·AI 트렌드 연구가",
          targetAgentId: "data_analyst",
          targetCareerId: "valid_career_id",
          claimType: "synthesis",
          content: "..."
        },
        {
          round: 3,
          roundTitle: CANONICAL_DEBATE_ROUNDS[2].title,
          speakerId: "devils_advocate",
          speakerTitle: "악마의 대변인(리스크 검증관)",
          targetAgentId: "headhunter",
          targetCareerId: "valid_career_id",
          claimType: "rebuttal",
          content: "..."
        }
      ],
      chairVerdict: {
        personalitySummary: {
          archetypeTitle: "...",
          narrativeSynthesis: "...",
          coreStrengths: ["..."],
          blindSpots: ["..."]
        },
        debateResolution: [
          { issue: "...", conflictingAgents: ["...", "..."], chairDecision: "..." }
        ],
        recommendations: [
          {
            careerId: "valid_career_id",
            axisScores: { fit: 88, profitability: 84, sustainability: 81, riskResilience: 76 },
            chairRationale: "...",
            agentHighlights: "...",
            devilsAdvocateRisks: [
              { riskType: "...", description: "...", mitigation: "..." },
              { riskType: "...", description: "...", mitigation: "..." }
            ],
            entryStrategy: "..."
          }
        ],
        avoidList: [
          { careerOrEnvironment: "...", mismatchMechanism: "...", burnoutTrigger: "...", warningSign: "..." }
        ],
        roadmap: {
          targetCareerTitle: "...",
          day30: [
            { phase: "1~30일", action: "...", deliverable: "...", checkpoint: "..." },
            { phase: "1~30일", action: "...", deliverable: "...", checkpoint: "..." }
          ],
          day90: [
            { phase: "31~90일", action: "...", deliverable: "...", checkpoint: "..." },
            { phase: "31~90일", action: "...", deliverable: "...", checkpoint: "..." }
          ],
          year1: [
            { phase: "3~12개월", action: "...", deliverable: "...", checkpoint: "..." },
            { phase: "3~12개월", action: "...", deliverable: "...", checkpoint: "..." }
          ]
        },
        executiveVerdict: "..."
      }
    }
  };

  return {
    systemPrompt,
    userPrompt: JSON.stringify(userPayload)
  };
}

function buildProviderRequest(config, prompts) {
  const { provider, apiKey, model, baseUrl } = config;
  const cleanBase = baseUrl.replace(/\/+$/, "");

  if (provider === "openai") {
    const endpoint = cleanBase.endsWith("/chat/completions")
      ? cleanBase
      : `${cleanBase}/chat/completions`;
    return {
      url: endpoint,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        temperature: 0.4,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: prompts.systemPrompt },
          { role: "user", content: prompts.userPrompt }
        ]
      })
    };
  }

  if (provider === "gemini") {
    // Strictly authenticate via x-goog-api-key header, NEVER ?key= query param.
    const modelPath = model.startsWith("models/") ? model : `models/${model}`;
    const urlObj = new URL(
      cleanBase.includes(":generateContent")
        ? cleanBase
        : `${cleanBase}/${modelPath}:generateContent`
    );
    urlObj.searchParams.delete("key");
    return {
      url: urlObj.toString(),
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: prompts.systemPrompt }]
        },
        contents: [
          {
            role: "user",
            parts: [{ text: prompts.userPrompt }]
          }
        ],
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 24576,
          responseMimeType: "application/json",
          thinkingConfig: { thinkingBudget: 1024 }
        }
      })
    };
  }

  if (provider === "anthropic") {
    const endpoint = cleanBase.endsWith("/messages")
      ? cleanBase
      : `${cleanBase}/messages`;
    return {
      url: endpoint,
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify({
        model,
        max_tokens: 4096,
        temperature: 0.4,
        system: prompts.systemPrompt,
        messages: [{ role: "user", content: prompts.userPrompt }]
      })
    };
  }

  throw makeAiConfigError(`지원하지 않는 AI 제공자입니다: ${provider}`);
}

function extractTextFromProviderPayload(provider, payload) {
  if (!payload || typeof payload !== "object") {
    throw makeConnectorError("SCHEMA_ERROR", "외부 AI API 응답 본문이 유효한 JSON 객체가 아닙니다.", 502);
  }

  if (provider === "openai") {
    const content = payload.choices?.[0]?.message?.content;
    if (typeof content === "string") return content;
    if (Array.isArray(content)) {
      return content.map((part) => part?.text || "").join("");
    }
    throw makeConnectorError("SCHEMA_ERROR", "OpenAI 응답에서 choices[0].message.content를 찾을 수 없습니다.", 502);
  }

  if (provider === "gemini") {
    const parts = payload.candidates?.[0]?.content?.parts;
    if (Array.isArray(parts) && parts.length > 0) {
      const nonThoughtParts = parts.filter((p) => !p?.thought && typeof p?.text === "string");
      const chosenParts = nonThoughtParts.length > 0 ? nonThoughtParts : parts;
      const text = chosenParts.map((p) => (typeof p?.text === "string" ? p.text : "")).join("\n").trim();
      if (text) return text;
    }
    throw makeConnectorError("SCHEMA_ERROR", "Gemini 응답에서 candidates[0].content.parts 텍스트를 찾을 수 없습니다.", 502);
  }

  if (provider === "anthropic") {
    const blocks = payload.content;
    if (Array.isArray(blocks) && blocks.length > 0) {
      const text = blocks
        .filter((b) => b?.type === "text" || typeof b?.text === "string")
        .map((b) => b.text || "")
        .join("\n")
        .trim();
      if (text) return text;
    }
    throw makeConnectorError("SCHEMA_ERROR", "Anthropic 응답에서 content 텍스트 블록을 찾을 수 없습니다.", 502);
  }

  throw makeAiConfigError(`지원하지 않는 AI 제공자입니다: ${provider}`);
}

/**
 * Calls the configured external LLM provider server-side and returns parsed hybrid analysis JSON.
 * Never logs or returns apiKey.
 */
export async function generateHybridAnalysis(
  { profile, baselineReport, aiConfig },
  { fetchImpl = globalThis.fetch } = {}
) {
  const configCheck = validateAiConfig(aiConfig);
  if (!configCheck.valid) {
    throw makeAiConfigError(configCheck.errors[0], configCheck.errors);
  }
  const config = configCheck.normalizedConfig;

  if (!config.apiKey) {
    throw makeConnectorError("MISSING_API_KEY", "외부 AI API 키가 입력되지 않았습니다.", 400);
  }

  if (typeof fetchImpl !== "function") {
    throw makeConnectorError("NETWORK_ERROR", "사용 가능한 fetch 구현체가 없습니다.", 502);
  }

  const prompts = buildHybridPrompts({ profile, baselineReport });
  const reqSpec = buildProviderRequest(config, prompts);

  let response;
  try {
    response = await fetchImpl(reqSpec.url, {
      method: "POST",
      headers: reqSpec.headers,
      body: reqSpec.body,
      signal: AbortSignal.timeout(config.timeoutMs)
    });
  } catch (err) {
    if (
      err?.name === "TimeoutError" ||
      err?.name === "AbortError" ||
      err?.code === "ABORT_ERR" ||
      /timeout|timed out|aborted/i.test(String(err?.message || ""))
    ) {
      throw makeConnectorError(
        "TIMEOUT",
        `외부 AI API(${config.provider}) 응답 시간이 ${Math.round(config.timeoutMs / 1000)}초를 초과했습니다.`,
        504
      );
    }
    throw makeConnectorError(
      "NETWORK_ERROR",
      `외부 AI API(${config.provider}) 네트워크 연결에 실패했습니다.`,
      502
    );
  }

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw makeConnectorError(
        "AUTH_ERROR",
        `외부 AI API 인증에 실패했습니다(HTTP ${response.status}). API 키를 확인해 주세요.`,
        401
      );
    }
    if (response.status === 429) {
      throw makeConnectorError(
        "RATE_LIMIT",
        "외부 AI API 호출 한도(429 Rate Limit)를 초과했습니다.",
        502
      );
    }
    throw makeConnectorError(
      "PROVIDER_ERROR",
      `외부 AI API(${config.provider})가 오류 응답(HTTP ${response.status})을 반환했습니다.`,
      502
    );
  }

  let responseJson;
  try {
    responseJson = await response.json();
  } catch {
    throw makeConnectorError("SCHEMA_ERROR", "외부 AI API HTTP 응답이 유효한 JSON 형식이 아닙니다.", 502);
  }

  const rawText = extractTextFromProviderPayload(config.provider, responseJson);
  const parsedOutput = parseLlmJsonResponse(rawText);

  return {
    provider: config.provider,
    model: config.model,
    rawAnalysis: parsedOutput
  };
}
