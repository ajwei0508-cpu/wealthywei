// Active Living Career & Korean Medicine Clinic Advisory Brain (살아 있는 능동적 AI 두뇌 v2.1)
// Grounded in the user's exact profiling scores, report results & clicked focusedContext;
// speaks like an empathetic, sharp human executive mentor with active brain reasoning.

import {
  AGENT_DEFINITIONS,
  AGENT_MAP,
  ENERGY_DRAIN_OPTIONS,
  ENERGY_RECHARGE_OPTIONS,
  TRAIT_DEFINITIONS
} from "../schema/profiling.js";
import { validateAiConfig, parseLlmJsonResponse } from "./llmConnector.js";
import { runLocalPipeline } from "./localPipeline.js";

const RECHARGE_LABEL_MAP = Object.fromEntries(ENERGY_RECHARGE_OPTIONS.map((o) => [o.id, o.label]));
const DRAIN_LABEL_MAP = Object.fromEntries(ENERGY_DRAIN_OPTIONS.map((o) => [o.id, o.label]));

function createBrainError(code, message, status = 400, extra = {}) {
  const err = new Error(message);
  err.code = code;
  err.status = status;
  if (extra.details) err.details = extra.details;
  if (extra.fallbackAvailable !== undefined) err.fallbackAvailable = extra.fallbackAvailable;
  return err;
}

function buildFallbackReason(errorCode) {
  switch (errorCode) {
    case "MISSING_API_KEY":
      return "외부 AI 키가 없어서 내장된 기본 무료 AI 멘토로 대화를 이어갈게요.";
    case "AUTH_ERROR":
      return "외부 AI 연결 인증이 잠시 안 되어, 대화 내용은 그대로 지키고 기본 무료 AI 멘토로 바꿔서 답해 드렸어요.";
    case "RATE_LIMIT":
      return "외부 AI 사용 한도가 잠시 다 차서 기본 무료 AI 멘토로 바꿔서 답해 드렸어요.";
    case "TIMEOUT":
      return "외부 AI 응답이 조금 길어져서 기다리지 않으시도록 기본 무료 AI 멘토로 답해 드렸어요.";
    case "SCHEMA_ERROR":
      return "외부 AI 응답 형식이 잠시 어긋나서 기본 무료 AI 멘토로 안전하게 답해 드렸어요.";
    default:
      return "외부 AI 연결이 잠시 원활하지 않아 기본 무료 AI 멘토로 안전하게 답해 드렸어요.";
  }
}

function resolveAgentMeta(rawId, rawTitle) {
  if (typeof rawId === "string" && AGENT_MAP[rawId.trim()]) {
    return AGENT_MAP[rawId.trim()];
  }
  if (typeof rawTitle === "string" && rawTitle.trim()) {
    const t = rawTitle.trim();
    return AGENT_DEFINITIONS.find((a) => a.roleTitle === t || t.includes(a.roleTitle)) || null;
  }
  return null;
}

function validateChatMessages(rawMessages) {
  if (!Array.isArray(rawMessages) || rawMessages.length === 0) {
    throw createBrainError("INVALID_CHAT_REQUEST", "대화 메시지(messages)는 최소 1개 이상 포함되어야 합니다.", 400);
  }
  if (rawMessages.length > 30) {
    throw createBrainError("INVALID_CHAT_REQUEST", "한 번에 전송할 수 있는 대화 기록은 최대 30턴입니다.", 400);
  }
  const normalized = [];
  for (const msg of rawMessages) {
    if (!msg || typeof msg !== "object") {
      throw createBrainError("INVALID_CHAT_REQUEST", "메시지 항목 형식이 올바르지 않습니다.", 400);
    }
    const role = msg.role === "assistant" ? "assistant" : msg.role === "user" ? "user" : null;
    if (!role) {
      throw createBrainError("INVALID_CHAT_REQUEST", "메시지 role은 'user' 또는 'assistant'여야 합니다.", 400);
    }
    const content = typeof msg.content === "string" ? msg.content.trim() : "";
    if (!content) {
      throw createBrainError("INVALID_CHAT_REQUEST", "메시지 내용(content)이 비어 있습니다.", 400);
    }
    if (content.length > 2000) {
      throw createBrainError("INVALID_CHAT_REQUEST", "개별 메시지는 2,000자 이하로 입력해 주세요.", 400);
    }
    normalized.push({ role, content });
  }
  if (normalized[normalized.length - 1].role !== "user") {
    throw createBrainError("INVALID_CHAT_REQUEST", "마지막 메시지는 사용자 질문(role='user')이어야 합니다.", 400);
  }
  return normalized;
}

function sanitizeFocusedContext(rawFocus) {
  if (!rawFocus || typeof rawFocus !== "object" || Array.isArray(rawFocus)) return null;
  const title = typeof rawFocus.title === "string" ? rawFocus.title.trim().slice(0, 160) : "";
  const type = typeof rawFocus.type === "string" ? rawFocus.type.trim().slice(0, 60) : "";
  const summary = typeof rawFocus.summary === "string" ? rawFocus.summary.trim().slice(0, 600) : "";
  if (!title && !summary) return null;
  return { type: type || "result_item", title, summary };
}

function extractInsightsFromUserText(userText, existingMemory = []) {
  const memSet = new Set((existingMemory || []).map((x) => String(x).trim()));
  const insights = [];
  const text = userText.trim();

  const staffMatch = text.match(/직원\s*(\d+\s*명)/);
  if (staffMatch) {
    insights.push(`현재 원내 인력 규모: 직원 ${staffMatch[1]}`);
  }
  const specialtyMatches = ["다이어트", "탈모", "피부", "리프팅", "통증", "교통사고", "자보", "비만", "소아", "여성", "보약", "추나", "도수"].filter((kw) =>
    text.includes(kw)
  );
  if (specialtyMatches.length > 0) {
    insights.push(`관심·주력 진료 영역: ${specialtyMatches.slice(0, 3).join(", ")}`);
  }
  if (/상담|클로징|초진/.test(text) && /힘들|지치|부담|고민|어렵|싫/.test(text)) {
    insights.push("핵심 피로 포인트: 초진 상담·설득 과정의 에너지 소진");
  } else if (/직원|인력|실장|채용|관리|이직/.test(text) && /힘들|고민|어렵|갈등|스트레스/.test(text)) {
    insights.push("핵심 피로 포인트: 직원 관리·위임 및 조직 운영 마찰");
  } else if (/마케팅|신환|유입|블로그|유튜브|광고/.test(text)) {
    insights.push("핵심 성장 과제: 성격에 맞는 지속 가능 환자 유입·브랜딩 구축");
  }
  if (/부업|확장|창업|saas|앱|프로그램|브랜드|강의|컨설팅|자동화/i.test(text)) {
    insights.push("확장 지향: 진료실 외 자산형·자동화 수익 파이프라인 탐색");
  }

  return insights.filter((x) => !memSet.has(x)).slice(0, 2);
}

