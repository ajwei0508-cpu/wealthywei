// Shared Korean Markdown Report Formatter
// Validates analysis envelope and produces structured editorial-grade Korean Markdown.

import { TRAIT_DEFINITIONS } from "../schema/profiling.js";
import { validateReportStructure } from "../engine/localPipeline.js";

const TRAIT_LABEL_MAP = Object.fromEntries(TRAIT_DEFINITIONS.map((t) => [t.key, t]));

const ENGINE_MODE_LABELS = {
  local: "기본 무료 맞춤 분석",
  live: "실시간 AI + 점수 분석",
  "local-fallback": "기본 무료 분석으로 자동 전환"
};

const CLAIM_TYPE_LABELS = {
  argument: "추천 의견",
  rebuttal: "현실 주의점",
  defense: "해결 방법",
  synthesis: "정리 의견"
};

function createInvalidReportError(message, details = []) {
  const err = new Error(message);
  err.code = "INVALID_REPORT";
  err.status = 400;
  err.details = details.length > 0 ? details : [message];
  return err;
}

function escapeMdCell(text) {
  return String(text ?? "")
    .replace(/\|/g, "\\|")
    .replace(/\r?\n/g, " ")
    .trim();
}

/**
 * Formats a validated ART CAREER STUDIO analysis report into rich Korean Markdown.
 * Throws INVALID_REPORT (status 400) if required sections are missing or invalid.
 */
