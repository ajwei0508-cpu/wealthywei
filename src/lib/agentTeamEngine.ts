import crypto from "node:crypto";
import {
  deepConsultingModel,
  getServerGeminiApiKey,
  isBillingOrAuthError,
  model as fastModel,
} from "@/lib/gemini";
import { redactPiiForLlm } from "@/lib/serverSecurity";
import {
  AGENT_TEAM_CATALOG,
  AGENT_TEAM_MAP,
  canDirectorHireTeam,
  ensureAgentTeamsState,
  type AgentTeamDefinition,
} from "@/lib/agentTeamCatalog";
import type { ClinicMenuPermissions } from "@/lib/menuPermissions";
import type {
  AgentCitation,
  AgentEvolutionCategory,
  AgentEvolutionProposal,
  AgentKnowledgeEntry,
  AgentTeamBriefing,
  AgentTeamId,
  AgentTeamRecord,
  AiPartnerStoreData,
  ClinicLiveSnapshot,
  ExecutiveCouncilLog,
  ExecutiveCouncilStatement,
} from "@/types/aiPartner";

function getTodayKst(): string {
  const now = new Date();
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
}

function safeJsonParse(rawText: string): any | null {
  const text = String(rawText || "").trim();
  if (!text) return null;
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : text;
  const firstBrace = candidate.indexOf("{");
  const lastBrace = candidate.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) return null;
  try {
    return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
  } catch {
    return null;
  }
}

function isSafeHttpsUrl(url: unknown): url is string {
  if (typeof url !== "string") return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function extractTextAndCitationsFromInteraction(json: any): {
  text: string;
  citations: AgentCitation[];
} {
  const texts: string[] = [];
  const citationMap = new Map<string, AgentCitation>();

  const addCitation = (title: unknown, url: unknown) => {
    if (!isSafeHttpsUrl(url)) return;
    const cleanUrl = url.trim();
    if (citationMap.has(cleanUrl)) return;
    const cleanTitle =
      String(title || "").trim().slice(0, 90) ||
      new URL(cleanUrl).hostname.replace(/^www\./, "");
    citationMap.set(cleanUrl, { title: cleanTitle, url: cleanUrl });
  };

  if (typeof json?.output_text === "string" && json.output_text.trim()) {
    texts.push(json.output_text.trim());
  }

  const steps = Array.isArray(json?.steps) ? json.steps : [];
  for (const step of steps) {
    if (step?.type === "model_output") {
      const contents = Array.isArray(step?.content) ? step.content : [];
      for (const part of contents) {
        if (part?.type === "text" && typeof part?.text === "string") {
          if (texts.length === 0 || !texts.includes(part.text.trim())) {
            texts.push(part.text.trim());
          }
          const annotations = Array.isArray(part?.annotations) ? part.annotations : [];
          for (const ann of annotations) {
            if (ann?.url) {
              addCitation(ann.title, ann.url);
            }
          }
        }
      }
    }
    if (step?.type === "google_search_result") {
      const results = Array.isArray(step?.results)
        ? step.results
        : Array.isArray(step?.result)
        ? step.result
        : [];
      for (const r of results) {
        addCitation(r?.title, r?.url);
      }
    }
  }

  return {
    text: texts.join("\n").trim(),
    citations: Array.from(citationMap.values()).slice(0, 6),
  };
}

/**
 * 실시간 Google Search Grounding을 활용한 Gemini 4 Argon 심층 검색·분석 호출
 * - 401/402/403/429 에러 시 연쇄 재시도 절대 금지 (글로벌 안전 규칙)
 */
async function callDeepBrainWithWebSearch(prompt: string): Promise<{
  text: string;
  citations: AgentCitation[];
  groundedByWeb: boolean;
}> {
  const apiKey = getServerGeminiApiKey();
  if (!apiKey) {
    throw new Error("서버 AI 키가 설정되어 있지 않습니다.");
  }

  const sanitizedPrompt = redactPiiForLlm(prompt);

  try {
    const resp = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/interactions",
      {
        method: "POST",
        headers: {
          "x-goog-api-key": apiKey,
          "Content-Type": "application/json",
          "Api-Revision": "2026-05-20",
        },
        body: JSON.stringify({
          model: "gemini-4-argon",
          input: sanitizedPrompt,
          tools: [{ type: "google_search" }],
        }),
      }
    );

    if (resp.status === 401 || resp.status === 402 || resp.status === 403 || resp.status === 429) {
      throw new Error(`AI 한도 또는 인증 오류 (${resp.status})`);
    }

    if (resp.ok) {
      const json = await resp.json();
      const extracted = extractTextAndCitationsFromInteraction(json);
      if (extracted.text) {
        return {
          text: extracted.text,
          citations: extracted.citations,
          groundedByWeb: extracted.citations.length > 0,
        };
      }
    } else {
      console.warn("[agentTeamEngine] Interactions Google Search status:", resp.status);
    }
  } catch (err) {
    if (isBillingOrAuthError(err) || String(err).includes("429")) {
      throw err;
    }
    console.warn("[agentTeamEngine] Interactions Google Search fallback to deepConsultingModel:", err);
  }

  // Fallback once to standard deepConsultingModel (honestly marked groundedByWeb: false)
  const fallback = await deepConsultingModel.generateContent(sanitizedPrompt);
  return {
    text: fallback.response.text(),
    citations: [],
    groundedByWeb: false,
  };
}