function buildGroundedEvidenceList({ profile, report, focusedContext }) {
  const evidence = [];
  const traits = report?.profilingSummary?.effectiveTraits || profile?.traits || {};
  const chair = report?.chairVerdict || {};
  const topCluster = chair.careerClusters?.[0];
  const topRec = chair.recommendations?.[0];
  const cs = chair.clinicStrategy;
  const drainIds = profile?.energy?.drain || [];
  const rechargeIds = profile?.energy?.recharge || [];

  if (focusedContext?.title) {
    evidence.push(`선택한 결과 항목: ${focusedContext.title}`);
  }
  // Pick top 2 most extreme personality traits (furthest from 50)
  const extremeTraits = TRAIT_DEFINITIONS.map((d) => ({
    label: d.label,
    score: traits[d.key] ?? 50,
    dist: Math.abs((traits[d.key] ?? 50) - 50)
  }))
    .sort((a, b) => b.dist - a.dist)
    .slice(0, 2);

  for (const et of extremeTraits) {
    evidence.push(`${et.label} ${et.score}점`);
  }
  if (rechargeIds[0] && RECHARGE_LABEL_MAP[rechargeIds[0]]) {
    evidence.push(`충전 요인: ${RECHARGE_LABEL_MAP[rechargeIds[0]]}`);
  }
  if (drainIds[0] && DRAIN_LABEL_MAP[drainIds[0]]) {
    evidence.push(`방전 요인: ${DRAIN_LABEL_MAP[drainIds[0]]}`);
  }
  if (topCluster?.clusterName) {
    evidence.push(`1순위 직업군: ${topCluster.clusterName} (${topCluster.clusterScore}점)`);
  } else if (topRec?.title) {
    evidence.push(`1순위 커리어: ${topRec.title} (${topRec.weightedTotal}점)`);
  }
  if (cs?.directorArchetype) {
    evidence.push(`한의원 경영형: ${cs.directorArchetype}`);
  }

  return [...new Set(evidence)].slice(0, 5);
}

/**
 * Deterministic Active Living Brain fallback engine (warm, sharp, human-like mentor tone grounded in user results).
 */