export function formatReportAsMarkdown(report) {
  if (!report || typeof report !== "object" || Array.isArray(report)) {
    throw createInvalidReportError("내보낼 리포트 데이터가 올바른 객체 형식이 아닙니다.");
  }

  const check = validateReportStructure(report);
  if (!check.valid) {
    throw createInvalidReportError(
      `유효하지 않은 리포트 구조입니다: ${check.errors[0]}`,
      check.errors
    );
  }

  const { meta = {}, profilingSummary, agentAnalyses, debateRounds, chairVerdict } = report;
  const { personalitySummary, debateResolution = [], recommendations, avoidList, roadmap, executiveVerdict, weights } =
    chairVerdict;

  const lines = [];
  const engineLabel = ENGINE_MODE_LABELS[meta.engineMode] || meta.engineMode || "로컬 엔진";
  const analyzedAtText = meta.analyzedAt || new Date().toISOString();

  lines.push("# ART CAREER STUDIO — 나에게 꼭 맞는 직업 & 한의원 운영 리포트");
  lines.push("");
  lines.push(`- **분석 방식**: ${engineLabel}`);
  if (meta.provider) {
    lines.push(`- **연결된 AI**: ${meta.provider}${meta.model ? ` (${meta.model})` : ""}`);
  }
  lines.push(`- **분석한 날짜**: ${analyzedAtText}`);
  if (meta.fallbackReason) {
    lines.push(`- **안내**: ${meta.fallbackReason}`);
  }
  lines.push("");
  lines.push("---");
  lines.push("");

  // 1. Personality Summary
  lines.push("## 1. 나의 성향 한눈에 보기");
  lines.push("");
  lines.push(`- **나의 일하는 유형**: **${personalitySummary.archetypeTitle || "균형 잡힌 전략가형"}**`);
  lines.push(`- **답변 일관성 점수**: **${personalitySummary.consistencyScore} / 100**`);
  if (Array.isArray(profilingSummary.dominantSignals) && profilingSummary.dominantSignals.length > 0) {
    lines.push(`- **뚜렷하게 보인 특징**: ${profilingSummary.dominantSignals.join(", ")}`);
  }
  if (Array.isArray(profilingSummary.freeTextThemes) && profilingSummary.freeTextThemes.length > 0) {
    lines.push(`- **적어주신 이야기 핵심**: ${profilingSummary.freeTextThemes.join(", ")}`);
  }
  lines.push("");
  if (personalitySummary.narrativeSynthesis) {
    lines.push(`> ${personalitySummary.narrativeSynthesis}`);
    lines.push("");
  }

  lines.push("### 나의 8가지 성향 점수");
  lines.push("");
  lines.push("| 항목 | 점수 (0~100) | 왼쪽 성향 (0) | 오른쪽 성향 (100) |");
  lines.push("|---|---:|---|---|");
  for (const def of TRAIT_DEFINITIONS) {
    const score = personalitySummary.effectiveTraits[def.key];
    lines.push(
      `| ${escapeMdCell(def.label)} | **${score}** | ${escapeMdCell(def.lowLabel)} | ${escapeMdCell(def.highLabel)} |`
    );
  }
  lines.push("");

  if (Array.isArray(personalitySummary.coreStrengths) && personalitySummary.coreStrengths.length > 0) {
    lines.push("### 나의 반짝이는 강점");
    for (const s of personalitySummary.coreStrengths) {
      lines.push(`- ${s}`);
    }
    lines.push("");
  }

  if (Array.isArray(personalitySummary.blindSpots) && personalitySummary.blindSpots.length > 0) {
    lines.push("### 살짝 챙겨보면 좋은 점");
    for (const b of personalitySummary.blindSpots) {
      lines.push(`- ${b}`);
    }
    lines.push("");
  }

  if (Array.isArray(personalitySummary.contradictions) && personalitySummary.contradictions.length > 0) {
    lines.push("### 마음속에서 부딪히기 쉬운 고민");
    for (const c of personalitySummary.contradictions) {
      lines.push(`- ${c}`);
    }
    lines.push("");
  }

  lines.push("---");
  lines.push("");

  // 2. Chief Chair Executive Verdict
  lines.push("## 2. 총괄 커리어 멘토의 종합 정리");
  lines.push("");
  lines.push(`> ${executiveVerdict}`);
  lines.push("");
  if (weights) {
    lines.push(
      `**점수 반영 비율**: 성향 적합도 ${Math.round(weights.fit * 100)}% · 수입·시장성 ${Math.round(
        weights.profitability * 100
      )}% · 오래가는 힘 ${Math.round(weights.sustainability * 100)}% · 위험 대비 ${Math.round(
        weights.riskResilience * 100
      )}%`
    );
    lines.push("");
  }

  if (Array.isArray(debateResolution) && debateResolution.length > 0) {
    lines.push("### 전문가들의 다른 의견을 이렇게 정리했어요");
    lines.push("");
    for (const resItem of debateResolution) {
      lines.push(`- **함께 고민한 주제**: ${resItem.issue}`);
      if (Array.isArray(resItem.conflictingAgents) && resItem.conflictingAgents.length > 0) {
        lines.push(`  - 함께 논의한 전문가: ${resItem.conflictingAgents.join(" · ")}`);
      }
      lines.push(`  - **정리 결론**: ${resItem.chairDecision}`);
    }
    lines.push("");
  }

  lines.push("---");
  lines.push("");

  // 3. Top Recommendations
  lines.push(`## 3. 나에게 잘 어울리는 추천 직업 TOP ${recommendations.length}`);
  lines.push("");
  for (const rec of recommendations) {
    const ax = rec.axisScores;
    lines.push(`### ${rec.rank}위. ${rec.title} (${rec.cluster}) — 종합 ${rec.weightedTotal}점`);
    lines.push("");
    lines.push(`- **점수 계산**: \`${rec.weightedBreakdown}\``);
    lines.push(
      `- **세부 점수**: 성향 적합도 ${ax.fit} · 수입·성장 ${ax.profitability} · 오래가는 힘 ${ax.sustainability} · 위험 대비 ${ax.riskResilience} (주의 지수 ${ax.rawRisk})`
    );
    if (rec.chairRationale) {
      lines.push(`- **추천해 드리는 이유**: ${rec.chairRationale}`);
    }
    if (rec.agentHighlights) {
      lines.push(`- **함께 추천한 전문가**: ${rec.agentHighlights}`);
    }
    if (rec.entryStrategy) {
      lines.push(`- **가볍게 시작하는 법**: ${rec.entryStrategy}`);
    }
    lines.push("");
    lines.push("#### [미리 챙겨보기] 시작 전 현실 주의점 & 대비 방법");
    for (const risk of rec.devilsAdvocateRisks) {
      lines.push(`- **[${risk.riskType}]** ${risk.description}`);
      lines.push(`  - *이렇게 대비해 보세요*: ${risk.mitigation}`);
    }
    lines.push("");
  }

  lines.push("---");
  lines.push("");

  // 4. 9 Specialist Agent Analyses
  lines.push("## 4. 9명 전문가의 개별 조언");
  lines.push("");
  for (const agent of agentAnalyses) {
    lines.push(`### ${agent.roleTitle} (\`${agent.agentId}\`) — 확신도 ${agent.confidence}%`);
    if (agent.perspectiveFocus) {
      lines.push(`- **살펴본 관점**: ${agent.perspectiveFocus}`);
    }
    lines.push(`- **핵심 의견**: ${agent.stanceSummary}`);
    lines.push("- **이렇게 보았어요**:");
    for (const f of agent.keyFindings) {
      lines.push(`  - ${f}`);
    }
    lines.push("- **추천하는 직업**:");
    for (const p of agent.topPicks) {
      lines.push(`  - **${p.title}** (\`${p.careerId}\`): ${p.reason}`);
    }
    lines.push("- **함께 챙겨볼 점**:");
    for (const c of agent.cautions) {
      lines.push(`  - ${c}`);
    }
    lines.push("");
  }

  lines.push("---");
  lines.push("");

  // 5. 3-Round Cross-Examination Debate
  lines.push("## 5. 9명 전문가의 3단계 솔직한 의견 나눔");
  lines.push("");
  for (const roundNum of [1, 2, 3]) {
    const entries = debateRounds.filter((d) => d.round === roundNum);
    if (entries.length === 0) continue;
    const roundTitle = entries[0].roundTitle || `${roundNum}단계 이야기`;
    lines.push(`### ${roundNum}단계. ${roundTitle}`);
    lines.push("");
    for (const entry of entries) {
      const claimLabel = CLAIM_TYPE_LABELS[entry.claimType] || entry.claimType;
      const targetInfo = entry.targetAgentId ? ` → 함께 이야기한 전문가: \`${entry.targetAgentId}\`` : "";
      const careerInfo = entry.targetCareerId ? ` (직업: \`${entry.targetCareerId}\`)` : "";
      lines.push(`- **[${claimLabel}] ${entry.speakerTitle || entry.speakerId}**${targetInfo}${careerInfo}`);
      lines.push(`  - ${entry.content}`);
    }
    lines.push("");
  }

  lines.push("---");
  lines.push("");

  // 6. Avoidance List
  lines.push("## 6. 피하면 좋은 일과 분위기 (쉽게 지칠 수 있는 곳)");
  lines.push("");
  for (let i = 0; i < avoidList.length; i++) {
    const av = avoidList[i];
    lines.push(`### ${i + 1}. ${av.careerOrEnvironment}`);
    lines.push(`- **왜 잘 안 맞을까요?**: ${av.mismatchMechanism}`);
    lines.push(`- **특히 지치기 쉬운 순간**: ${av.burnoutTrigger}`);
    lines.push(`- **미리 알아챌 수 있는 신호**: ${av.warningSign}`);
    lines.push("");
  }

  lines.push("---");
  lines.push("");

  // 7. 30d / 90d / 1Y Roadmap
  lines.push(`## 7. 차근차근 실천 계획 (기준 목표: ${roadmap.targetCareerTitle || recommendations[0].title})`);
  lines.push("");

  const renderPhase = (heading, items) => {
    lines.push(`### ${heading}`);
    for (const item of items) {
      if (typeof item === "string") {
        lines.push(`- ${item}`);
      } else {
        lines.push(`- **해볼 일**: ${item.action}`);
        if (item.deliverable) lines.push(`  - *만들어볼 것*: ${item.deliverable}`);
        if (item.checkpoint) lines.push(`  - *확인해 볼 기준*: ${item.checkpoint}`);
      }
    }
    lines.push("");
  };

  renderPhase("1단계: 1~30일 (가볍게 시작하고 확인하기)", roadmap.day30);
  renderPhase("2단계: 31~90일 (작은 결과물 만들고 시험해 보기)", roadmap.day90);
  renderPhase("3단계: 3~12개월 (자리 잡고 안정적으로 키우기)", roadmap.year1);

  if (Array.isArray(chairVerdict.careerClusters) && chairVerdict.careerClusters.length > 0) {
    lines.push("---");
    lines.push("");
    lines.push("## 8. 내 성격에 잘 맞는 추천 직업군");
    lines.push("");
    for (const cl of chairVerdict.careerClusters) {
      lines.push(`### ${cl.rank}위. ${cl.clusterName} — 종합 ${cl.clusterScore}점`);
      lines.push(`- **어울리는 이유**: ${cl.fitSummary}`);
      if (Array.isArray(cl.representativeRoles) && cl.representativeRoles.length > 0) {
        lines.push(
          `- **대표 추천 직업**: ${cl.representativeRoles.map((r) => `${r.title}(${r.weightedTotal}점)`).join(", ")}`
        );
      }
      if (cl.clinicSynergy) {
        lines.push(`- **한의원·지금 일과 연결하기**: ${cl.clinicSynergy}`);
      }
      if (cl.watchOut) {
        lines.push(`- **살짝 챙겨볼 점**: ${cl.watchOut}`);
      }
      lines.push("");
    }
  }

  if (chairVerdict.clinicStrategy && typeof chairVerdict.clinicStrategy === "object") {
    const cs = chairVerdict.clinicStrategy;
    lines.push("---");
    lines.push("");
    lines.push("## 9. 내 성격에 딱 맞는 한의원 운영법");
    lines.push("");
    lines.push(`- **어울리는 한의원 운영 유형**: **${cs.directorArchetype}**`);
    if (cs.executiveSummary) {
      lines.push("");
      lines.push(`> ${cs.executiveSummary}`);
      lines.push("");
    }
    if (cs.keyHireRecommendation) {
      lines.push(`### 가장 먼저 함께하면 좋은 파트너: ${cs.keyHireRecommendation.roleTitle}`);
      lines.push(`- **왜 꼭 필요한가요?**: ${cs.keyHireRecommendation.whyNeeded}`);
      lines.push(`- **맡기면 편해지는 일**: ${cs.keyHireRecommendation.delegationScope}`);
      lines.push("");
    }
    if (Array.isArray(cs.pillars) && cs.pillars.length > 0) {
      lines.push("### 한의원을 편하고 탄탄하게 굴리는 6가지 방법");
      for (const p of cs.pillars) {
        lines.push(`- **${p.title}**: ${p.strategy}`);
        if (p.metric) lines.push(`  - *${p.metric}*`);
      }
      lines.push("");
    }
    if (Array.isArray(cs.redTeamWarnings) && cs.redTeamWarnings.length > 0) {
      lines.push("### 미리 챙겨볼 주의점 — 놓치기 쉬운 한의원 운영 고민");
      for (const w of cs.redTeamWarnings) {
        lines.push(`- **[${w.category}]** ${w.risk}`);
        lines.push(`  - *이렇게 지켜 보세요*: ${w.guardrail}`);
      }
      lines.push("");
    }
    if (Array.isArray(cs.quickWins30Days) && cs.quickWins30Days.length > 0) {
      lines.push("### 이번 달(30일)에 가볍게 시작해 볼 3가지");
      for (const q of cs.quickWins30Days) {
        lines.push(`- ${q}`);
      }
      lines.push("");
    }
  }

  if (chairVerdict.proactiveBriefing && typeof chairVerdict.proactiveBriefing === "object") {
    const pb = chairVerdict.proactiveBriefing;
    lines.push("---");
    lines.push("");
    lines.push("## 10. 살아 있는 AI 멘토의 첫마디와 추천 질문");
    lines.push("");
    if (pb.coreInsight) lines.push(`- **핵심 정리**: ${pb.coreInsight}`);
    if (pb.hiddenTension) lines.push(`- **살짝 챙겨볼 점**: ${pb.hiddenTension}`);
    if (pb.clinicOpportunity) lines.push(`- **한의원·확장 아이디어**: ${pb.clinicOpportunity}`);
    if (Array.isArray(pb.proactiveQuestions) && pb.proactiveQuestions.length > 0) {
      lines.push("");
      lines.push("### 이어서 이야기해 보면 좋은 질문");
      for (const q of pb.proactiveQuestions) {
        lines.push(`- ${q}`);
      }
    }
    lines.push("");
  }

  return lines.join("\n");
}