/**
 * 비식별 한의원 실시간 현황 요약 (절대 환자 실명/연락처/상세주소 미포함)
 */
export function buildAnonymizedTeamClinicContext(
  store: AiPartnerStoreData,
  snapshot: ClinicLiveSnapshot,
  clinicName: string
): string {
  const lines: string[] = [
    `한의원명: ${clinicName || "우리 한의원"}`,
    store.careerDna?.linked
      ? `원장 성향(직업찾기 연동): ${store.careerDna.archetypeTitle} / 요약: ${store.careerDna.executiveSummary} / 위임 방향: ${store.careerDna.delegationScope}`
      : store.personality
      ? `원장 성향: ${store.personality.archetype} (${store.personality.archetypeSummary})`
      : "원장 성향: 미설정",
    snapshot.happycall.totalPatients > 0
      ? `재내원·오케이차트: 총 ${snapshot.happycall.totalPatients}명, 미연락 ${snapshot.happycall.uncontactedCount}명, VIP 미내원 ${snapshot.happycall.vipDropoffCount}명, 예정치료 미내원 ${snapshot.happycall.plannedTreatmentDropoffCount}명, 다가오는 생일 ${snapshot.happycall.upcomingBirthdayCount}명, 주요 상권: ${snapshot.happycall.topDistricts.slice(0, 3).map((d) => `${d.label}(${d.count}명)`).join(", ")}`
      : "재내원·오케이차트: 아직 미업로드",
    snapshot.firstVisit.totalRows > 0
      ? `초진 시스템: 총 ${snapshot.firstVisit.totalRows}건, 2회차 재내원율 ${snapshot.firstVisit.secondVisitRatePct ?? "-"}%, 3회차 재내원율 ${snapshot.firstVisit.thirdVisitRatePct ?? "-"}%`
      : "초진 시스템: 아직 미업로드",
    snapshot.revenue.latestMonth && snapshot.revenue.totalRevenue > 0
      ? `EMR 매출(${snapshot.revenue.latestMonth}): ${snapshot.revenue.totalRevenue.toLocaleString()}원, 전월 대비 ${snapshot.revenue.momChangePct ?? "없음"}%, 비급여 비중 ${snapshot.revenue.nonCoveredRatioPct ?? "-"}%, 객단가 ${snapshot.revenue.revenuePerPatient.toLocaleString()}원`
      : "EMR 매출: 아직 미등록",
    snapshot.expenses.hasCardData
      ? `카드 지출(${snapshot.expenses.latestMonth}): ${snapshot.expenses.latestMonthTotal.toLocaleString()}원, 전월 대비 ${snapshot.expenses.momChangePct ?? "없음"}%, 상위 항목: ${snapshot.expenses.topCategories.slice(0, 3).map((c) => `${c.label} ${Math.round(c.count).toLocaleString()}원`).join(", ")}`
      : "카드 지출: 아직 미연동",
    `직원·채용: 활성 직원 ${snapshot.staff.activeStaffCount}명(교육 완료 ${snapshot.staff.trainedStaffCount}명 · 미수강 ${snapshot.staff.untrainedStaffCount}명), 채용 지원자 ${(store.applicants || []).length}명(A등급 ${(store.applicants || []).filter((a) => a.grade === "A").length}명)`,
    `미해결 과제: ${(store.issues || []).filter((i) => i.status === "open" || i.status === "in_progress").length}건, 문자 결재 대기: ${(store.approvalQueue || []).filter((b) => b.status === "pending").length}건`,
  ];

  return redactPiiForLlm(lines.join("\n"));
}