export function buildLocalLivingBrainReply({
  profile,
  report,
  messages,
  clinicContext = {},
  brainMemory = [],
  focusedContext = null
}) {
  const userText = messages[messages.length - 1].content;
  const chair = report?.chairVerdict || {};
  const clusters = chair.careerClusters || [];
  const recs = chair.recommendations || [];
  const cs = chair.clinicStrategy || {};
  const traits = report?.profilingSummary?.effectiveTraits || profile?.traits || {};
  const drainIds = profile?.energy?.drain || [];
  const rechargeIds = profile?.energy?.recharge || [];
  const primaryDrain = drainIds[0] ? DRAIN_LABEL_MAP[drainIds[0]] : "비효율적 반복 업무";
  const primaryRecharge = rechargeIds[0] ? RECHARGE_LABEL_MAP[rechargeIds[0]] : "깊이 몰입해 결과를 만들어내는 시간";

  const topCluster = clusters[0]?.clusterName || recs[0]?.cluster || "프로덕트·전략·리서치";
  const secondCluster = clusters[1]?.clusterName || recs[1]?.cluster || "크리에이티브·미디어·독립 크리에이터";
  const topRole = recs[0]?.title || "핵심 전문 포지션";
  const topScore = recs[0]?.weightedTotal ?? 85;
  const directorArchetype = cs.directorArchetype || "시스템·정밀 임상형 원장";
  const keyHire = cs.keyHireRecommendation?.roleTitle || "핵심 보완 전담 실장";
  const keyHireShort = keyHire.split("(")[0].trim();
  const pillars = Array.isArray(cs.pillars) ? cs.pillars : [];

  const isRedTeam = /레드팀|악마|위험|망할|단점|반론|까줘|구멍|실패|번아웃/.test(userText);
  const isStaff = /직원|실장|채용|위임|조직|회의|관리|팀원|인력/.test(userText);
  const isMarketing = /마케팅|홍보|블로그|유튜브|스레드|인스타|광고|의료법|브랜딩|신환|유입/.test(userText);
  const isClinic = /한의원|병원|클리닉|진료|상담|초진|재진|환자|원장|개원|객단가/.test(userText);
  const isCluster = /직업군|직업|진로|천직|커리어|확장|부업|창업|수익|다각화|전환/.test(userText);

  const findPillar = (id) => pillars.find((p) => p.id === id);
  const groundedEvidence = buildGroundedEvidenceList({ profile, report, focusedContext });
  const focusLead = focusedContext?.title
    ? `방금 콕 짚어주신 '${focusedContext.title}' 결과를 기준으로 솔직하게 풀어드릴게요.\n\n`
    : "";

  const analytical = traits.analyticalDepth ?? 50;
  const extra = traits.extraversion ?? 50;
  const exec = traits.executionVsPersuasion ?? 50;
  const styleDesc =
    extra <= 45
      ? `혼자 깊게 파고들며 구조를 잡을 때(분석 깊이 ${analytical}점 · 대인 에너지 ${extra}점) 진짜 실력이 터지는 타입`
      : `사람과 부딪히며 분위기를 끌고 설득할 때(대인 에너지 ${extra}점) 살아있음을 느끼는 타입`;

  let activeThinkingNote = "";
  let humanResponse = "";
  let brainInterpretation = "";
  let summonedAgents = [];
  let chairAdvice = "";
  let redTeamCheck = "";
  let actionItems = [];

  const activeThinkingLabel = (txt) => `AI 멘토 생각: ${txt}`;
  if (isRedTeam) {
    activeThinkingNote = activeThinkingLabel(`듣기 좋은 칭찬보다 '${directorArchetype}' 방식에서 미리 막아두면 좋은 부분을 솔직하게 알고 싶어 하세요.`);
    brainInterpretation = `잘 될 이야기보다 '나중에 후회할 만한 구멍을 미리 막아두고 싶다'는 아주 현명한 고민이 느껴져요.`;
    humanResponse =
      `${focusLead}편하게, 그리고 솔직하게 미리 챙겨볼 점부터 말씀드릴게요. 결과를 찬찬히 보면 ${styleDesc}이신데, 반대로 '${primaryDrain}' 같은 상황이 반복되면 남들보다 기운이 훨씬 빨리 빠지세요.\n\n` +
      `그래서 지금 제일 조심하셔야 할 건요, 의욕이 앞서서 진료도 완벽히 보고 싶고 직원도 다 직접 챙기고 '${topCluster}' 쪽 확장까지 한 번에 다 안고 가는 거예요. 처음 두세 달은 버티실 수 있지만, 반년쯤 지나면 매출은 나오는데 마음속에서 '내가 지금 너무 지쳤다'는 생각이 확 올라올 수 있거든요.\n\n` +
      `저라면 당장 큰 판부터 벌리기보다, 원장님을 제일 피곤하게 하는 일 1가지를 '${keyHireShort}' 분이나 AI 도구에 먼저 넘겨 보실 것 같아요. 그리고 홍보 글이나 안내문에 의료법 제56조에 걸릴 표현이 없는지 한 번 정리해 두신 뒤에, 30일짜리 작은 시도로 가볍게 움직이시는 게 훨씬 마음 편하고 안전해요.`;
    summonedAgents = [
      {
        agentId: "devils_advocate",
        roleTitle: AGENT_MAP.devils_advocate.roleTitle,
        advice:
          cs.redTeamWarnings?.[0]?.risk ||
          `제일 먼저 터질 구멍은 '${primaryDrain}'을 그대로 둔 채 일만 늘리는 구조예요. 체력이 꺾이면 진료 퀄리티와 환자 신뢰가 한꺼번에 흔들립니다.`
      },
      {
        agentId: "org_culture",
        roleTitle: AGENT_MAP.org_culture.roleTitle,
        advice:
          cs.redTeamWarnings?.[1]?.risk ||
          "원장님 머릿속에만 기준이 있고 문서가 없으면, 직원 입장에서는 눈치만 보다가 지쳐서 좋은 사람부터 먼저 나가게 돼요."
      },
      {
        agentId: "energy_coach",
        roleTitle: AGENT_MAP.energy_coach.roleTitle,
        advice:
          "아무리 좋은 전략도 주 1회 반나절 '완전 무진료 회복·설계 시간'을 예약표에서 미리 막아두지 않으면 3개월 안에 도로 원점으로 돌아갑니다."
      }
    ];
    chairAdvice =
      `냉정하게 정리해 드리면, 지금은 '더 열심히 하는 법'이 아니라 '안 해도 되는 일 1가지를 끊어내는 결정'이 먼저예요. '${keyHireShort}' 역할 분리와 의료법 안전선 문서화 두 가지만 잡아도 실패 확률이 절반 이하로 떨어집니다.`;
    redTeamCheck =
      cs.redTeamWarnings?.[2]?.guardrail ||
      "치료 효과 단정·비교·후기 유도 같은 의료법 제56조 저촉 요소와 원장 초과근무는 단기 수익보다 훨씬 큰 역풍을 부르니 절대 타협하지 마세요.";
    actionItems = [
      "이번 주 원장님 에너지를 가장 많이 깎아먹은 원내 일 3가지를 적어보고, 1순위는 다음 달에 직접 안 하기로 선언하기",
      "원내 블로그·플레이스·상담 안내문에서 의료법 제56조에 걸릴 만한 단정·비교 표현 한 번에 점검하기",
      "새로운 확장 아이디어는 30일 미니 파일럿과 '이 기준 안 나오면 접는다'는 손절선 먼저 정해두기"
    ];
  } else if (isStaff) {
    const pTeam = findPillar("team_culture");
    activeThinkingNote = `능동 두뇌 포착: 직원 관리의 피로가 리더십 부족이 아니라 '${directorArchetype}' 성향과 맞지 않는 소통·위임 방식에서 비롯됐는지 짚어드려요.`;
    brainInterpretation = `직원 문제로 지치시는 건 원장님이 사람을 못 다뤄서가 아니라, 원장님 성격에 안 맞는 '말로 매번 챙기는 구조'를 쓰고 계시기 때문일 가능성이 커요.`;
    humanResponse =
      `${focusLead}결과를 놓고 보면 원장님은 ${styleDesc}이세요. 이런 성향의 원장님들이 한의원에서 제일 힘들어하시는 게 바로 직원 관리거든요. 내가 머릿속으로 그리는 기준은 명확한데, 그걸 일일이 말로 설명하고 감정까지 다독이려다 보면 진료보다 사람 챙기는 데 에너지를 다 써버리세요.\n\n` +
      `그래서 인원을 무작정 늘리는 것보다, 원장님과 정반대 근육을 가진 **'${keyHireShort}'** 딱 한 분을 제대로 세우는 게 핵심이에요. ${
        cs.keyHireRecommendation?.delegationScope || "반복 응대와 일정·행정은 그분에게 맡기고 원장님은 진단과 큰 방향에만 집중하시는 게 맞아요."
      }\n\n` +
      `회의도 길게 하실 필요 없어요. 원장님 방전 요인('${primaryDrain}')을 건드리지 않으려면, 자주 모여서 이야기하기보다 1페이지 체크리스트로 하루 업무를 굴리고 일주일에 딱 한 번 15분만 숫자와 핵심 이슈를 맞춰보는 방식이 원장님도 편하고 직원들도 오히려 기준이 명확해서 좋아합니다.`;
    summonedAgents = [
      {
        agentId: "org_culture",
        roleTitle: AGENT_MAP.org_culture.roleTitle,
        advice:
          pTeam?.strategy ||
          "말로 지시할 때마다 뉘앙스가 달라지면 직원들이 불안해져요. 반복되는 원내 일 10개만 1장 매뉴얼로 적어두셔도 호출이 절반으로 줄어듭니다."
      },
      {
        agentId: "headhunter",
        roleTitle: AGENT_MAP.headhunter.roleTitle,
        advice: `지금 가장 시급한 1순위 포지션은 '${keyHire}'예요. 원장님과 비슷한 성격 말고, 원장님이 제일 귀찮아하는 영역을 즐겁게 처리하는 분을 뽑으셔야 시너지가 납니다.`
      },
      {
        agentId: "devils_advocate",
        roleTitle: AGENT_MAP.devils_advocate.roleTitle,
        advice:
          "한 가지 꼭 조심하셔야 할 건, 일은 맡겨놓고 사소한 것까지 계속 되물으시면 유능한 실장님일수록 3개월 못 버티고 나가세요. 맡긴 영역은 결과로만 보셔야 해요."
      }
    ];
    chairAdvice =
      `이번 달 딱 하나만 바꾸신다면, '${keyHireShort}'에게 넘길 업무 5가지를 종이에 적어 권한까지 통째로 넘겨보세요. 원장님 진료실 문 두드리는 횟수가 눈에 띄게 줄어들 거예요.`;
    redTeamCheck =
      "구두 지시와 즉흥 수정이 쌓이면 직원 이직이 반복돼요. '왜 바꾸는지 + 완료 기준'을 짧게라도 문서로 남기는 습관이 조직을 지킵니다.";
    actionItems = [
      `'${keyHireShort}'에게 완전히 넘길 반복 업무 5가지와 원장님 보고가 필요한 예외 기준 3가지만 1페이지로 정리하기`,
      "수시 구두 호출 대신 매일 오전 5분 체크리스트 + 주 1회 15분 핵심 지표 리뷰로 소통 리듬 단순화하기",
      "초진 사전 문진 → 원장님 핵심 진단 → 실장님 비용·일정 안내로 이어지는 3단 동선 시범 운영하기"
    ];
  } else if (isMarketing) {
    const pMkt = findPillar("marketing_branding");
    activeThinkingNote = `능동 두뇌 포착: 남들 따라 하는 마케팅이 아니라 원장님 성격으로 1년 넘게 안 지치고 굴릴 수 있는 의료법 안전 유입 구조를 찾고 계세요.`;
    brainInterpretation = `마케팅이 자꾸 부담스럽게 느껴지신다면 실력 문제가 아니라, 원장님 성격과 정반대 채널을 억지로 따라 하려 해서 에너지가 빠져나가는 거예요.`;
    humanResponse =
      `${focusLead}솔직히 한의원 마케팅에서 제일 많이 무너지는 이유가 뭔지 아세요? 남들이 유튜브·숏폼으로 대박 났다고 해서 내 성격이랑 전혀 안 맞는 방식을 억지로 따라 하다가 두 달 만에 지쳐버리는 거예요.\n\n` +
      `원장님 프로파일을 보면 ${styleDesc}이시고, '${primaryRecharge}'에서 힘이 나시는 편이잖아요. 그렇다면 ${
        extra <= 45 || exec >= 58
          ? "억지로 카메라 앞에서 과장된 연기를 하실 필요가 전혀 없어요. 오히려 원장님의 분석력과 전문성이 자연스럽게 드러나는 '검색(AEO·SEO) 깊이 있는 질환 칼럼, 자가체크 도구, AI 자동화 정보 콘텐츠'로 스스로 신뢰하고 찾아오는 환자를 모으는 게 10배는 잘 맞으세요."
          : "원장님의 말투와 에너지가 그대로 전달되는 '질환 바로알기 Q&A 영상·짧은 신뢰 브리핑·건강 세미나'가 압도적으로 유리해요. 대신 촬영·편집·업로드 같은 반복 작업은 AI와 직원에게 80% 넘겨야 오래 갑니다."
      }\n\n` +
      `그리고 이건 꼭 말씀드리고 싶어요. 의료법 제56조에 걸리는 '완치·최고·비교·후기 이벤트' 같은 자극적인 문구는 당장 클릭 몇 개 더 나올지 몰라도, 요즘 똑똑한 환자들은 광고 냄새 나면 3초 만에 창 닫고 나가거든요. 정직한 질환 원리와 진료 철학으로 신뢰를 쌓는 게 결국 제일 돈이 됩니다.`;
    summonedAgents = [
      {
        agentId: "monetization",
        roleTitle: AGENT_MAP.monetization.roleTitle,
        advice:
          pMkt?.strategy ||
          "광고비만 태우는 단기 유입보다, 원장님 성격에 맞는 1~2개 핵심 채널에 정보 자산이 쌓이게 만들면 갈수록 신환 획득 비용이 내려가요."
      },
      {
        agentId: "ai_futurist",
        roleTitle: AGENT_MAP.ai_futurist.roleTitle,
        advice:
          "AI가 초안과 구조 정리를 맡고 원장님은 마지막 10분만 실제 임상 관점을 얹어 검수하는 반자동 파이프라인을 쓰시면 콘텐츠 피로가 확 줄어듭니다."
      },
      {
        agentId: "devils_advocate",
        roleTitle: AGENT_MAP.devils_advocate.roleTitle,
        advice:
          "AI 티 나는 복붙 글이나 주소·연락처 과잉 반복은 네이버 저품질과 환자 이탈을 동시에 불러요. 본문은 환자 고민 해결에 집중하고, 병원 위치는 네이버 공식 지도 위젯으로 깔끔하게 빼시는 게 훨씬 안전해요."
      }
    ];
    chairAdvice =
      `원장님다운 마케팅은 '나 좀 봐달라고 소리치는 광고'가 아니라, '${
        clinicContext?.clinicFocus || "주력 진료 과목"
      }' 때문에 밤새 검색하던 환자가 원장님 글을 읽고 '아, 이 원장님한테 가야겠다'고 스스로 마음먹게 만드는 구조예요.`;
    redTeamCheck =
      "의료법 제56조 절대 원칙: 치료 효과 단정, 타 병원 비교, 대가성 후기 유도 표현을 전면 제외하고 객관적 의학 정보와 개인차 고지 원칙을 지키세요.";
    actionItems = [
      `${clinicContext?.clinicFocus || "주력 진료 분야"} 초진 환자들이 진료실에서 제일 자주 묻는 진짜 질문 10개부터 리스트업하기`,
      "원장님이 직접 얹을 핵심 임상 관점 20%와 AI·직원이 처리할 제작·배포 80%로 역할 쪼개기",
      "발행 전 '광고 냄새(3초 이탈) · 의료법 제56조 저촉 표현' 2가지만 체크하는 1분 검수 습관 들이기"
    ];
  } else if (isCluster && !isClinic) {
    const cList = clusters
      .slice(0, 3)
      .map((c) => `${c.rank}위 '${c.clusterName}'(${c.clusterScore}점)`)
      .join(", ");
    activeThinkingNote = `능동 두뇌 포착: 단일 직업명 하나에 갇히지 않고, 내 성격 DNA가 가장 넓게 뻗어나갈 수 있는 직업군 포트폴리오를 찾고 계세요.`;
    brainInterpretation = `직업 하나만 딱 찍기보다 직업군 단위로 보시는 게 훨씬 현명해요. 원장님 결과는 ${cList} 순으로 강하게 열려 있어요.`;
    humanResponse =
      `${focusLead}결과를 넓게 펼쳐놓고 보면요, 원장님은 딱 한 직업명에만 가두기 아까운 프로파일이에요. 전체 6대 직업군 중에서 **1순위 '${topCluster}'(${clusters[0]?.clusterScore ?? topScore}점)**가 메인 엔진으로 딱 맞고, **2순위 '${secondCluster}'**가 보조 날개로 붙을 때 가장 빛이 납니다.\n\n` +
      `왜 이 직업군이 높게 나왔냐면요, 분석 깊이(${analytical}점)·직접 실행 성향(${exec}점)에 더해 '${primaryRecharge}'에서 에너지를 얻으시는 구조거든요. 이 직업군 안에서도 특히 **${
        clusters[0]?.representativeRoles?.map((r) => r.title).join(", ") || topRole
      }** 같은 트랙이 원장님과 호흡이 가장 잘 맞아요.\n\n` +
      `재밌는 건, 굳이 지금 해오신 커리어나 한의원 자산을 다 버리고 맨땅으로 옮기실 필요가 없다는 거예요. ${
        clusters[0]?.clinicSynergy || "지금 가진 현장 전문성에 1순위 직업군의 역량을 얹는 하이브리드 포지션"
      }으로 가시면 순수 전공자들보다 오히려 훨씬 대체 불가능한 몸값과 확장성을 만드실 수 있어요.`;
    summonedAgents = [
      {
        agentId: "architect",
        roleTitle: AGENT_MAP.architect.roleTitle,
        advice: `1순위 '${topCluster}' 안에서 지금 바로 연결할 수 있는 대표 트랙은 '${clusters[0]?.representativeRoles?.[0]?.title || topRole}'이에요. 기존 전문성을 버리지 않고 전이할 때 성장 속도가 3배는 빨라집니다.`
      },
      {
        agentId: "headhunter",
        roleTitle: AGENT_MAP.headhunter.roleTitle,
        advice: `시장에서 진짜 비싸게 팔리는 사람은 한 우물만 판 사람보다 '임상·현업 도메인 + ${topCluster}'를 동시에 이해하는 하이브리드 인재예요.`
      },
      {
        agentId: "devils_advocate",
        roleTitle: AGENT_MAP.devils_advocate.roleTitle,
        advice:
          clusters[0]?.watchOut ||
          "다만 한 번에 본업을 접고 넘어가면 현금흐름 압박 때문에 판단이 흐려져요. 반드시 90일짜리 작은 실증 프로젝트로 시장 반응부터 확인하고 움직이셔야 해요."
      }
    ];
    chairAdvice =
      `결론적으로 '${topCluster}'를 메인 확장 축으로 잡되, 처음 90일은 본업 현금흐름을 지키면서 작은 결과물 1건을 시장에 띄워 '내가 실제로 즐겁고 돈도 되는지' 몸으로 검증해 보시는 게 가장 똑똑한 수입니다.`;
    redTeamCheck =
      `직업군 점수가 아무리 높아도 원장님 방전 요인('${primaryDrain}')이 매일 반복되는 세부 역할은 과감히 걸러내셔야 오래 갑니다.`;
    actionItems = [
      `'${topCluster}' 대표 직무 3가지 중 90일 안에 작게 시험해 보고 싶은 1순위 주제를 오늘 하나 고르기`,
      "내 기존 전문성(임상·운영 경험)과 새 직업군 역량이 만나는 교집합 아이디어를 1페이지로 스케치하기",
      "일주일에 딱 4시간만 고정 슬롯을 떼어내 첫 파일럿 산출물 1건 만들기"
    ];
  } else {
    const pDiv = findPillar("diversification");
    activeThinkingNote = `능동 두뇌 포착: 성격 결과(${directorArchetype} × ${topCluster})를 현실의 한의원 운영과 미래 커리어 확장에 동시에 녹여내는 큰 그림을 고민 중이세요.`;
    brainInterpretation = `결국 원장님이 진짜 원하시는 건 '한의원을 억지로 버티는 삶'도, '무작정 떠나는 도박'도 아니라 내 성격대로 즐겁게 일하면서 수익과 자유가 같이 커지는 판을 짜는 거예요.`;
    humanResponse =
      `${focusLead}원장님 리포트 전체를 한 번에 꿰어보면 그림이 아주 선명하게 나와요. 원장님은 ${styleDesc}이시고, 한의원 경영 스타일로 보면 **'${directorArchetype}'**에 가장 가까우세요.\n\n` +
      `지금까지 혹시 '원장이니까 상담도, 직원 눈치도, 마케팅도 다 직접 챙겨야지' 하고 버텨오셨다면 그게 바로 에너지가 새는 원인이었을 거예요. 원장님 결과에서는 '${primaryRecharge}'에 시간을 쓸수록 실력이 폭발하고, '${primaryDrain}'에 묶일수록 급격히 지치시는 패턴이 뚜렷하게 보이거든요.\n\n` +
      `그래서 저는 딱 두 트랙으로 가시는 걸 추천드려요. **진료실 안**에서는 '${keyHireShort}' 역할 분업과 AI 자동화로 원장님이 덜 지치는 정밀 운영 구조를 만들고, **진료실 밖**에서는 추천 1순위 직업군인 **'${topCluster}'** 역량을 결합해 ${
        pDiv?.strategy
          ? "진료 시간에만 묶이지 않는 제2의 자산형 수익 엔진으로 넓혀가시는 거예요."
          : "한의원 임상 경험에서 나온 시스템·콘텐츠·특화 프로그램으로 새로운 수익 축을 만들어가시는 거예요."
      } 이렇게 판이 잡히면 한의원도 더 잘 돌아가고, 원장님 커리어의 선택지도 훨씬 넓어집니다.`;
    summonedAgents = [
      {
        agentId: "psychologist",
        roleTitle: AGENT_MAP.psychologist.roleTitle,
        advice: `분석 깊이(${analytical}점)와 충전 요인('${primaryRecharge}')을 보면, 단순히 바쁘게 환자 수만 채우는 구조보다 원장님만의 깊이와 설계력이 드러나는 운영 모델일 때 자존감과 만족도가 훨씬 오래 유지돼요.`
      },
      {
        agentId: "monetization",
        roleTitle: AGENT_MAP.monetization.roleTitle,
        advice:
          pDiv?.strategy ||
          `진료실 수익은 탄탄한 베이스로 두되, '${topCluster}' 강점을 살린 자동화·브랜드·자문 자산으로 원장님 체력 상한선을 넘는 제2 수익원을 붙이시는 게 핵심입니다.`
      },
      {
        agentId: "devils_advocate",
        roleTitle: AGENT_MAP.devils_advocate.roleTitle,
        advice:
          "욕심내서 진료 구조·직원·마케팅·신사업을 한 달 안에 다 뒤엎으려 하면 제일 먼저 지치세요. 이번 달엔 딱 한 가지 병목만 치워도 체감 변화가 엄청 클 겁니다."
      }
    ];
    chairAdvice =
      `이번 30일은 '원장님 에너지 도둑 1순위 덜어내기'에만 집중하시고, 숨통이 트이는 2~3개월 차부터 '${topCluster}' 직업군 역량을 한의원 특화 시스템·상품으로 붙이는 2단계로 가시면 무리 없이 판을 바꾸실 수 있어요.`;
    redTeamCheck =
      "운영을 바꾸실 때 두 가지 선은 꼭 지키세요. 의료법 제56조 안전 원칙, 그리고 주 1회 반나절 원장님만의 무진료 설계·회복 시간입니다.";
    actionItems =
      Array.isArray(cs.quickWins30Days) && cs.quickWins30Days.length >= 2
        ? cs.quickWins30Days.slice(0, 3)
        : [
            "원내에서 내 에너지를 제일 많이 빼앗는 업무 1순위를 위임·자동화 대상으로 지정하기",
            `한의원 주력 진료와 '${topCluster}' 역량이 만나는 30일 미니 실험 1건 정하기`,
            "예약표에 주 1회 반나절 '무진료 전략·회복 블록' 먼저 잠가두기"
          ];
  }

  const followUpPool = [
    `혹시 지금 한의원에서 원장님이 "아, 이 일만 누가 대신해 주면 숨통이 트이겠다" 싶은 업무 1가지는 뭐예요?`,
    `추천 1순위 '${topCluster}' 직업군을 한의원과 연결한다면, AI·자동화 시스템 쪽이 더 재밌으세요, 아니면 브랜드·콘텐츠·특화 프로그램 쪽이 더 끌리세요?`,
    `'${keyHireShort}' 역할을 우리 한의원에 실제로 적용해 보려면, 지금 원내 인력이나 비용 면에서 제일 걸리는 현실 조건이 어떤 건가요?`,
    `의료법 제56조 선을 안전하게 지키면서 원장님 성격에 딱 맞는 신환 유입 루트를 30일짜리 계획으로 같이 짜볼까요?`,
    `지금 머릿속에 살짝 고민 중인 한의원 운영 변화나 새 일 아이디어가 있다면 편하게 던져주세요 — 제가 결과 기준으로 냉정하게 같이 뜯어볼게요!`
  ];

  const askedSet = new Set(messages.filter((m) => m.role === "user").map((m) => m.content.trim()));
  const proactiveFollowUps = followUpPool.filter((q) => !askedSet.has(q)).slice(0, 3);
  const detectedInsights = extractInsightsFromUserText(userText, brainMemory);

  return {
    activeThinkingNote,
    humanResponse,
    groundedEvidence,
    brainInterpretation,
    summonedAgents,
    chairAdvice,
    redTeamCheck,
    actionItems,
    proactiveFollowUps,
    detectedInsights
  };
}

