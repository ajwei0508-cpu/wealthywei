// Personality-DNA Career Cluster Portfolio, Korean Medicine Clinic Operation OS & Proactive Brain Briefing
// Acyclic module: zero camelCase trait keys in prose, strict Korean batchim josa, medical-law (의료법 제56조) guardrails.

import { ENERGY_DRAIN_OPTIONS, ENERGY_RECHARGE_OPTIONS } from "../schema/profiling.js";
import { CAREER_CLUSTERS } from "../data/careers.js";

const RECHARGE_LABEL_MAP = Object.fromEntries(ENERGY_RECHARGE_OPTIONS.map((o) => [o.id, o.label]));
const DRAIN_LABEL_MAP = Object.fromEntries(ENERGY_DRAIN_OPTIONS.map((o) => [o.id, o.label]));

function hasBatchim(phrase) {
  if (!phrase || typeof phrase !== "string") return false;
  let core = phrase.trim().replace(/['"’”」』\]\}]+$/g, "").trim();
  core = core.replace(/\s*\([^)]*\)\s*$/g, "").trim();
  if (!core) return false;
  const ch = core[core.length - 1];
  const code = ch.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0;
  if (/[0-9]/.test(ch)) return ["0", "1", "3", "6", "7", "8"].includes(ch);
  if (/[A-Za-z]/.test(ch)) return ["L", "M", "N", "R", "l", "m", "n", "r"].includes(ch);
  return false;
}

function josa(phrase, pair) {
  const b = hasBatchim(phrase);
  if (pair === "을/를") return b ? "을" : "를";
  if (pair === "이/가") return b ? "이" : "가";
  if (pair === "과/와") return b ? "과" : "와";
  return b ? "은" : "는";
}

function withJosa(phrase, pair) {
  return `${phrase}${josa(phrase, pair)}`;
}

const CLUSTER_META = {
  "테크·데이터 빌더": {
    coreIdentity: "복잡한 문제를 깔끔하게 정리하고, 실제로 잘 돌아가는 시스템과 자동화 도구를 직접 만드는 분야",
    clinicSynergy:
      "한의원 차트(EMR) 데이터 정리, 한눈에 보이는 환자 경과 안내표, AI 예약·안내·콘텐츠 자동화를 직접 세팅해 두시면 원장님이 반복 일에 지치지 않고 진료와 병원 효율을 함께 끌어올릴 수 있어요.",
    watchOut:
      "시스템을 완벽하게 만드는 데만 집중하다 보면 환자분들이 느끼는 따뜻함이나 직원 동선을 놓치기 쉬우니 현장 눈높이도 함께 챙겨 보시면 좋아요."
  },
  "프로덕트·전략·리서치": {
    coreIdentity: "환자와 고객의 마음을 읽고 자료를 바탕으로 꼭 맞는 서비스와 성장 방법을 기획하는 분야",
    clinicSynergy:
      "단순히 시술만 나열하기보다 다이어트·탈모·통증·안면 케어 같은 주력 진료를 환자분 눈높이에 맞춘 알기 쉬운 코스로 정리해, 재진과 만족도를 자연스럽게 높일 수 있어요.",
    watchOut:
      "좋은 아이디어를 계획표로만 남겨두지 말고, 실제로 현장에서 챙겨줄 담당자를 정해 바로 하나씩 실행해 보는 게 중요해요."
  },
  "설득·수익·리더십": {
    coreIdentity: "사람 마음을 얻어 신뢰를 쌓고, 팀과 사업을 활기차게 키워나가는 분야",
    clinicSynergy:
      "원장님의 시원시원한 설명과 믿음직한 이미지를 살린 초진 상담, 지역 모임·기업 제휴, 원장님 이름의 브랜드 팬덤 형성과 지점 확장에 아주 큰 강점이 있어요.",
    watchOut:
      "직접 만나고 설득하는 일정이 너무 빽빽해지면 컨디션에 따라 병원 매출이 흔들릴 수 있으니, 꼼꼼한 운영 실장님께 일상 관리를 꼭 나누어 맡기세요."
  },
  "크리에이티브·미디어·독립 크리에이터": {
    coreIdentity: "나만의 감각과 이야기, 콘텐츠와 브랜드로 남들이 따라 하기 어려운 매력을 만드는 분야",
    clinicSynergy:
      "의료법 제56조를 안전하게 지키면서 원장님만의 색깔이 담긴 건강 정보 글·영상·강의나 자체 건강·뷰티 브랜드로 한의원 밖에서도 사랑받는 새 수익원을 만들 수 있어요.",
    watchOut:
      "기분이나 컨디션에 따라 콘텐츠와 예약 응대가 들쭉날쭉해질 수 있으니, 편집·업로드·일상 안내는 AI나 직원분과 꼭 나누어 운영하시는 게 좋아요."
  },
  "휴먼케어·임상·HR·교육": {
    coreIdentity: "한 사람 한 사람의 이야기를 깊이 들어주고, 따뜻한 믿음 속에서 건강한 변화를 돕는 분야",
    clinicSynergy:
      "초진 때 마음을 편하게 열어주는 '우리 가족 주치의 같은 한의원'을 만들어, 광고비에 크게 기대지 않고도 소개와 재진으로 탄탄하게 사랑받는 병원을 꾸릴 수 있어요.",
    watchOut:
      "환자분 한 분 한 분께 마음을 너무 많이 쓰시다 보면 원장님이 먼저 지치실 수 있어요. 하루에 받는 새 환자 수 상한선과 쉬는 시간을 꼭 지켜주세요."
  },
  "운영·재무·AI 네이티브 스페셜리스트": {
    coreIdentity: "돈의 흐름과 깔끔한 매뉴얼, AI 자동화를 엮어 안정적이고 편하게 굴러가는 구조를 만드는 분야",
    clinicSynergy:
      "비용·재진율·홍보 효과를 숫자로 한눈에 관리하고, 매뉴얼과 AI 자동화를 더해 원장님이 매 순간 붙어 있지 않아도 매달 안정적으로 돌아가는 탄탄한 한의원을 만들 수 있어요.",
    watchOut:
      "효율과 숫자만 너무 강조하면 병원 분위기가 차가워질 수 있으니, 환자 응대와 직원 격려에는 따뜻한 여유를 남겨두세요."
  }
};

/**
 * Aggregates all 34 scored careers into ranked Career Cluster (직업군) portfolios.
 */
export function buildCareerClusterRecommendations(scoredList, profilerCtx) {
  const { profilingSummary, rechargeSet } = profilerCtx;
  const t = profilingSummary.effectiveTraits;

  const grouped = new Map();
  for (const clusterName of CAREER_CLUSTERS) {
    grouped.set(clusterName, []);
  }
  for (const entry of scoredList) {
    const key = entry.career.cluster;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(entry);
  }

  const clusterScores = [];
  for (const [clusterName, entries] of grouped.entries()) {
    if (entries.length === 0) continue;
    const sorted = [...entries].sort(
      (a, b) => b.weightedTotal - a.weightedTotal || b.axisScores.fit - a.axisScores.fit
    );
    const top3 = sorted.slice(0, 3);
    const w0 = top3[0]?.weightedTotal ?? 60;
    const w1 = top3[1]?.weightedTotal ?? w0;
    const w2 = top3[2]?.weightedTotal ?? w1;
    const avgFit = Math.round(top3.reduce((s, e) => s + e.axisScores.fit, 0) / top3.length);
    const clusterScore = Math.round(w0 * 0.5 + w1 * 0.3 + w2 * 0.2);

    const meta = CLUSTER_META[clusterName] || {
      coreIdentity: `${clusterName} 분야의 핵심 역량을 활용하는 직업군`,
      clinicSynergy: "한의원 현업의 진료·운영 구조에 해당 직업군의 강점을 접목해 차별화할 수 있습니다.",
      watchOut: "에너지 방전 요인이 누적되지 않도록 역할 경계를 명확히 설계해야 합니다."
    };

    const rechargeNames = [...rechargeSet]
      .slice(0, 2)
      .map((id) => RECHARGE_LABEL_MAP[id])
      .filter(Boolean)
      .join(", ");

    const topRoleTitles = top3.map((e) => e.career.title).join(", ");
    const fitSummary =
      `${withJosa(clusterName, "은/는")} 대표 추천 직업 3가지(${topRoleTitles})를 기준으로 평균 성향 일치 ${avgFit}점, 분야 종합 ${clusterScore}점이 나왔어요. ` +
      `${meta.coreIdentity}라서, 지금 성향의 분석 깊이(${t.analyticalDepth}점)·대인 에너지(${t.extraversion}점)·직접 실행(${t.executionVsPersuasion}점)` +
      `${rechargeNames ? ` 그리고 힘이 나는 순간(${rechargeNames})` : ""}과 아주 잘 어울려요.`;

    clusterScores.push({
      clusterName,
      clusterScore,
      avgFit,
      coreIdentity: meta.coreIdentity,
      fitSummary,
      representativeRoles: top3.map((e) => ({
        careerId: e.career.id,
        title: e.career.title,
        weightedTotal: e.weightedTotal,
        salaryBand: e.career.marketReality.koreanSalaryBand
      })),
      clinicSynergy: meta.clinicSynergy,
      watchOut: meta.watchOut
    });
  }

  clusterScores.sort((a, b) => b.clusterScore - a.clusterScore || b.avgFit - a.avgFit);

  return clusterScores.slice(0, 4).map((item, idx) => ({
    rank: idx + 1,
    clusterName: item.clusterName,
    clusterScore: item.clusterScore,
    coreIdentity: item.coreIdentity,
    fitSummary: item.fitSummary,
    representativeRoles: item.representativeRoles,
    clinicSynergy: item.clinicSynergy,
    watchOut: item.watchOut
  }));
}

function classifyClinicDirectorArchetype(profilerCtx) {
  const { profile, profilingSummary, rechargeSet, drainSet, constraintMatches } = profilerCtx;
  const t = profilingSummary.effectiveTraits;
  const tr = profile.tradeoffs;
  const hasNoOvertime = constraintMatches.some((c) => c.id === "constraint_no_overtime");

  const scores = [
    {
      id: "data_system_builder",
      title: "데이터·시스템으로 깔끔하게 이끄는 정밀 진료형 원장",
      score:
        t.analyticalDepth * 0.34 +
        t.executionVsPersuasion * 0.28 +
        (100 - t.extraversion) * 0.2 +
        t.craftDepthVsBreadth * 0.18 +
        (rechargeSet.has("deep_solo_flow") || rechargeSet.has("building_tangible") ? 10 : 0)
    },
    {
      id: "charisma_brand_leader",
      title: "든든한 소통과 팬덤으로 이끄는 브랜드형 원장",
      score:
        t.extraversion * 0.32 +
        (100 - t.executionVsPersuasion) * 0.3 +
        tr.depthVsInfluence * 0.22 +
        tr.soloOwnershipVsTeamScale * 0.16 +
        (rechargeSet.has("persuading_crowd") || rechargeSet.has("mentoring_leading") ? 10 : 0)
    },
    {
      id: "creative_niche_ip",
      title: "특화 진료와 나만의 콘텐츠로 넓혀가는 크리에이티브 원장",
      score:
        t.convergentVsDivergent * 0.32 +
        (100 - t.structurePreference) * 0.24 +
        tr.compVsAutonomy * 0.22 +
        tr.stabilityVsUpside * 0.22 +
        (rechargeSet.has("connecting_ideas") || rechargeSet.has("autonomy_schedule") ? 10 : 0)
    },
    {
      id: "empathy_concierge_doctor",
      title: "따뜻한 공감과 1:1 케어로 신뢰받는 주치의형 원장",
      score:
        t.empathyVsObjectivity * 0.38 +
        t.craftDepthVsBreadth * 0.22 +
        (100 - tr.meaningVsMarket) * 0.22 +
        (100 - t.riskTolerance) * 0.18 +
        (rechargeSet.has("helping_person") ? 14 : 0)
    },
    {
      id: "lean_automated_solo",
      title: "작지만 알차게 AI 자동화로 편하게 굴리는 소수정예 원장",
      score:
        tr.compVsAutonomy * 0.28 +
        (100 - tr.soloOwnershipVsTeamScale) * 0.26 +
        (100 - t.extraversion) * 0.2 +
        t.structurePreference * 0.14 +
        (hasNoOvertime || drainSet.has("meaningless_meetings") ? 14 : 0)
    },
    {
      id: "scale_process_ceo",
      title: "체계적인 매뉴얼과 팀워크로 키워가는 경영형 원장",
      score:
        t.structurePreference * 0.28 +
        tr.soloOwnershipVsTeamScale * 0.28 +
        tr.meaningVsMarket * 0.24 +
        (100 - t.craftDepthVsBreadth) * 0.2 +
        (rechargeSet.has("clear_metrics") || rechargeSet.has("mentoring_leading") ? 8 : 0)
    }
  ];

  scores.sort((a, b) => b.score - a.score);
  return scores[0];
}

/**
 * Generates a personality-DNA-tailored Korean Medicine Clinic Operation OS.
 */
export function buildClinicOperationStrategy(profilerCtx, scoredList, careerClusters) {
  const { profile, profilingSummary, drainSet, constraintMatches } = profilerCtx;
  const t = profilingSummary.effectiveTraits;
  const tr = profile.tradeoffs;
  const ctx = profile.clinicContext || { currentRole: "", clinicFocus: "", clinicPainPoint: "" };
  const topCluster = careerClusters[0]?.clusterName || scoredList[0]?.career.cluster || "프로덕트·전략·리서치";
  const topRole = scoredList[0]?.career.title || "핵심 전문 포지션";
  const archetype = classifyClinicDirectorArchetype(profilerCtx);

  const isIntroverted = t.extraversion <= 45;
  const isHighExecution = t.executionVsPersuasion >= 58;
  const isHighStructure = t.structurePreference >= 58;
  const isHighEmpathy = t.empathyVsObjectivity >= 60;
  const isHighDivergent = t.convergentVsDivergent >= 60;
  const hasNoOvertime = constraintMatches.some((c) => c.id === "constraint_no_overtime");
  const drainNames = [...drainSet]
    .slice(0, 2)
    .map((id) => DRAIN_LABEL_MAP[id])
    .filter(Boolean)
    .join(", ");

  const contextNote = [ctx.currentRole, ctx.clinicFocus, ctx.clinicPainPoint].filter(Boolean).join(" / ");

  const executiveSummary =
    `원장님의 성향은 '${archetype.title}' 방식과 가장 편안하게 잘 맞아요. ` +
    `한의원의 모든 일을 혼자 다 끌어안기보다, 원장님이 즐거워하고 잘하시는 부분(${
      isHighExecution ? "정확한 진단, 치료 계획 세우기, 시스템 정리" : isHighEmpathy ? "깊이 있는 1:1 초진 공감과 정성 어린 치료" : "브랜드 방향 잡기, 핵심 상담, 성장 기획"
    })에만 집중하시고, 금방 지치는 일(${drainNames || "반복 행정과 번거로운 조율"})은 잘 맞는 직원분과 AI 자동화에 나누어 맡기시면 몸도 편해지고 매출도 더 단단해져요.` +
    (contextNote ? ` 적어주신 현재 상황(${contextNote})도 함께 담아 정리해 드렸어요.` : "");

  // #1 Complementary Staff Hire
  let keyHireRecommendation;
  if (isIntroverted && isHighExecution) {
    keyHireRecommendation = {
      roleTitle: "밝고 따뜻한 전담 상담실장 (환자 응대 · 비용 안내 · 재진 챙기기)",
      whyNeeded:
        "원장님은 꼼꼼히 진단하고 치료 시스템을 짜는 데 정말 강하시지만, 반복해서 사람을 설득하고 감정 응대를 하다 보면 금방 기운이 빠지세요.",
      delegationScope:
        "처음 오신 환자분 반갑게 맞이하기, 비용과 치료 일정 안내, 재진 연락, 데스크 문의 응대를 실장님께 맡기시고, 원장님은 '정확한 진단과 치료 방향 설명'에만 집중해 보세요."
    };
  } else if (!isHighStructure && (isHighDivergent || !isIntroverted)) {
    keyHireRecommendation = {
      roleTitle: "꼼꼼하고 차분한 총괄 운영실장 (매뉴얼 · 재고 · 정산 · 일정 관리)",
      whyNeeded:
        "원장님은 좋은 아이디어를 내고 상담과 브랜드를 키우는 힘이 크시지만, 매일 반복되는 정산·재고·직원 근태 챙기기에 묶이면 추진력이 뚝 떨어지세요.",
      delegationScope:
        "매일 매출과 재고 정리, 직원 일정과 체크리스트 관리, 예약 배정을 총괄 실장님께 맡기시고, 원장님은 일주일에 한 번 핵심 숫자만 가볍게 확인해 보세요."
    };
  } else if (isHighEmpathy) {
    keyHireRecommendation = {
      roleTitle: "시간과 기준을 잘 지켜주는 운영 매니저 (예약 관리 · 수납 · 안내 전담)",
      whyNeeded:
        "따뜻하고 공감을 잘하시는 원장님일수록 환자분의 무리한 부탁을 거절하기 어려워 진료 시간이 길어지고 쉽게 지치세요.",
      delegationScope:
        "예약 시간표 지키기, 비용 안내와 수납, 진료 외 문의를 매니저님께 맡겨두시면 원장님은 마음 편히 치료와 따뜻한 공감에만 집중하실 수 있어요."
    };
  } else {
    keyHireRecommendation = {
      roleTitle: "홍보 · 고객 관리 전담 매니저 (블로그 · 알림톡 · 일정 실행)",
      whyNeeded:
        "큰 그림을 보는 감각이 좋으신 원장님이 직접 글 올리고 잔무를 챙기다 보면 정말 중요한 진료와 경영 아이디어에 쓸 시간이 줄어들어요.",
      delegationScope:
        "네이버 플레이스·블로그·SNS 올리기, 재진 안내 메시지 보내기, 촬영·편집 보조를 맡기시고 원장님은 큰 방향 결정과 중요한 진료에 집중해 보세요."
    };
  }

  const pillars = [
    {
      id: "clinical_model",
      title: "1. 나에게 맞는 진료 방식 정하기",
      strategy:
        isIntroverted || isHighEmpathy
          ? `환자 수만 무리하게 많이 보기보다 '100% 사전 예약제 · 한 분 한 분 정성껏 보는 특화 진료'로 꾸려 보세요.${
              ctx.clinicFocus ? ` 특히 '${ctx.clinicFocus}' 분야를 중심으로` : ""
            } 하루에 받는 새 환자 수 상한선을 정해두고, 그림이나 표로 쉽게 설명해 드리면 덜 지치면서도 진료 가치가 훨씬 높아져요.`
          : `주력 진료를 '1단계 정밀 진단 → 2단계 집중 치료 → 3단계 유지 관리'처럼 환자분이 이해하기 쉬운 3단계 코스로 정리해 보세요.${
              ctx.clinicFocus ? ` '${ctx.clinicFocus}' 주력 과목을 앞세워` : ""
            } 원장님이 큰 방향을 잡아드리고 보조 치료와 안내는 팀이 매끄럽게 이어받는 방식이 아주 잘 맞아요.`,
      metric: hasNoOvertime
        ? "살펴볼 기준: 야근·초과진료 없이 정시 퇴근 지키기 + 시간당 진료 만족도와 재진율"
        : "살펴볼 기준: 초진 후 치료 이어가는 비율, 꾸준히 찾아주시는 단골 환자 비율, 원장님 컨디션"
    },
    {
      id: "consultation_delegation",
      title: "2. 초진 상담과 일 나누기",
      strategy:
        isIntroverted || isHighExecution
          ? "원장님이 말로 길게 설득하려 하시면 목도 아프고 에너지가 금방 닳아요. 미리 적어받는 문진표와 한눈에 보이는 상태 설명 카드로 5분 안에 핵심 진단만 깔끔하게 설명하시고, 비용·기간·예약 조율은 상담실장님이 이어받는 2단계 분업이 훨씬 편해요."
          : "원장님의 신뢰감 있는 설명이 돋보이는 '15분 핵심 초진 상담'에 집중해 보세요. 대신 사전 문진 정리, 보험·수납 안내, 재진 확인 연락은 직원분이 정리된 안내문으로 맡아주시면 원장님 목과 에너지를 크게 아낄 수 있어요.",
      metric: "살펴볼 기준: 원장님의 반복 설명 시간 40% 줄이기 & 환자분 치료 동의율 안정"
    },
    {
      id: "team_culture",
      title: "3. 직원과 편하게 호흡 맞추는 법",
      strategy:
        drainSet.has("meaningless_meetings") || isIntroverted
          ? "길고 피곤한 전체 회의 대신 '1장짜리 업무 체크리스트 + 아침 5분 간단 확인 + 일주일에 한 번 15분 대화'로 단순하게 바꿔보세요. 말로 매번 지시하기보다 '여기까지 하시면 돼요'라고 기준을 적어두면 원장님도 편하고 직원분도 눈치 보지 않아 좋아해요."
          : "일주일 목표와 환자분들의 좋은 후기를 함께 나누는 밝은 짧은 미팅과 분명한 칭찬·보상을 연결해 보세요. 다만 새로운 아이디어를 너무 자주 바꾸면 직원들이 헷갈릴 수 있으니 '한 달에 한 번만 새 방식 정하기' 약속을 두시면 좋아요.",
      metric: "살펴볼 기준: 직원분들 오래 함께하는 기간 & 원장님을 중간중간 부르는 횟수 줄어들기"
    },
    {
      id: "marketing_branding",
      title: "4. 지치지 않는 홍보 & 브랜딩 (의료법 제56조 안전)",
      strategy:
        isIntroverted || isHighExecution
          ? "억지로 카메라 앞에서 연기할 필요 없어요! 원장님의 꼼꼼한 강점을 살려 '증상의 원인과 생활 관리법을 알기 쉽게 풀어주는 검색 글(블로그·홈페이지), 자가체크 표, AI 보조 정보 콘텐츠'로 스스로 믿고 찾아오는 환자분을 모아 보세요. 치료 효과를 단정하거나 비교·후기 유도를 피하는 의료법 제56조 원칙을 꼭 지켜 안전하게 운영해요."
          : "원장님의 친근한 말투와 믿음직한 모습을 살려 '자주 묻는 건강 Q&A 짧은 영상·유튜브·지역 건강 이야기'로 팬을 만들어 보세요. 단, 자극적인 전후 비교나 '100% 완치·최고'처럼 의료법 제56조에 걸리는 표현은 꼭 빼고 정직한 건강 정보로 신뢰를 쌓으세요.",
      metric: "살펴볼 기준: 글·영상을 보고 스스로 찾아오는 환자 비율 & 의료법 위반 걱정 0건"
    },
    {
      id: "ai_automation",
      title: "5. AI와 자동화로 원장님 시간 아끼기",
      strategy:
        "원장님을 가장 피곤하게 하는 4가지 반복 일(① 문진 내용 요약과 차트 초안 정리, ② 재진 안내·생활 관리 메시지 자동 발송, ③ 건강 정보 글 초안 만들기, ④ 매달 신환·재진 현황 한눈에 보기)을 AI 도구에 먼저 맡겨 보세요. 원장님은 AI가 절대 대신할 수 없는 '정확한 진단과 따뜻한 믿음'에만 집중하시면 돼요.",
      metric: "살펴볼 기준: 일주일에 행정·홍보에 쓰던 원장님 시간 절반 이하로 줄이기"
    },
    {
      id: "diversification",
      title: `6. 한의원 본업 + '${topCluster}' 새 수익 연결하기`,
      strategy:
        `진료 시간에만 수입이 묶여 있으면 원장님 체력이 곧 한계가 돼요. 추천 1순위 직업군인 ${withJosa(topCluster, "과/와")} 대표 추천 직업(${topRole})의 강점을 한의원 경험과 엮어, ` +
        `${
          topCluster === "테크·데이터 빌더" || topCluster === "운영·재무·AI 네이티브 스페셜리스트"
            ? "한의원용 AI 진료 도우미·환자 관리 프로그램, 차트 자동화 도구, 동료 원장님들을 돕는 AI 세팅 자문"
            : topCluster === "크리에이티브·미디어·독립 크리에이터"
              ? "알기 쉬운 건강 가이드 전자책·온라인 강의, 한방 원리를 담은 자체 건강·뷰티 브랜드 상품"
              : topCluster === "설득·수익·리더십"
                ? "특화 클리닉 네트워크 확장, 기업 임직원 건강 관리 제휴, 병원 운영 강연·자문"
                : "질환별 맞춤 생활 관리 프로그램, 원장님만의 노하우를 담은 교육·자문 콘텐츠"
        }처럼 '진료실 밖에서도 꾸준히 쌓이는 두 번째 수익원'을 1년 안에 천천히 만들어 보세요.`,
      metric: "살펴볼 기준: 1년 안에 진료 외 수익(콘텐츠·시스템·브랜드) 15~30% 작게 시험해 보기"
    }
  ];

  const redTeamWarnings = [
    {
      category: "원장님 체력과 마음이 먼저 지칠 수 있는 점",
      risk: `평소 쉽게 지치는 '${drainNames || "반복 행정과 빽빽한 일정"}'에 계속 시달리시면 매출이 올라도 6~12개월 안에 의욕이 뚝 떨어지고 진료까지 힘들어질 수 있어요.${
        ctx.clinicPainPoint ? ` 지금 고민 중인 '${ctx.clinicPainPoint.slice(0, 70)}' 부분을 오래 두실수록 더 빨리 지치세요.` : ""
      }`,
      guardrail:
        "일주일에 반나절은 아예 진료를 비워두는 '원장님 쉬고 정리하는 시간'을 예약표에 잠가두시고, 가장 힘든 일 1가지를 이번 달 안에 직원이나 AI에게 넘겨 보세요."
    },
    {
      category: "직원분들이 힘들어 퇴사가 잦아질 수 있는 점",
      risk:
        tr.soloOwnershipVsTeamScale <= 45 || isHighExecution
          ? "원장님이 꼼꼼하시다 보니 기준을 적어두지 않고 결과만 지적하거나 자주 바꾸시면, 좋은 실장님과 직원분들이 눈치를 보다 빨리 떠나실 수 있어요."
          : "병원을 빠르게 키우다 보면 누구의 일인지 경계가 흐려져 데스크와 치료실 사이에 작은 오해가 쌓일 수 있어요.",
      guardrail:
        "매일 반복되는 원내 일 10가지만 1장짜리 체크리스트로 깔끔하게 적어두고, 방식을 바꿀 때는 '왜 바꾸는지'를 따뜻하게 함께 공유해 주세요."
    },
    {
      category: "의료법 제56조와 환자분 신뢰를 해칠 수 있는 점",
      risk:
        "치료 효과를 단정하거나 다른 병원과 비교하는 문구, 무리한 후기 이벤트, 또는 광고 냄새가 진한 복사·붙여넣기 글은 의료법 문제뿐 아니라 환자분이 3초 만에 창을 닫고 나가게 만들어요.",
      guardrail:
        "모든 홍보 글과 안내문에 '정확한 건강 정보 · 개인차 안내 · 네이버 공식 지도 위젯 활용' 원칙을 지켜주시고, 과장된 광고 대신 정직하고 친절한 설명으로 믿음을 얻으세요."
    }
  ];

  const quickWins30Days = [
    `[1주차 · 내 시간 지키기] 최근 2주 동안 나를 가장 지치게 했던 일 3가지를 적어보고, 그중 1가지를 '${keyHireRecommendation.roleTitle.split("(")[0].trim()}' 분이나 AI 자동화에 넘길 계획을 세워 보세요.`,
    `[2~3주차 · 설명 피로 줄이기] ${
      ctx.clinicFocus ? `'${ctx.clinicFocus}' ` : "주력 진료 "
    }처음 오신 환자분이 5분 만에 쉽게 이해할 수 있는 '1장 그림·요약 안내표'와 기본 재진 안내 문자를 만들어 두시면 설명이 훨씬 편해져요.`,
    `[4주차 · 가벼운 확장 첫걸음] 추천 1순위 직업군(${topCluster})의 강점을 살려 한의원 밖으로 넓혀볼 작은 실험(자동화 도구, 쉬운 건강 칼럼, 특화 코스 기획 중 1개)을 딱 하나만 먼저 시도해 보세요.`
  ];

  return {
    directorArchetype: archetype.title,
    executiveSummary,
    keyHireRecommendation,
    pillars,
    redTeamWarnings,
    quickWins30Days
  };
}

/**
 * Generates the Active Living Brain's opening proactive interpretation & 3 sharp questions.
 */
export function buildProactiveBriefing(profilerCtx, scoredList, careerClusters, clinicStrategy) {
  const { profile, profilingSummary, drainSet } = profilerCtx;
  const t = profilingSummary.effectiveTraits;
  const top1 = scoredList[0]?.career;
  const topCluster = careerClusters[0]?.clusterName || top1?.cluster || "전략·리서치";
  const secondCluster = careerClusters[1]?.clusterName || scoredList[1]?.career?.cluster || "크리에이티브";
  const ctx = profile.clinicContext || { currentRole: "", clinicFocus: "", clinicPainPoint: "" };
  const topContradiction = profilingSummary.contradictions?.[0] || null;
  const primaryDrain = [...drainSet][0] ? DRAIN_LABEL_MAP[[...drainSet][0]] : "반복적이고 비효율적인 업무";

  const coreInsight =
    `AI 멘토의 첫마디: 결과를 살펴보니 단순히 '${top1?.title}' 하나만 잘 맞는 게 아니에요. ` +
    `'${topCluster}' 분야를 큰 중심으로 삼고 '${secondCluster}' 감각을 살짝 더해 주시면 가장 즐겁고 성과도 잘 나오는 조합이에요. ` +
    `한의원(지금 하시는 일)에서는 '${clinicStrategy.directorArchetype}' 방식으로 운영하셔야 덜 지치고 오래 웃으며 일하실 수 있어요.`;

  const hiddenTension = topContradiction
    ? `살짝 챙겨볼 마음속 고민: ${topContradiction} 이 균형을 먼저 잡아두시면 열심히 일해도 번아웃 없이 훨씬 편안해요.`
    : `미리 챙겨볼 피로 포인트: '${primaryDrain}' 같은 상황이 반복되면 기운이 가장 빨리 빠지세요. 일을 고르거나 한의원을 운영하실 때 이 부분을 먼저 줄여주시는 게 무엇보다 중요해요.`;

  const clinicOpportunity =
    ctx.clinicPainPoint
      ? `적어주신 '${ctx.clinicPainPoint}' 고민은 원장님이 부족해서가 아니라, 원래 성격과 맞지 않는 방식으로 일을 떠안고 계셔서 생긴 거예요. '${clinicStrategy.keyHireRecommendation.roleTitle.split("(")[0].trim()}' 분과 역할을 나누고 AI 자동화를 붙이면 훨씬 가벼워져요.`
      : `한의원 운영 아이디어: 진료실 안에서는 '${clinicStrategy.directorArchetype}' 방식으로 피로를 줄이고, 진료실 밖에서는 '${topCluster}' 강점을 살려 두 번째 수익원을 천천히 키워보시는 투트랙이 아주 좋아요.`;

  const proactiveQuestions = [
    ctx.clinicPainPoint
      ? `적어주신 '${ctx.clinicPainPoint.slice(0, 40)}' 고민을 이번 달 안에 줄이려면, 지금 가장 먼저 내려놓고 싶은 일 1가지는 무엇인가요?`
      : `요즘 한의원(또는 지금 일)에서 가장 기운이 많이 빠지는 순간은 '초진 상담과 응대', '직원 관리와 행정', '홍보와 환자 모으기' 중 어디인가요?`,
    `추천 1순위 '${topCluster}'과 2순위 '${secondCluster}' 중에서, 지금 하는 일과 연결해 앞으로 키워보고 싶은 방향은 어느 쪽이 더 끌리시나요?`,
    `지금 생각 중인 한의원 운영 방식이나 새 진로 계획에서, 나중에 발목을 잡을 수 있는 주의점 3가지를 미리 편하게 점검해 볼까요?`
  ];

  return {
    coreInsight,
    hiddenTension,
    clinicOpportunity,
    proactiveQuestions
  };
}