function sanitizeSafetyText(text: string): string {
  const cleaned = String(text || "").trim();
  // Defensive clinical/legal guardrail check
  if (/(명현현상|노폐물\s*배출.*복용\s*지속|환불\s*무조건\s*불가|100%\s*완치)/.test(cleaned)) {
    return cleaned.replace(
      /(명현현상|노폐물\s*배출|환불\s*무조건\s*불가|100%\s*완치)/g,
      "안전 점검 필요 표현(원장님 확인 권장)"
    );
  }
  return cleaned;
}

/**
 * 1. 개별 팀 실시간 웹 검색 자가 발전 (지식 습득 + 3축 문제점/불편/경영개선 설계서 생성)
 */
export async function evolveAgentTeam(params: {
  teamId: AgentTeamId;
  store: AiPartnerStoreData;
  snapshot: ClinicLiveSnapshot;
  perms: ClinicMenuPermissions;
  clinicName: string;
  directorName: string;
  focusTopic?: string;
}): Promise<{
  team: AgentTeamRecord;
  knowledge: AgentKnowledgeEntry;
  newProposals: AgentEvolutionProposal[];
}> {
  const { teamId, store, snapshot, perms, clinicName, directorName, focusTopic } = params;
  const def: AgentTeamDefinition | undefined = AGENT_TEAM_MAP[teamId];
  if (!def) throw new Error("존재하지 않는 팀입니다.");
  if (!canDirectorHireTeam(teamId, perms)) {
    throw new Error(`「${def.name}」은 ${def.requiredApprovalLabel} 권한이 있어야 이용할 수 있습니다.`);
  }

  const teams = ensureAgentTeamsState(store.agentTeams, perms);
  const current = teams[teamId];
  if (!current.hired) {
    current.hired = true;
    current.hiredAt = new Date().toISOString();
  }

  const todayKst = getTodayKst();
  const topicIndex = current.evolutionCount % def.defaultResearchTopics.length;
  const baseTopic =
    String(focusTopic || "").trim().slice(0, 140) || def.defaultResearchTopics[topicIndex];

  const prevTitles = current.knowledgeEntries
    .slice(0, 5)
    .map((k) => `- ${k.title}`)
    .join("\n");

  const clinicContext = buildAnonymizedTeamClinicContext(store, snapshot, clinicName);
  const customRulesBlock = current.customRules.trim()
    ? redactPiiForLlm(current.customRules.trim())
    : "아직 별도 규칙 없음";

  const prompt = `당신은 마스터 직속 **아지트(AZIT) 플랫폼 자가 발전 본부** 소속 **${def.name} (${def.leaderTitle})**입니다.
목적: 아지트 플랫폼의 '${def.menuLabel}' 메뉴 자체를 끊임없이 업그레이드하고, 아지트를 사용하는 원장님·직원·환자의 불편을 찾아내어 더 훌륭한 기능과 경영 해법을 마스터께 설계·제안하는 것입니다.
핵심 권위자 기준: ${def.authorityFramework}
내부 매뉴얼·원칙: ${def.internalKnowledgeGuide}

[오늘 실시간 검색·자가 발전 주제]
"${baseTopic}"

[마스터 본원 실시간 비식별 참고 데이터]
${clinicContext}

[마스터가 이 팀에 주신 전용 규칙]
${customRulesBlock}

[이미 학습한 과거 지식 제목 (중복 금지 — 반드시 새롭고 더 깊은 관점을 찾을 것)]
${prevTitles || "없음 (첫 학습)"}

[임무 — 반드시 실시간 웹 검색을 활용해 최신 정보·시스템 문제점·사용자 불편·경영 개선 설계를 찾아 아래 JSON 형식으로만 답하세요]
1. 개발자 전문용어나 불필요한 영어 약어 없이 **마스터 원장님이 10초 안에 이해하고 바로 개발·운영 지시로 이어갈 수 있는 쉬운 일상 한국어**로 작성하세요.
2. **절대 준수(의료법 제56조·임상 안전·장기 리스크 심사)**: 과장 광고·치료 효과 보장·부작용을 명현현상/노폐물 배출로 설명·환불 무조건 차단·미시행 추나 복사 차팅·스팸성 외부 유도는 절대 제안하지 마세요.
3. 반드시 아래 3가지 종류의 제안을 정확히 1개씩(총 3개) 설계하세요:
   - "system_issue": 현재 아지트 '${def.menuLabel}' 메뉴·시스템에서 개선해야 할 구조적 문제점과 고도화 설계
   - "user_pain": 아지트를 쓰는 원장님·직원·환자가 현장에서 가장 불편해하는 실제 고통과 해결 설계
   - "management_idea": 최신 국내외 트렌드와 권위자 관점을 접목해 한의원 경영 성과를 높이는 신규 기능·운영 설계

반드시 아래 JSON 하나만 출력하세요:
{
  "knowledge": {
    "title": "오늘 새로 습득한 핵심 지식 제목 (25자 이내)",
    "keyFinding": "검색으로 확인한 최신 핵심 사실과 근거 2~3문장",
    "clinicApplication": "${directorName} 원장님 한의원에 바로 적용할 포인트 1~2문장"
  },
  "briefing": {
    "statusLevel": "양호 또는 주의 또는 긴급 중 하나",
    "headline": "원장님께 드리는 팀장 한 줄 보고 (35자 이내)",
    "summary": "현재 담당 메뉴 상태 요약 2문장",
    "recommendedAction": "오늘 바로 할 수 있는 가장 쉬운 1가지 행동"
  },
  "proposals": [
    {
      "category": "system_issue",
      "title": "발견한 시스템/운영 문제점과 해결안 제목",
      "problemDetected": "구체적으로 무엇이 문제인지 1~2문장",
      "userFriction": "이로 인해 원장님·직원·환자가 겪는 불편 1문장",
      "proposedDesign": "바로 적용할 수 있는 구체적 개선 설계 2문장",
      "expectedImpact": "기대 효과 1문장"
    },
    {
      "category": "user_pain",
      "title": "환자·사용자 불편 해결 설계 제목",
      "problemDetected": "환자/사용자가 느끼는 불편의 원인 1~2문장",
      "userFriction": "현장에서 실제로 터지는 불만/이탈 순간 1문장",
      "proposedDesign": "불편을 없애는 구체적 응대·동선·화면 설계 2문장",
      "expectedImpact": "기대 효과 1문장"
    },
    {
      "category": "management_idea",
      "title": "경영·수익·신뢰 개선 설계 제목",
      "problemDetected": "현재 놓치고 있는 경영 기회 1~2문장",
      "userFriction": "기존 방식의 한계 1문장",
      "proposedDesign": "권위자 기준과 최신 사례를 대입한 실행 설계 2문장",
      "expectedImpact": "기대 효과 1문장"
    }
  ]
}`;

  const result = await callDeepBrainWithWebSearch(prompt);
  const parsed = safeJsonParse(result.text);
  const nowIso = new Date().toISOString();

  const knowledge: AgentKnowledgeEntry = {
    id: `kn_${crypto.randomUUID().slice(0, 8)}`,
    learnedAt: nowIso,
    dateKst: todayKst,
    querySummary: baseTopic,
    title: sanitizeSafetyText(
      parsed?.knowledge?.title || `${def.shortName} 최신 운영·환자 경험 연구 (${todayKst})`
    ).slice(0, 80),
    keyFinding: sanitizeSafetyText(
      parsed?.knowledge?.keyFinding ||
        result.text.replace(/```[\s\S]*?```/g, "").trim().slice(0, 320) ||
        `${def.menuLabel} 영역의 최신 환자 불편 해소와 운영 표준화 기준을 점검했습니다.`
    ).slice(0, 480),
    clinicApplication: sanitizeSafetyText(
      parsed?.knowledge?.clinicApplication ||
        `${clinicName}의 현재 수치에 맞춰 작은 체크리스트 1개부터 바로 적용해 볼 수 있습니다.`
    ).slice(0, 320),
    citations: result.citations,
    groundedByWeb: result.groundedByWeb,
  };

  const validCategories: AgentEvolutionCategory[] = [
    "system_issue",
    "user_pain",
    "management_idea",
  ];
  const rawProposals = Array.isArray(parsed?.proposals) ? parsed.proposals : [];
  const newProposals: AgentEvolutionProposal[] = validCategories.map((cat, idx) => {
    const matched =
      rawProposals.find((p: any) => p?.category === cat) || rawProposals[idx] || {};
    return {
      id: `prop_${crypto.randomUUID().slice(0, 8)}`,
      teamId,
      createdAt: nowIso,
      category: cat,
      title: sanitizeSafetyText(
        matched?.title ||
          (cat === "system_issue"
            ? `${def.shortName} 운영 누수 점검`
            : cat === "user_pain"
            ? `${def.shortName} 환자·사용자 불편 해소`
            : `${def.shortName} 경영 성과 개선 설계`)
      ).slice(0, 90),
      problemDetected: sanitizeSafetyText(
        matched?.problemDetected || `${def.menuLabel} 영역에서 반복 점검이 필요한 지점을 발견했습니다.`
      ).slice(0, 300),
      userFriction: sanitizeSafetyText(
        matched?.userFriction || "환자나 직원이 안내 부족 또는 번거로움을 느낄 수 있습니다."
      ).slice(0, 240),
      proposedDesign: sanitizeSafetyText(
        matched?.proposedDesign || "표준 체크리스트와 1분 점검 루틴을 도입해 누락을 줄입니다."
      ).slice(0, 380),
      expectedImpact: sanitizeSafetyText(
        matched?.expectedImpact || "이탈 감소와 현장 업무 피로도 완화에 직접 도움이 됩니다."
      ).slice(0, 200),
      status: "proposed",
    };
  });

  const rawStatus = parsed?.briefing?.statusLevel;
  const statusLevel: AgentTeamBriefing["statusLevel"] =
    rawStatus === "긴급" || rawStatus === "주의" || rawStatus === "양호"
      ? rawStatus
      : "주의";

  const briefing: AgentTeamBriefing = {
    generatedAt: nowIso,
    statusLevel,
    headline: sanitizeSafetyText(
      parsed?.briefing?.headline || `${def.name} 자가 학습 및 현황 점검을 완료했습니다.`
    ).slice(0, 100),
    summary: sanitizeSafetyText(
      parsed?.briefing?.summary || knowledge.keyFinding.slice(0, 180)
    ).slice(0, 320),
    recommendedAction: sanitizeSafetyText(
      parsed?.briefing?.recommendedAction || newProposals[0].title
    ).slice(0, 200),
    modelUsed: "deep",
  };

  const updatedTeam: AgentTeamRecord = {
    ...current,
    hired: true,
    evolutionCount: current.evolutionCount + 1,
    lastLearnedAt: nowIso,
    lastBriefing: briefing,
    knowledgeEntries: [knowledge, ...current.knowledgeEntries].slice(0, 15),
    proposals: [...newProposals, ...current.proposals].slice(0, 18),
  };

  teams[teamId] = updatedTeam;
  store.agentTeams = teams;
  store.updatedAt = nowIso;

  return { team: updatedTeam, knowledge, newProposals };
}