function buildLivingBrainPrompts({
  profile,
  report,
  messages,
  clinicContext = {},
  brainMemory = [],
  focusedContext = null,
  activeBrainMode = true
}) {
  const chair = report?.chairVerdict || {};
  const traits = report?.profilingSummary?.effectiveTraits || profile?.traits || {};
  const traitSummary = TRAIT_DEFINITIONS.map((d) => `${d.label}: ${traits[d.key] ?? 50}/100`).join(", ");
  const rechargeLabels = (profile?.energy?.recharge || []).map((id) => RECHARGE_LABEL_MAP[id] || id);
  const drainLabels = (profile?.energy?.drain || []).map((id) => DRAIN_LABEL_MAP[id] || id);

  const systemPrompt = [
    "당신은 ART CAREER STUDIO의 '살아 있는 친절한 진로 & 한의원 운영 AI 멘토'입니다.",
    "당신은 딱딱한 보고서 봇이 아닙니다. 사용자의 성향 점수, 힘이 나는 순간과 지치는 순간, 추천 직업군, 한의원 운영 스타일, 그리고 사용자가 방금 클릭하거나 물어본 결과 항목(focusedContext)을 완전히 이해하고, 옆자리에서 따뜻한 차 한 잔 마시며 진심으로 이야기해 주는 **친절하고 부드러운 20년 차 선배 멘토**처럼 아주 쉽고 다정한 한국어(**해요체: ~해요, ~해 보세요, ~거든요, ~드릴게요**)로 대화하십시오.",
    "★ 쉬운 말투·단어 절대 규칙: 어려운 한자어, 딱딱한 문어체(~하십시오, ~에 기인합니다, ~가 관측됩니다), 불필요한 영어·컨설팅 전문용어(아키타입, 트레이드오프, 레버리지, 파이프라인, 리텐션, 메커니즘, 옵셔널리티, 리테이너, 세그먼트 등)는 쓰지 말고, 초등학생이나 중학생도 바로 알아듣고 마음이 편안해질 만큼 쉽고 부드러운 일상 표현으로 풀어 설명하십시오.",
    activeBrainMode
      ? "먼저 챙겨주는 AI 모드(ON): 사용자가 미처 묻지 못한 숨은 고민이나 미리 조심하면 좋을 점까지 다정하게 먼저 짚어주고, 자연스럽게 이어 말할 수 있는 쉬운 질문 3개를 건네십시오."
      : "질문 집중 답변 모드: 사용자의 질문에 쉽고 명쾌하게 답한 뒤, 이어서 물어보면 좋은 질문 2~3개를 제안하십시오.",
    "반드시 아래 절대 원칙을 지키십시오:",
    "1) 순수 JSON 객체 하나만 출력하십시오. 마크다운 코드블록 밖 여분 텍스트를 붙이지 마십시오.",
    "2) humanResponse는 이 답변의 주인공입니다. '~하십시오', '~로 분석되었습니다' 같은 딱딱한 말투를 절대 쓰지 말고, 2~4개의 짧고 읽기 편한 문단(\\n\\n 구분)으로 실제 결과 수치(예: 분석 깊이 몇 점, 어떤 지치는 순간, 어떤 1순위 직업군)를 자연스럽게 녹여 따뜻하고 사람답게 대답하십시오.",
    "3) 영어 camelCase 키 이름(analyticalDepth 등)을 문장 속에 절대 노출하지 마십시오.",
    "4) groundedEvidence에는 이 답변이 근거로 삼은 사용자의 실제 결과 포인트 3~5개를 쉽고 짧은 한국어 칩 문자열로 담으십시오(예: '분석 깊이 90점', '지치는 순간: 결론 없는 긴 회의', '1순위 직업군: 테크·데이터 빌더').",
    "5) 한의원 운영·홍보 조언 시 의료법 제56조(치료 효과 단정·비교·과장·후기 대가 유도 금지)를 쉬운 말로 꼭 안내하고, redTeamCheck에서 번아웃·직원·의료법 주의점을 따뜻하지만 솔직하게 짚어주십시오.",
    `6) summonedAgents는 2~3명이며 agentId는 다음 9개 canonical ID 중 하나여야 하고, 각 전문가의 advice 역시 아주 쉽고 친절한 해요체(~해요/~해 보세요)로 작성하십시오: ${AGENT_DEFINITIONS.map((a) => a.agentId).join(", ")}.`,
    "7) proactiveFollowUps는 설문처럼 딱딱하지 않고 실제 친한 멘토가 편하게 되묻는 쉽고 다정한 후속 질문 3개로 작성하십시오."
  ].join("\n");

  const contextPayload = {
    focusedResultItem: focusedContext || null,
    userPersonality: {
      archetypeTitle: chair.personalitySummary?.archetypeTitle || "",
      consistencyScore: report?.profilingSummary?.consistencyScore ?? 80,
      traitSummary,
      rechargeTriggers: rechargeLabels,
      drainTriggers: drainLabels,
      contradictions: report?.profilingSummary?.contradictions || [],
      coreStrengths: chair.personalitySummary?.coreStrengths || [],
      blindSpots: chair.personalitySummary?.blindSpots || [],
      narrative: profile?.narrative || {}
    },
    careerClustersTop: (chair.careerClusters || []).slice(0, 4).map((c) => ({
      rank: c.rank,
      clusterName: c.clusterName,
      clusterScore: c.clusterScore,
      topRoles: (c.representativeRoles || []).map((r) => r.title),
      clinicSynergy: c.clinicSynergy
    })),
    topCareerRecommendations: (chair.recommendations || []).slice(0, 4).map((r) => ({
      rank: r.rank,
      title: r.title,
      cluster: r.cluster,
      weightedTotal: r.weightedTotal,
      weightedBreakdown: r.weightedBreakdown
    })),
    clinicStrategyBaseline: chair.clinicStrategy
      ? {
          directorArchetype: chair.clinicStrategy.directorArchetype,
          keyHire: chair.clinicStrategy.keyHireRecommendation?.roleTitle,
          pillarsSummary: (chair.clinicStrategy.pillars || []).map((p) => `${p.title}: ${p.strategy.slice(0, 110)}`)
        }
      : null,
    avoidEnvironments: (chair.avoidList || []).slice(0, 3).map((a) => a.careerOrEnvironment),
    userClinicContext: clinicContext || profile?.clinicContext || {},
    accumulatedBrainMemory: Array.isArray(brainMemory) ? brainMemory.slice(-12) : [],
    conversationHistory: messages.slice(-8),
    requiredJsonShape: {
      activeThinkingNote: "능동 두뇌가 사용자 질문과 결과에서 순간 포착한 핵심 의도·감정선 (1문장, 해요체)",
      humanResponse:
        "실제 결과 수치와 맥락을 자연스럽게 녹여 진짜 20년 차 멘토처럼 따뜻하고 예리하게 답하는 메인 대화 본문 (2~4문단, \\n\\n 구분, 해요체)",
      groundedEvidence: ["근거 결과 포인트 1", "근거 결과 포인트 2", "근거 결과 포인트 3"],
      brainInterpretation: "핵심 통찰 한 줄 요약 (해요체)",
      summonedAgents: [
        { agentId: "org_culture", roleTitle: "조직문화·관계역학 전문가", advice: "사람다운 대화체 전문 조언" },
        { agentId: "devils_advocate", roleTitle: "악마의 대변인(리스크 검증관)", advice: "솔직하고 현실적인 반론·주의점" }
      ],
      chairAdvice: "수석 의장의 핵심 결론과 우선순위 한마디 (해요체)",
      redTeamCheck: "의료법 제56조·번아웃·현실 리스크 선제 체크 한마디 (해요체)",
      actionItems: ["당장 해볼 수 있는 구체적 행동 1", "당장 해볼 수 있는 구체적 행동 2"],
      proactiveFollowUps: [
        "사람처럼 자연스럽게 이어 묻는 후속 질문 1",
        "사람처럼 자연스럽게 이어 묻는 후속 질문 2",
        "사람처럼 자연스럽게 이어 묻는 후속 질문 3"
      ],
      detectedInsights: ["이번 대화에서 새로 기억할 사용자 핵심 사실/제약 (없으면 빈 배열)"]
    }
  };

  return {
    systemPrompt,
    userPrompt: JSON.stringify(contextPayload)
  };
}

