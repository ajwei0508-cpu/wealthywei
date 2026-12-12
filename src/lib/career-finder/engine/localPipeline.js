// End-to-End Local Analysis Pipeline
// Orchestrates Validation -> Profiling -> 4-Axis Scoring -> 9 Specialist Agents -> 3-Round Debate -> Chair Verdict

import { validateProfile } from "../schema/profiling.js";
import { buildProfilerContext } from "./profiler.js";
import { runSpecialistAgents } from "./agents.js";
import { runCrossExaminationDebate } from "./debate.js";
import {
  DEFAULT_WEIGHTS,
  scoreCareers,
  computeWeightedTotal,
  formatWeightedBreakdown,
  buildChairVerdict,
  validateReportStructure
} from "./chair.js";

export {
  validateProfile,
  DEFAULT_WEIGHTS,
  scoreCareers,
  computeWeightedTotal,
  formatWeightedBreakdown,
  validateReportStructure
};

/**
 * Runs the 100% deterministic local multi-agent & Chief Chair pipeline.
 * @param {object} rawProfile - 5-layer ProfileInput object
 * @param {object} [options] - Optional meta overrides (e.g. requestedMode)
 * @returns {object} Canonical Full Analysis Response Envelope (Section 2.5)
 */
export function runLocalPipeline(rawProfile, options = {}) {
  const { valid, normalizedProfile, errors } = validateProfile(rawProfile);
  if (!valid) {
    const error = new Error(errors[0] || "프로필 입력 검증에 실패했습니다.");
    error.code = "INVALID_PROFILE";
    error.details = errors;
    throw error;
  }

  const weights = options.weights || DEFAULT_WEIGHTS;
  const profilerCtx = buildProfilerContext(normalizedProfile);
  const scoredList = scoreCareers(profilerCtx, weights);
  const agentAnalyses = runSpecialistAgents(profilerCtx, scoredList);
  const debateRounds = runCrossExaminationDebate(profilerCtx, scoredList, agentAnalyses);
  const chairVerdict = buildChairVerdict(
    profilerCtx,
    scoredList,
    agentAnalyses,
    debateRounds,
    weights
  );

  const meta = {
    engineMode: options.engineMode || "local",
    requestedMode: options.requestedMode || "local",
    provider: options.provider ?? null,
    model: options.model ?? null,
    fallbackReason: options.fallbackReason ?? null,
    errorCode: options.errorCode ?? null,
    analyzedAt: new Date().toISOString()
  };

  return {
    meta,
    profilingSummary: profilerCtx.profilingSummary,
    agentAnalyses,
    debateRounds,
    chairVerdict
  };
}