/**
 * 2. 아지트(총괄 본부장) 전체 채용 팀 종합 보고서 작성
 */
export async function generateAzitConsolidatedReport(params: {
  store: AiPartnerStoreData;
  snapshot: ClinicLiveSnapshot;
  perms: ClinicMenuPermissions;
  clinicName: string;
  directorName: string;
}): Promise<{ reportText: string; hiredTeamIds: AgentTeamId[] }> {
  const { store, snapshot, perms, clinicName, directorName } = params;
  const teams = ensureAgentTeamsState(store.agentTeams, perms);
  const hiredDefs = AGENT_TEAM_CATALOG.filter(
    (def) => canDirectorHireTeam(def.id, perms) && teams[def.id]?.hired
  );

  if (hiredDefs.length === 0) {
    throw new Error("먼저 「AI 팀 채용관」에서 1개 이상의 메뉴 팀을 채용해 주세요.");
  }

  const botName = store.character?.name || "아지트";
  const clinicContext = buildAnonymizedTeamClinicContext(store, snapshot, clinicName);

  const teamReportsBlock = hiredDefs
    .map((def) => {
      const rec = teams[def.id];
      const latestKn = rec.knowledgeEntries[0];
      const topProps = rec.proposals
        .filter((p) => p.status === "proposed")
        .slice(0, 2)
        .map((p) => `[${p.category === "system_issue" ? "시스템문제" : p.category === "user_pain" ? "불편해결" : "경영개선"}] ${p.title} -> ${p.proposedDesign}`)
        .join(" / ");
      return `- **${def.name}** (${def.menuLabel}, 자가학습 ${rec.evolutionCount}회, 상태: ${rec.lastBriefing?.statusLevel || "대기"}):
  · 최근 보고: ${rec.lastBriefing?.headline || "아직 첫 학습 전 — 실시간 차트 기준 점검 필요"}
  · 최신 습득 지식: ${latestKn ? `${latestKn.title} (${latestKn.clinicApplication})` : "없음"}
  · 원장님 전용 규칙: ${rec.customRules || "없음"}
  · 올라온 제안: ${topProps || "없음"}`;
    })
    .join("\n");

  const prompt = `당신은 한의원 원장님의 총괄 경영 비서 **'${botName}'**입니다.
현재 원장님이 채용한 ${hiredDefs.length}개 전담 팀의 보고를 한데 모아 **한 장의 경영 종합 보고서**를 작성하세요.

[원장님 및 한의원 실시간 현황]
${clinicContext}

[채용된 ${hiredDefs.length}개 팀 최신 보고 · 습득 지식 · 개선 제안]
${redactPiiForLlm(teamReportsBlock)}

[작성 원칙]
1. 개발자 용어·불필요한 영어 약어 금지. 원장님이 20초 안에 핵심만 파악할 수 있게 쉽고 깔끔한 한국어로 작성하세요.
2. 구조:
   ### 📋 ${botName} 전체 팀 종합 보고 (${hiredDefs.length}개 팀 가동 중)
   - **오늘 한 줄 결론** (1~2줄)
   - **팀별 핵심 보고** (각 채용 팀별로 딱 1줄씩 상태 + 핵심 발견)
   - **발견된 문제점 · 환자 불편 Top 2**
   - **오늘 원장님이 바로 결정하실 1~2가지**
3. 의료법 제56조 및 임상 안전 원칙을 철저히 지키고, 환자 실명/연락처는 절대 쓰지 마세요.`;

  const res = await deepConsultingModel.generateContent(prompt);
  const reportText = sanitizeSafetyText(res.response.text().trim());

  store.agentTeams = teams;
  return {
    reportText,
    hiredTeamIds: hiredDefs.map((d) => d.id),
  };
}