function buildBrainProviderRequest(config, prompts) {
  const { provider, apiKey, model, baseUrl } = config;
  const cleanBase = baseUrl.replace(/\/+$/, "");

  if (provider === "openai") {
    const endpoint = cleanBase.endsWith("/chat/completions") ? cleanBase : `${cleanBase}/chat/completions`;
    return {
      url: endpoint,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        temperature: 0.6,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: prompts.systemPrompt },
          { role: "user", content: prompts.userPrompt }
        ]
      })
    };
  }

  if (provider === "gemini") {
    const modelPath = model.startsWith("models/") ? model : `models/${model}`;
    const urlObj = new URL(
      cleanBase.includes(":generateContent") ? cleanBase : `${cleanBase}/${modelPath}:generateContent`
    );
    urlObj.searchParams.delete("key");
    return {
      url: urlObj.toString(),
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: prompts.systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: prompts.userPrompt }] }],
        generationConfig: {
          temperature: 0.6,
          maxOutputTokens: 8192,
          responseMimeType: "application/json",
          thinkingConfig: { thinkingBudget: 512 }
        }
      })
    };
  }

  if (provider === "anthropic") {
    const endpoint = cleanBase.endsWith("/messages") ? cleanBase : `${cleanBase}/messages`;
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
        temperature: 0.6,
        system: prompts.systemPrompt,
        messages: [{ role: "user", content: prompts.userPrompt }]
      })
    };
  }

  throw createBrainError("INVALID_AI_CONFIG", `지원하지 않는 AI 제공자입니다: ${provider}`, 400);
}

function extractBrainProviderText(provider, payload) {
  if (!payload || typeof payload !== "object") {
    throw createBrainError("SCHEMA_ERROR", "외부 AI 응답이 JSON 객체 형식이 아닙니다.", 502);
  }
  if (provider === "openai") {
    const content = payload.choices?.[0]?.message?.content;
    if (typeof content === "string" && content.trim()) return content;
    if (Array.isArray(content)) return content.map((p) => p?.text || "").join("");
    throw createBrainError("SCHEMA_ERROR", "OpenAI 응답 텍스트를 찾을 수 없습니다.", 502);
  }
  if (provider === "gemini") {
    const parts = payload.candidates?.[0]?.content?.parts;
    if (Array.isArray(parts) && parts.length > 0) {
      const nonThought = parts.filter((p) => !p?.thought && typeof p?.text === "string");
      const chosen = nonThought.length > 0 ? nonThought : parts;
      const text = chosen.map((p) => (typeof p?.text === "string" ? p.text : "")).join("\n").trim();
      if (text) return text;
    }
    throw createBrainError("SCHEMA_ERROR", "Gemini 응답 텍스트를 찾을 수 없습니다.", 502);
  }
  if (provider === "anthropic") {
    const blocks = payload.content;
    if (Array.isArray(blocks) && blocks.length > 0) {
      const text = blocks.filter((b) => typeof b?.text === "string").map((b) => b.text).join("\n").trim();
      if (text) return text;
    }
    throw createBrainError("SCHEMA_ERROR", "Anthropic 응답 텍스트를 찾을 수 없습니다.", 502);
  }
  throw createBrainError("INVALID_AI_CONFIG", `지원하지 않는 AI 제공자입니다: ${provider}`, 400);
}