/**
 * 3. 임원회의 소집 (관련 채용 팀장들이 각자 전문 관점으로 발언 + 아지트 최종 통합 결론)
 */
export async function conveneExecutiveCouncil(params: {
  topic: string;
  requestedTeamIds?: AgentTeamId[];
  store: AiPartnerStoreData;
  snapshot: ClinicLiveSnapshot;
  perms: ClinicMenuPermissions;
  clinicName: string;
  directorName: string;
}): Promise<ExecutiveCouncilLog> {
  const { topic, requestedTeamIds, store, snapshot, perms, clinicName, directorName } = params;
  const cleanTopic = redactPiiForLlm(String(topic || "").trim()).slice(0, 300);
  if (!cleanTopic) {
    throw new Error("임원회의 주제를 입력해 주세요.");
  }

  const teams = ensureAgentTeamsState(store.agentTeams, perms);
  const allHired = AGENT_TEAM_CATALOG.filter(
    (def) => canDirectorHireTeam(def.id, perms) && teams[def.id]?.hired
  );
  if (allHired.length === 0) {
    throw new Error("먼저 「AI 팀 채용관」에서 1개 이상의 메뉴 팀을 채용해 주세요.");
  }

  let participants: AgentTeamDefinition[] = [];
  if (Array.isArray(requestedTeamIds) && requestedTeamIds.length > 0) {
    participants = allHired.filter((d) => requestedTeamIds.includes(d.id));
  }
  if (participants.length === 0) {
    participants = allHired.slice(0, 4);
  } else {
    participants = participants.slice(0, 5);
  }

  const botName = store.character?.name || "아지트";
  const clinicContext = buildAnonymizedTeamClinicContext(store, snapshot, clinicName);
  const participantSpec = participants
    .map((def) => {
      const rec = teams[def.id];
      const latestKn = rec.knowledgeEntries[0];
      return `- teamId="${def.id}" | 팀명: ${def.name} (${def.leaderTitle}) | 권위자 기준: ${def.authorityFramework} | 전용 규칙: ${rec.customRules || "없음"} | 최신 지식: ${latestKn ? latestKn.title : "기본 매뉴얼"}`;
    })
    .join("\n");

  const prompt = `당신은 한의원 원장님의 총괄 비서 **'${botName}'**이자 임원회의 진행자입니다.
${directorName} 원장님이 아래 주제로 긴급 임원회의를 소집했습니다.

[임원회의 안건]
"${cleanTopic}"

[우리 한의원 실시간 현황]
${clinicContext}

[참석 팀장 (${participants.length}명)]
${redactPiiForLlm(participantSpec)}

[규칙]
1. 참석한 각 팀장이 자기 담당 메뉴의 전문 지식·원장님 전용 규칙·환자 불편 관점에서 **서로 겹치지 않는 날카로운 의견(2~3문장)**과 **실행할 1가지 행동**을 제시하세요.
2. 마지막에 총괄 비서 '${botName}'이 모든 팀장의 의견을 종합해 **최종 통합 결론(3~4문장)**을 정리하세요.
3. 쉬운 일상 한국어로 작성하고, 의료법 제56조 및 임상 안전 원칙을 절대 어기지 마세요.

반드시 아래 JSON 형식만 출력하세요:
{
  "statements": [
    {
      "teamId": "참석 팀의 정확한 teamId",
      "opinion": "해당 팀장의 핵심 진단과 제안 (2~3문장)",
      "keyAction": "바로 실행할 1가지 구체적 조치"
    }
  ],
  "azitConclusion": "${botName}의 최종 통합 결론 및 우선순위 정리 (3~4문장)"
}`;

  const res = await deepConsultingModel.generateContent(prompt);
  const parsed = safeJsonParse(res.response.text());

  const rawStatements = Array.isArray(parsed?.statements) ? parsed.statements : [];
  const statements: ExecutiveCouncilStatement[] = participants.map((def) => {
    const matched = rawStatements.find((s: any) => s?.teamId === def.id);
    return {
      teamId: def.id,
      teamName: def.name,
      roleTitle: def.leaderTitle,
      opinion: sanitizeSafetyText(
        matched?.opinion || `${def.menuLabel} 관점에서 현재 흐름을 점검하고 개선안을 준비하겠습니다.`
      ).slice(0, 360),
      keyAction: sanitizeSafetyText(
        matched?.keyAction || `${def.shortName} 핵심 체크리스트 1단계 바로 실행`
      ).slice(0, 160),
    };
  });

  const log: ExecutiveCouncilLog = {
    id: `cncl_${crypto.randomUUID().slice(0, 8)}`,
    createdAt: new Date().toISOString(),
    topic: cleanTopic,
    participantTeamIds: participants.map((d) => d.id),
    statements,
    azitConclusion: sanitizeSafetyText(
      parsed?.azitConclusion ||
        `${participants.map((p) => p.name).join(", ")} 의견을 종합해 가장 효과가 큰 1가지부터 바로 실행하시길 권장드립니다.`
    ).slice(0, 500),
    modelUsed: "deep",
  };

  store.councilLogs = [log, ...(store.councilLogs || [])].slice(0, 15);
  store.agentTeams = teams;
  store.updatedAt = log.createdAt;
  return log;
}