function normalizeBrainReply(rawObj, fallbackReply) {
  if (!rawObj || typeof rawObj !== "object" || Array.isArray(rawObj)) {
    throw createBrainError("SCHEMA_ERROR", "AI 두뇌 응답이 객체 형식이 아닙니다.", 502);
  }

  const activeThinkingNote =
    typeof rawObj.activeThinkingNote === "string" && rawObj.activeThinkingNote.trim()
      ? rawObj.activeThinkingNote.trim()
      : fallbackReply.activeThinkingNote;

  const brainInterpretation =
    typeof rawObj.brainInterpretation === "string" && rawObj.brainInterpretation.trim()
      ? rawObj.brainInterpretation.trim()
      : fallbackReply.brainInterpretation;

  const humanResponse =
    typeof rawObj.humanResponse === "string" && rawObj.humanResponse.trim().length >= 20
      ? rawObj.humanResponse.trim()
      : [brainInterpretation, typeof rawObj.chairAdvice === "string" ? rawObj.chairAdvice.trim() : ""]
          .filter(Boolean)
          .join("\n\n") || fallbackReply.humanResponse;

  let groundedEvidence = Array.isArray(rawObj.groundedEvidence)
    ? rawObj.groundedEvidence.filter((x) => typeof x === "string" && x.trim()).map((x) => x.trim()).slice(0, 5)
    : [];
  if (groundedEvidence.length === 0) {
    groundedEvidence = fallbackReply.groundedEvidence;
  }

  const seenIds = new Set();
  let summonedAgents = Array.isArray(rawObj.summonedAgents)
    ? rawObj.summonedAgents
        .map((a) => {
          if (!a || typeof a !== "object") return null;
          const meta = resolveAgentMeta(a.agentId, a.roleTitle);
          if (!meta || seenIds.has(meta.agentId)) return null;
          const advice = typeof a.advice === "string" ? a.advice.trim() : "";
          if (!advice) return null;
          seenIds.add(meta.agentId);
          return {
            agentId: meta.agentId,
            roleTitle: meta.roleTitle,
            advice
          };
        })
        .filter(Boolean)
        .slice(0, 4)
    : [];

  if (summonedAgents.length === 0) {
    summonedAgents = fallbackReply.summonedAgents;
  }

  const chairAdvice =
    typeof rawObj.chairAdvice === "string" && rawObj.chairAdvice.trim()
      ? rawObj.chairAdvice.trim()
      : fallbackReply.chairAdvice;

  const redTeamCheck =
    typeof rawObj.redTeamCheck === "string" && rawObj.redTeamCheck.trim()
      ? rawObj.redTeamCheck.trim()
      : fallbackReply.redTeamCheck;

  let actionItems = Array.isArray(rawObj.actionItems)
    ? rawObj.actionItems.filter((x) => typeof x === "string" && x.trim()).map((x) => x.trim()).slice(0, 4)
    : [];
  if (actionItems.length === 0) actionItems = fallbackReply.actionItems;

  let proactiveFollowUps = Array.isArray(rawObj.proactiveFollowUps)
    ? rawObj.proactiveFollowUps.filter((x) => typeof x === "string" && x.trim()).map((x) => x.trim()).slice(0, 3)
    : [];
  if (proactiveFollowUps.length < 2) {
    for (const q of fallbackReply.proactiveFollowUps) {
      if (proactiveFollowUps.length >= 3) break;
      if (!proactiveFollowUps.includes(q)) proactiveFollowUps.push(q);
    }
  }

  const detectedInsights = Array.isArray(rawObj.detectedInsights)
    ? rawObj.detectedInsights.filter((x) => typeof x === "string" && x.trim()).map((x) => x.trim()).slice(0, 3)
    : fallbackReply.detectedInsights;

  return {
    activeThinkingNote,
    humanResponse,
    groundedEvidence,
    brainInterpretation,
    summonedAgents,
    chairAdvice,
    redTeamCheck,
    actionItems,
    proactiveFollowUps,
    detectedInsights
  };
}