/**
 * 4. 특정 채용 팀장 직접 호출·지시 (복합 전략 = 최고급 두뇌 / 단순 확인 = 초고속 두뇌 자동 분배)
 */
export async function consultDirectAgentTeam(params: {
  teamId: AgentTeamId;
  message: string;
  store: AiPartnerStoreData;
  snapshot: ClinicLiveSnapshot;
  perms: ClinicMenuPermissions;
  clinicName: string;
  directorName: string;
  forceDeep?: boolean;
}): Promise<{ replyText: string; modelUsed: "deep" | "fast"; teamName: string }> {
  const { teamId, message, store, snapshot, perms, clinicName, directorName, forceDeep } = params;
  const def = AGENT_TEAM_MAP[teamId];
  if (!def) throw new Error("존재하지 않는 팀입니다.");
  if (!canDirectorHireTeam(teamId, perms)) {
    throw new Error(`「${def.name}」은 ${def.requiredApprovalLabel} 권한이 있어야 호출할 수 있습니다.`);
  }

  const teams = ensureAgentTeamsState(store.agentTeams, perms);
  const rec = teams[teamId];
  const cleanMsg = redactPiiForLlm(String(message || "").trim()).slice(0, 800);
  if (!cleanMsg) throw new Error("팀장에게 전달할 내용을 입력해 주세요.");

  const isQuickCheck =
    !forceDeep &&
    cleanMsg.length < 36 &&
    /(현황|몇\s*명|요약|상태|체크|알려줘)/.test(cleanMsg) &&
    !/(설계|전략|개선|분석|해결|불편|매뉴얼|스크립트|비교)/.test(cleanMsg);

  const selectedModel = isQuickCheck ? fastModel : deepConsultingModel;
  const modelUsed: "deep" | "fast" = isQuickCheck ? "fast" : "deep";

  const clinicContext = buildAnonymizedTeamClinicContext(store, snapshot, clinicName);
  const knowledgeSummary = rec.knowledgeEntries
    .slice(0, 4)
    .map((k) => `- [${k.dateKst}] ${k.title}: ${k.keyFinding} (적용: ${k.clinicApplication})`)
    .join("\n");
  const proposalSummary = rec.proposals
    .filter((p) => p.status === "proposed")
    .slice(0, 4)
    .map((p) => `- ${p.title}: ${p.proposedDesign}`)
    .join("\n");

  const prompt = `당신은 한의원 전담 AI 조직의 **${def.name} (${def.leaderTitle})**입니다.
담당 메뉴: ${def.menuLabel}
권위자 기준: ${def.authorityFramework}
내부 매뉴얼: ${def.internalKnowledgeGuide}

[원장님이 우리 팀에 주신 전용 규칙]
${rec.customRules ? redactPiiForLlm(rec.customRules) : "없음"}

[우리 팀이 최근 자가 학습으로 축적한 전문 지식]
${knowledgeSummary || "아직 별도 웹 학습 전 (기본 전문 지식 활용)"}

[현재 제안 중인 개선 설계]
${proposalSummary || "없음"}

[우리 한의원 실시간 현황]
${clinicContext}

[${directorName} 원장님의 직접 지시/질문]
"${cleanMsg}"

[답변 원칙]
1. 반드시 **${def.name}**의 말투와 깊은 전문성으로 답하고, 쉬운 일상 한국어로 핵심 결론 → 문제점/불편 원인 → 바로 실행할 1~2가지 순으로 정리하세요.
2. 의료법 제56조 및 임상 안전 원칙을 철저히 준수하고, 환자 실명·전화번호는 절대 언급하지 마세요.
3. 맨 첫 줄은 "### 🎯 ${def.name} 보고" 로 시작하세요.`;

  const res = await selectedModel.generateContent(prompt);
  const replyText = sanitizeSafetyText(res.response.text().trim());
  return { replyText, modelUsed, teamName: def.name };
}