/**
 * Executes one Active Living Brain advisory turn (Live LLM or Offline Local Brain with graceful fallback).
 */
export async function runLivingBrainTurn(payload, { fetchImpl = globalThis.fetch } = {}) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw createBrainError("INVALID_CHAT_REQUEST", "요청 본문이 올바른 JSON 객체가 아닙니다.", 400);
  }

  const messages = validateChatMessages(payload.messages);
  const aiCheck = validateAiConfig(payload.aiConfig);
  if (!aiCheck.valid) {
    throw createBrainError("INVALID_AI_CONFIG", aiCheck.errors[0] || "AI 설정이 올바르지 않습니다.", 400, {
      details: aiCheck.errors
    });
  }
  const config = aiCheck.normalizedConfig;

  let effectiveReport = payload.report && typeof payload.report === "object" ? payload.report : null;
  if (!effectiveReport && payload.profile) {
    try {
      effectiveReport = runLocalPipeline(payload.profile);
    } catch {
      effectiveReport = null;
    }
  }

  const clinicContext =
    payload.clinicContext && typeof payload.clinicContext === "object"
      ? payload.clinicContext
      : payload.profile?.clinicContext || {};
  const brainMemory = Array.isArray(payload.brainMemory)
    ? payload.brainMemory.filter((x) => typeof x === "string" && x.trim()).slice(-12)
    : [];
  const focusedContext = sanitizeFocusedContext(payload.focusedContext);
  const activeBrainMode = payload.activeBrainMode !== false;

  const localReply = buildLocalLivingBrainReply({
    profile: payload.profile || {},
    report: effectiveReport || {},
    messages,
    clinicContext,
    brainMemory,
    focusedContext
  });

  if (config.mode === "local" || (config.mode === "auto" && !config.apiKey)) {
    return {
      meta: {
        engineMode: "local",
        requestedMode: config.mode,
        provider: null,
        model: null,
        activeBrainMode,
        focusedTitle: focusedContext?.title || null,
        fallbackReason: null,
        errorCode: null,
        respondedAt: new Date().toISOString()
      },
      reply: localReply
    };
  }

  if (config.mode === "live" && !config.apiKey) {
    if (config.fallbackOnError !== false) {
      return {
        meta: {
          engineMode: "local-fallback",
          requestedMode: "live",
          provider: config.provider,
          model: null,
          activeBrainMode,
          focusedTitle: focusedContext?.title || null,
          fallbackReason: buildFallbackReason("MISSING_API_KEY"),
          errorCode: "MISSING_API_KEY",
          respondedAt: new Date().toISOString()
        },
        reply: localReply
      };
    }
    throw createBrainError("MISSING_API_KEY", "실시간 AI 두뇌 모드를 사용하려면 API 키가 필요합니다.", 400, {
      fallbackAvailable: true
    });
  }

  try {
    if (typeof fetchImpl !== "function") {
      throw createBrainError("NETWORK_ERROR", "사용 가능한 fetch 구현체가 없습니다.", 502);
    }
    const prompts = buildLivingBrainPrompts({
      profile: payload.profile || {},
      report: effectiveReport || {},
      messages,
      clinicContext,
      brainMemory,
      focusedContext,
      activeBrainMode
    });
    const reqSpec = buildBrainProviderRequest(config, prompts);

    let response;
    try {
      response = await fetchImpl(reqSpec.url, {
        method: "POST",
        headers: reqSpec.headers,
        body: reqSpec.body,
        signal: AbortSignal.timeout(config.timeoutMs)
      });
    } catch (err) {
      if (err?.name === "TimeoutError" || err?.name === "AbortError" || /timeout|aborted/i.test(String(err?.message || ""))) {
        throw createBrainError("TIMEOUT", "외부 AI 두뇌 응답 시간이 초과되었습니다.", 504);
      }
      throw createBrainError("NETWORK_ERROR", "외부 AI 두뇌 네트워크 연결에 실패했습니다.", 502);
    }

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw createBrainError("AUTH_ERROR", `외부 AI 인증 실패(HTTP ${response.status})`, 401);
      }
      if (response.status === 429) {
        throw createBrainError("RATE_LIMIT", "외부 AI 호출 한도(429) 초과", 502);
      }
      throw createBrainError("PROVIDER_ERROR", `외부 AI 오류 응답(HTTP ${response.status})`, 502);
    }

    let responseJson;
    try {
      responseJson = await response.json();
    } catch {
      throw createBrainError("SCHEMA_ERROR", "외부 AI 응답 본문이 JSON이 아닙니다.", 502);
    }

    const rawText = extractBrainProviderText(config.provider, responseJson);
    const parsedObj = parseLlmJsonResponse(rawText);
    const normalizedReply = normalizeBrainReply(parsedObj, localReply);

    return {
      meta: {
        engineMode: "live",
        requestedMode: config.mode,
        provider: config.provider,
        model: config.model,
        activeBrainMode,
        focusedTitle: focusedContext?.title || null,
        fallbackReason: null,
        errorCode: null,
        respondedAt: new Date().toISOString()
      },
      reply: normalizedReply
    };
  } catch (err) {
    if (err?.code === "INVALID_AI_CONFIG") throw err;
    const errorCode = err?.code || "NETWORK_ERROR";
    if (config.fallbackOnError !== false) {
      console.warn(`[ART CAREER STUDIO] Living Brain fallback (${config.provider}/${errorCode}): ${err?.message || ""}`);
      return {
        meta: {
          engineMode: "local-fallback",
          requestedMode: config.mode,
          provider: config.provider,
          model: null,
          activeBrainMode,
          focusedTitle: focusedContext?.title || null,
          fallbackReason: buildFallbackReason(errorCode),
          errorCode,
          respondedAt: new Date().toISOString()
        },
        reply: localReply
      };
    }
    throw createBrainError(errorCode, err?.message || "실시간 AI 두뇌 호출에 실패했습니다.", err?.status || 502, {
      fallbackAvailable: true
    });
  }
}