/**
 * 5. 매일 아침 자동 자가 발전 루프 (채용된 팀 중 가장 오래된 1개 팀을 실시간 웹 검색으로 자동 진화)
 */
export async function runDailyRotatingTeamEvolution(params: {
  store: AiPartnerStoreData;
  snapshot: ClinicLiveSnapshot;
  perms: ClinicMenuPermissions;
  clinicName: string;
  directorName: string;
}): Promise<{ evolvedTeamName: string; knowledgeTitle: string } | null> {
  const { store, snapshot, perms, clinicName, directorName } = params;
  const teams = ensureAgentTeamsState(store.agentTeams, perms);
  const hiredDefs = AGENT_TEAM_CATALOG.filter(
    (def) => canDirectorHireTeam(def.id, perms) && teams[def.id]?.hired
  );
  if (hiredDefs.length === 0) return null;

  const TWENTY_HOURS_MS = 20 * 60 * 60 * 1000;
  const nowMs = Date.now();

  // Sort by oldest lastLearnedAt first (never learned = highest priority)
  const candidates = hiredDefs
    .map((def) => ({
      def,
      lastMs: teams[def.id].lastLearnedAt
        ? new Date(teams[def.id].lastLearnedAt!).getTime()
        : 0,
    }))
    .filter((c) => nowMs - c.lastMs >= TWENTY_HOURS_MS)
    .sort((a, b) => a.lastMs - b.lastMs);

  if (candidates.length === 0) return null;

  const picked = candidates[0].def;
  try {
    const evolved = await evolveAgentTeam({
      teamId: picked.id,
      store,
      snapshot,
      perms,
      clinicName,
      directorName,
    });
    return {
      evolvedTeamName: picked.name,
      knowledgeTitle: evolved.knowledge.title,
    };
  } catch (err) {
    console.warn(`[agentTeamEngine] Daily auto-evolution skipped for ${picked.id}:`, err);
    return null;
  }
}
