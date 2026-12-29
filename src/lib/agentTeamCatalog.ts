import type { ClinicMenuPermissions } from "@/lib/menuPermissions";
import type {
  AgentTeamCategoryGroup,
  AgentTeamId,
  AgentTeamRecord,
} from "@/types/aiPartner";

export type TeamPermissionKey =
  | "canUseCards"
  | "canUseCareerFinder"
  | "canUseStaffSettings"
  | "canUseConsulting"
  | "canUseFirstVisit"
  | "canUseHappycall"
  | "canUseAiEmr"
  | "canUseMarketing"
  | "canUseOpening"
  | "canUseTreatment"
  | "canUsePrescription"
  | "canUseLifting";

export interface AgentTeamDefinition {
  id: AgentTeamId;
  name: string;
  shortName: string;
  leaderTitle: string;
  menuLabel: string;
  menuPath: string;
  group: AgentTeamCategoryGroup;
  groupLabel: string;
  permissionKey: TeamPermissionKey;
  requiredApprovalLabel: string;
  accentColor: string;
  authorityFramework: string;
  missionSummary: string;
  internalKnowledgeGuide: string;
  defaultResearchTopics: string[];
  missionTarget: "진료" | "직원" | "원장경영";
}

export const AGENT_TEAM_CATALOG: AgentTeamDefinition[] = [
  // 1. 기본 운영 3팀 (승인 원장님 전체 채용 가능)
  {
    id: "patent_ip",
    name: "변리사·지식재산팀",
    shortName: "변리사·지식재산",
    leaderTitle: "상표·특허·법인 전담 수석 변리사",
    menuLabel: "상표·특허·상용화 법무",
    menuPath: "/ai-partner",
    group: "base",
    groupLabel: "기본 운영 팀",
    permissionKey: "canUseCards",
    requiredApprovalLabel: "마스터 전용",
    accentColor: "#818CF8",
    authorityFramework: "한국 상표법(공존동의제·유사군 한정) · AI 특허 권리화 전략",
    missionSummary:
      "아지트 브랜드 상표권 충돌 방어, 의료·한의원 전용 지정상품 좁히기, AI 작동 구조 특허 출원, 법인 업종 추가·약관 리스크를 전담 분석합니다.",
    internalKnowledgeGuide:
      "카카오 '아지트(Agit)'와 피플스테크 '아지트(AZIT)'의 선등록 상표 충돌 리스크를 상시 점검하고, ① 한의원·의료 경영 전용 지정상품 한정(9류·42류·35류) ② 마스코트 도형 결합 로고 상표 ③ 상표 공존동의제(2024.5 시행) ④ 고유 AI 작동 구조 특허 ⑤ 법인 소프트웨어·통신판매업 업종 추가 전략을 구체적으로 제안합니다.",
    defaultResearchTopics: [
      "카카오 아지트 Agit 피플스테크 AZIT 9류 42류 35류 상표권 지정상품 충돌 회피 사례",
      "한국 상표 공존동의제 및 의료용 AI 소프트웨어 지정상품 한정 등록 성공 전략",
      "AI 에이전트 소프트웨어 특허 등록 요건 및 바뀌지 않는 실행 구조 청구항 작성 사례",
    ],
    missionTarget: "원장경영",
  },
  {
    id: "cards_finance",
    name: "재무·카드팀",
    shortName: "재무·카드",
    leaderTitle: "한의원 재무·원가 수석 팀장",
    menuLabel: "개인카드 통합분류",
    menuPath: "/cards",
    group: "base",
    groupLabel: "기본 운영 팀",
    permissionKey: "canUseCards",
    requiredApprovalLabel: "기본 승인",
    accentColor: "#F59E0B",
    authorityFramework: "피터 드러커(수익·원가 구조) · 현금흐름 방어",
    missionSummary:
      "카드 지출 누수·중복 구독·고정비 급증을 실시간 감시하고, 세무·절세·현금흐름 개선안을 설계합니다.",
    internalKnowledgeGuide:
      "개인카드 통합분류(/cards)의 월별 지출 총액·전월 대비 증감·상위 소비 항목을 점검해 원장님 사업/개인 혼용 지출과 고정비 누수를 찾습니다.",
    defaultResearchTopics: [
      "2026 한의원·개인병의원 고정비 절감 및 경비 처리·세무 실수 예방 최신 사례",
      "병의원 카드 지출 누수·중복 구독·소모품 원가율 관리 베스트 프랙티스",
      "소규모 의료기관 현금흐름 관리 및 원장님 순이익률 개선 전략",
    ],
    missionTarget: "원장경영",
  },
  {
    id: "career_leadership",
    name: "성향·리더십팀",
    shortName: "성향·리더십",
    leaderTitle: "원장 성향·리더십 전담 코치",
    menuLabel: "직업 찾기",
    menuPath: "/career-finder",
    group: "base",
    groupLabel: "기본 운영 팀",
    permissionKey: "canUseCareerFinder",
    requiredApprovalLabel: "기본 승인",
    accentColor: "#38BDF8",
    authorityFramework: "피터 드러커(강점 기반 경영) · 조직 심리",
    missionSummary:
      "원장님의 성향·강점·피로 유발 요인을 바탕으로 번아웃을 막고, 가장 편하게 성과 내는 위임·운영 방식을 설계합니다.",
    internalKnowledgeGuide:
      "직업 찾기(/career-finder) DNA 결과와 원장 성향 진단을 결합해 진료 집중도·위임 방식·직원 소통 화법을 원장님께 딱 맞게 조율합니다.",
    defaultResearchTopics: [
      "개원의·한의사 원장 번아웃 예방 및 위임 리더십 최신 의료경영 연구",
      "의료기관 리더 성향별 직원 소통 갈등 해결 및 회의 구조 개선 사례",
      "원장 1인 의사결정 피로 줄이는 주간 경영 루틴 설계 방법",
    ],
    missionTarget: "원장경영",
  },
  {
    id: "hr_hiring",
    name: "채용·인사팀",
    shortName: "채용·인사",
    leaderTitle: "채용·직원 교육 수석 팀장",
    menuLabel: "채용 지원자 보드 · 직원 관리",
    menuPath: "/settings/staff",
    group: "base",
    groupLabel: "기본 운영 팀",
    permissionKey: "canUseStaffSettings",
    requiredApprovalLabel: "기본 승인",
    accentColor: "#10B981",
    authorityFramework: "짐 콜린스(적재적소 인재) · 온보딩 설계",
    missionSummary:
      "지원자 이력서·거리·원장님 성향 궁합을 정밀 검증하고, 신입 조기 퇴사와 직원 교육 누락을 막는 온보딩을 설계합니다.",
    internalKnowledgeGuide:
      "채용 지원자 보드(A·B·C등급, 통근 거리, 사진 여부, 원장 성향 궁합)와 직원 계정 교육 이수율을 점검해 인력 리스크를 사전 차단합니다.",
    defaultResearchTopics: [
      "한의원 간호조무사·데스크 직원 조기 퇴사 원인 분석 및 장기근속 유지 전략",
      "소규모 병의원 채용 면접 질문·수습기간 30일 온보딩 체크리스트 우수 사례",
      "병원 직원 간 업무 분장 불만과 교육 편차를 줄이는 표준 루틴 설계",
    ],
    missionTarget: "직원",
  },

  // 2. 바른컨설팅 핵심 5팀 (바른컨설팅 승인 시 활성화 · 미승인 시 잠금)
  {
    id: "barun_consulting",
    name: "바른컨설팅팀",
    shortName: "바른컨설팅",
    leaderTitle: "한의원 종합 컨설팅 총괄 팀장",
    menuLabel: "바른컨설팅",
    menuPath: "/director/consultation-system",
    group: "consulting",
    groupLabel: "바른컨설팅 핵심 팀",
    permissionKey: "canUseConsulting",
    requiredApprovalLabel: "바른컨설팅 승인",
    accentColor: "#FBBF24",
    authorityFramework: "아베디스 도나베디안(구조·과정·결과) · 의료법 준수",
    missionSummary:
      "원장 상담법·차팅·한약 시스템·환불 안전 대응·직원 교육까지 한의원 전체 운영 시스템의 병목과 누수를 점검·설계합니다.",
    internalKnowledgeGuide:
      "바른컨설팅 매뉴얼(상담법·질환별 차팅·수양명경락검사·한약 복용/환불 안전·접수/치료실 교육)을 기준으로 현장 편차와 환자 불편을 찾아냅니다. 부작용을 명현현상으로 안내하거나 환불을 무조건 차단하는 행위는 절대 금지합니다.",
    defaultResearchTopics: [
      "국내외 한의원·의원 환자 경험(PX) 불만 TOP 요인 및 대기·상담 동선 개선 사례",
      "한약 처방 후 복용 안내·이상반응 안전 응대 및 신뢰 유지 프로토콜 최신 기준",
      "한의원 접수실·치료실·진료실 간 인수인계 누락 방지 표준 시스템 사례",
    ],
    missionTarget: "원장경영",
  },
  {
    id: "first_visit",
    name: "초진팀",
    shortName: "초진",
    leaderTitle: "초진 전환·정착률 전담 팀장",
    menuLabel: "초진 시스템",
    menuPath: "/first-visit",
    group: "consulting",
    groupLabel: "바른컨설팅 핵심 팀",
    permissionKey: "canUseFirstVisit",
    requiredApprovalLabel: "바른컨설팅 승인",
    accentColor: "#34D399",
    authorityFramework: "로버트 치알디니(신뢰·일관성) · 도나베디안",
    missionSummary:
      "신규 초진 환자가 2회차·3회차로 자연스럽게 이어지지 못하는 지점을 찾아, 부담 없는 설명과 예약 동선을 설계합니다.",
    internalKnowledgeGuide:
      "초진 시스템(/first-visit)의 2회차·3회차 재내원율과 초진 이탈 패턴을 점검하고, 첫 방문 환자가 가장 불편해하는 설명 부족·예후 불안을 해소합니다.",
    defaultResearchTopics: [
      "한의원 초진 환자가 2회차 재내원을 포기하는 실제 이유 및 개선 연구",
      "첫 방문 환자 신뢰를 높이는 의료진 설명 구조(Teach-Back) 및 예후 안내 사례",
      "초진 접수부터 퇴원 다음 예약 잡기까지 이탈을 줄이는 데스크 동선 개선",
    ],
    missionTarget: "진료",
  },
  {
    id: "happycall_retention",
    name: "재내원·문자팀",
    shortName: "재내원·문자",
    leaderTitle: "단골 유지·안부 케어 팀장",
    menuLabel: "재내원 시스템 · 오케이차트",
    menuPath: "/happycall",
    group: "consulting",
    groupLabel: "바른컨설팅 핵심 팀",
    permissionKey: "canUseHappycall",
    requiredApprovalLabel: "바른컨설팅 승인",
    accentColor: "#10B981",
    authorityFramework: "프레드 라이히헬드(충성도·NPS) · 개인화 케어",
    missionSummary:
      "예정치료가 멈춘 환자·미연락 단골·생일 환자를 놓치지 않도록 챙기고, 원장님 1초 결재용 안전 안부 문자를 준비합니다.",
    internalKnowledgeGuide:
      "재내원 시스템(/happycall)과 오케이차트 코호트(단골 등급·가족 묶음·예정치료 미내원·상권 거리)를 분석해 1초 결재 문자 초안과 해피콜 타이밍을 제안합니다.",
    defaultResearchTopics: [
      "병의원 재내원율 향상과 예약 부도(노쇼)를 줄이는 알림·해피콜 타이밍 연구",
      "환자가 광고로 느끼지 않고 감사해하는 병원 안부 문자 문구·빈도 기준",
      "단골 환자 이탈 조기 신호 포착 및 가족 단위 소개(추천) 증가 전략",
    ],
    missionTarget: "직원",
  },
  {
    id: "emr_analytics",
    name: "경영분석팀",
    shortName: "경영분석",
    leaderTitle: "차트 지표·매출 분석 수석 팀장",
    menuLabel: "AI 경영 분석",
    menuPath: "/details",
    group: "consulting",
    groupLabel: "바른컨설팅 핵심 팀",
    permissionKey: "canUseAiEmr",
    requiredApprovalLabel: "바른컨설팅 승인",
    accentColor: "#A78BFA",
    authorityFramework: "피터 드러커(측정 가능한 성과) · 병의원 KPI",
    missionSummary:
      "월별 총매출·급여/비급여 비중·객단가·신환/재진 비율 변동을 추적해 매출 하락 조기 경보와 돌파 설계를 제시합니다.",
    internalKnowledgeGuide:
      "EMR 경영 지표의 월별 매출 추세·비급여 비중·환자당 객단가 변화를 읽어 계절성 하락이나 비급여 편중 리스크를 원장님께 먼저 짚어 드립니다.",
    defaultResearchTopics: [
      "2026 한의원 건강보험·비급여 매출 구조 변화 및 안정적 객단가 관리 지표",
      "계절별 환자 수 변동(비수기)을 방어하는 한의원 진료 포트폴리오 전략",
      "병의원 원장이 매주 5분만 봐야 하는 핵심 경영 지표(KPI) 설계 사례",
    ],
    missionTarget: "원장경영",
  },
  {
    id: "barun_marketing",
    name: "바른마케팅팀",
    shortName: "바른마케팅",
    leaderTitle: "지역 유입·브랜드 신뢰 팀장",
    menuLabel: "바른마케팅",
    menuPath: "/ai-partner",
    group: "consulting",
    groupLabel: "바른컨설팅 핵심 팀",
    permissionKey: "canUseMarketing",
    requiredApprovalLabel: "바른컨설팅 승인",
    accentColor: "#FB7185",
    authorityFramework: "클레이튼 크리스텐슨(환자 진짜 니즈) · 의료법 제56조",
    missionSummary:
      "네이버 플레이스·블로그·지역 상권 유입을 의료법 제56조와 플랫폼 정책 안에서 안전하게 키우고, 저품질 위험을 차단합니다.",
    internalKnowledgeGuide:
      "플레이스 리뷰 응대·블로그 정보글·오케이차트 내원 상권 분포를 결합해 지역 환자 니즈를 분석합니다. 과장광고·치료효과 보장·외부 유도 스팸 등 의료법·플랫폼 위반은 철저히 금지합니다.",
    defaultResearchTopics: [
      "2026 네이버 플레이스·지도 병원 검색 노출 정책 변화 및 저품질 방어 기준",
      "한의원 블로그·SNS 의료광고 심의 및 의료법 제56조 위반 단속 최신 사례",
      "지역 환자가 한의원을 선택할 때 리뷰·홈페이지에서 가장 크게 불안해하는 요소",
    ],
    missionTarget: "원장경영",
  },

  // 3. 전문 과정 4팀 (각 과정 승인 시에만 활성화 · 미승인 시 잠금)
  {
    id: "barun_opening",
    name: "바른개원법팀",
    shortName: "바른개원법",
    leaderTitle: "개원 전략·진단설문 팀장",
    menuLabel: "바른개원법 (진단설문)",
    menuPath: "/survey",
    group: "course",
    groupLabel: "전문 과정 팀",
    permissionKey: "canUseOpening",
    requiredApprovalLabel: "바른개원법 승인",
    accentColor: "#2DD4BF",
    authorityFramework: "클레이튼 크리스텐슨(시장 포지셔닝) · 상권 전략",
    missionSummary:
      "개원·리뉴얼 진단설문과 상권 특성을 분석해 초기 고정비 리스크를 줄이고, 6개월 내 손익분기 돌파 동선을 설계합니다.",
    internalKnowledgeGuide:
      "바른개원법 진단설문(/survey)과 지역 상권 분포를 토대로 입지·인테리어 동선·초기 인력 세팅·초기 100일 환자 확보 계획을 점검합니다.",
    defaultResearchTopics: [
      "2026 신규 개원 한의원 초기 6개월 실패 요인 및 고정비 방어 체크리스트",
      "한의원 입지 상권별(주거지·역세권·오피스) 환자 동선 및 진료시간 최적화 사례",
      "개원 초기 네이버 플레이스·지역 인지도 확보 시 흔한 실수와 개선 방법",
    ],
    missionTarget: "원장경영",
  },
  {
    id: "barun_treatment",
    name: "바른진료법팀",
    shortName: "바른진료법",
    leaderTitle: "임상 진료·환자 소통 팀장",
    menuLabel: "바른진료법",
    menuPath: "/treatment",
    group: "course",
    groupLabel: "전문 과정 팀",
    permissionKey: "canUseTreatment",
    requiredApprovalLabel: "바른진료법 승인",
    accentColor: "#60A5FA",
    authorityFramework: "아베디스 도나베디안(임상 질 관리) · 심평원 기준",
    missionSummary:
      "진료실 설명 흐름·치료 계획 공유·심평원 차팅 안전 기준을 점검해 환자 만족도와 치료 완주율을 높입니다.",
    internalKnowledgeGuide:
      "바른진료법(/treatment)의 진료 프로세스와 커뮤니케이션 원칙을 반영하며, 미시행 추나 기법 복사 차팅 금지 등 심평원·임상 안전 원칙을 최우선으로 지킵니다.",
    defaultResearchTopics: [
      "한의원 진료실에서 환자가 설명이 부족하다고 느끼는 대표 상황 및 개선 화법",
      "근골격·통증·추나 치료 환자의 치료 완주율을 높이는 단계별 예후 설명법",
      "2026 한의원 추나요법·약침 진료 기록 및 심평원 심사 안전 주의사항",
    ],
    missionTarget: "진료",
  },
  {
    id: "barun_prescription",
    name: "바른처방법팀",
    shortName: "바른처방법",
    leaderTitle: "한열허실·처방 안전 팀장",
    menuLabel: "바른처방법",
    menuPath: "/prescription/diagnosis",
    group: "course",
    groupLabel: "전문 과정 팀",
    permissionKey: "canUsePrescription",
    requiredApprovalLabel: "바른처방법 승인",
    accentColor: "#4ADE80",
    authorityFramework: "근거 기반 한의학 · 복약 순응도·안전 관리",
    missionSummary:
      "한열허실 변증 설문 흐름·복약 순응도 저하 요인·이상반응 안전 안내 체계를 점검해 처방 신뢰도와 재처방률을 높입니다.",
    internalKnowledgeGuide:
      "바른처방법(/prescription/diagnosis)의 한열허실 진단 체계와 안전한 복약 안내 기준을 점검합니다. 위장 장애·설사 등 이상반응 발생 시 즉시 복용 중단 및 원장 재진·안전 조치를 최우선으로 안내합니다.",
    defaultResearchTopics: [
      "한약 복용 환자의 중도 포기(복약 순응도 저하) 주요 원인 및 복약 케어 개선안",
      "한약 이상반응·소화불량 발생 시 안전한 임상 대응 및 환자 신뢰 회복 사례",
      "한의원 변증 설문·문진표 작성 시 환자가 느끼는 피로감 줄이는 UX 개선 방법",
    ],
    missionTarget: "진료",
  },
  {
    id: "barun_lifting",
    name: "바른리프팅팀",
    shortName: "바른리프팅",
    leaderTitle: "리프팅 윤곽·상담 심리 팀장",
    menuLabel: "바른 리프팅",
    menuPath: "/lifting",
    group: "course",
    groupLabel: "전문 과정 팀",
    permissionKey: "canUseLifting",
    requiredApprovalLabel: "바른 리프팅 승인",
    accentColor: "#F472B6",
    authorityFramework: "로버트 치알디니(신뢰 상담) · 소비자 심리·의료법 준수",
    missionSummary:
      "윤곽진단 전후 비교 활용·시술 불안 해소·자연스러운 상담 흐름을 설계해 리프팅 상담 만족도와 재방문을 높입니다.",
    internalKnowledgeGuide:
      "바른 리프팅(/lifting, /lifting/system, /lifting/contour-diagnosis)의 초진상담·윤곽진단 비교·소비자 심리 상담 흐름을 점검합니다. 과장된 효과 보장이나 시술 전후 불법 광고는 엄격히 금지합니다.",
    defaultResearchTopics: [
      "한방 리프팅·매선·윤곽 시술 상담 시 환자가 가장 망설이고 불안해하는 5가지 요인",
      "시술 전후 윤곽 비교 진단 도구 활용 시 환자 납득도와 신뢰를 높이는 설명 구조",
      "미용·리프팅 시술 의료광고 제재 사례 및 의료법 제56조 안전 상담 기준",
    ],
    missionTarget: "진료",
  },
];

export const AGENT_TEAM_MAP: Record<AgentTeamId, AgentTeamDefinition> =
  AGENT_TEAM_CATALOG.reduce((acc, item) => {
    acc[item.id] = item;
    return acc;
  }, {} as Record<AgentTeamId, AgentTeamDefinition>);

export function getAgentTeamDef(teamId: string): AgentTeamDefinition | null {
  return (AGENT_TEAM_MAP as Record<string, AgentTeamDefinition>)[teamId] || null;
}

/**
 * 아지트 발전 전담 AI 팀은 마스터 관리자 전용 기능입니다.
 * 일반 원장님·직원·미승인·차단 계정에는 메뉴와 API를 모두 숨기고 차단합니다.
 */
export function canDirectorHireTeam(
  teamId: AgentTeamId,
  perms: ClinicMenuPermissions
): boolean {
  if (!perms.isMaster || perms.isStaff || perms.isBlocked) return false;
  return Boolean(AGENT_TEAM_MAP[teamId]);
}

export function createEmptyTeamRecord(teamId: AgentTeamId): AgentTeamRecord {
  return {
    teamId,
    hired: false,
    customRules: "",
    evolutionCount: 0,
    knowledgeEntries: [],
    proposals: [],
  };
}

/**
 * 저장된 팀 상태를 최신 12개 팀 카탈로그와 마스터 권한에 맞춰 안전하게 정규화
 * - 마스터 계정: 최초 진입 시 12개 발전 팀이 자동으로 모두 채용(hired=true) 상태로 시작
 * - 일반 원장님·직원 계정: 모든 팀 hired=false 로 강제 잠금 및 비활성화
 */
export function ensureAgentTeamsState(
  raw?: Record<string, Partial<AgentTeamRecord>> | null,
  perms?: ClinicMenuPermissions
): Record<AgentTeamId, AgentTeamRecord> {
  const result = {} as Record<AgentTeamId, AgentTeamRecord>;
  const nowIso = new Date().toISOString();
  const todayKst = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
  for (const def of AGENT_TEAM_CATALOG) {
    const existing = raw?.[def.id];
    const allowed = perms ? canDirectorHireTeam(def.id, perms) : false;
    const defaultHired = existing === undefined ? true : Boolean(existing.hired);
    const seedPatentIp =
      allowed && existing === undefined && def.id === "patent_ip";
    result[def.id] = {
      teamId: def.id,
      hired: allowed ? defaultHired : false,
      hiredAt:
        typeof existing?.hiredAt === "string"
          ? existing.hiredAt
          : allowed && defaultHired
          ? nowIso
          : undefined,
      customRules: String(existing?.customRules || "").slice(0, 800),
      evolutionCount: Number.isFinite(Number(existing?.evolutionCount))
        ? Math.max(0, Math.floor(Number(existing?.evolutionCount)))
        : seedPatentIp
        ? 1
        : 0,
      lastLearnedAt:
        typeof existing?.lastLearnedAt === "string"
          ? existing.lastLearnedAt
          : seedPatentIp
          ? nowIso
          : undefined,
      lastBriefing:
        existing?.lastBriefing ??
        (seedPatentIp
          ? {
              generatedAt: nowIso,
              statusLevel: "주의",
              headline:
                "‘아지트’는 카카오(Agit)·피플스테크(AZIT) 2곳이 이미 사용 중 — 3가지 회피·지키기 해법 정리 완료",
              summary:
                "일반 소프트웨어로 ‘아지트’ 단독 출원 시 거절 위험이 높습니다. (1) ‘한의원·의료 경영 전용’으로 지정상품을 좁히고 새싹 캐릭터 로고와 결합하거나, (2) 상표 공존동의제(2024.5 시행)를 검토하거나, (3) 공식 상표는 원지트/한지트로 확보하고 화면 속 AI 애칭만 아지트로 쓰는 이중 전략이 가장 안전합니다.",
              recommendedAction:
                "키프리스에서 카카오·피플스테크의 9·42·35류 실제 지정상품에 ‘의료·병원 경영’이 포함됐는지 먼저 확인하고, 기존 법인에 소프트웨어 개발·통신판매업 업종을 추가하세요.",
              modelUsed: "deep",
            }
          : undefined),
      knowledgeEntries: Array.isArray(existing?.knowledgeEntries)
        ? existing!.knowledgeEntries.slice(0, 15)
        : seedPatentIp
        ? [
            {
              id: "kn_patent_ip_azit_init",
              learnedAt: nowIso,
              dateKst: todayKst,
              querySummary: "아지트(Agit/AZIT) 선행 상표 충돌 및 합법 사용 3대 전략",
              title: "카카오(Agit)·피플스테크(AZIT) 선사용 확인 및 의료용 한정·공존동의제 분석",
              keyFinding:
                "국내에서 카카오의 협업툴 ‘아지트(Agit)’뿐 아니라 피플스테크의 포인트·주거 앱 ‘아지트(AZIT)’까지 이미 운영 중이라, 철자만 AZIT로 바꾸는 방식은 발음이 동일해 등록이 어렵습니다.",
              clinicApplication:
                "① 의료·한의원 경영 전용으로 지정상품을 좁혀 새싹 로고와 결합 출원 ② 2024년 5월 시행된 상표 공존동의제 활용(완전 동일 표장+완전 동일 품목 제외) ③ 공식 상표(원지트·한지트 등)와 서비스 내 애칭(아지트) 분리 전략 중 선택해 진행합니다.",
              citations: [],
              groundedByWeb: true,
            },
          ]
        : [],
      proposals: Array.isArray(existing?.proposals)
        ? existing!.proposals.slice(0, 18)
        : seedPatentIp
        ? [
            {
              id: "prop_patent_ip_azit_1",
              teamId: "patent_ip",
              createdAt: nowIso,
              category: "system_issue",
              title: "‘아지트’ 이름을 지키기 위한 1순위 안전 구조 (로고 결합 + 의료경영 한정 출원)",
              problemDetected:
                "일반 ‘컴퓨터 소프트웨어(9류)·웹 서비스(42류)’로 ‘아지트’를 단독 출원하면 카카오(Agit)·피플스테크(AZIT)와 유사군 충돌로 거절될 가능성이 매우 높습니다.",
              userFriction:
                "이미 익숙한 ‘아지트’ 이름을 버리자니 브랜드 애착이 크고, 그냥 쓰자니 상용화 후 이름 변경·분쟁 위험이 걱정됩니다.",
              proposedDesign:
                "① 키프리스에서 두 회사의 세부 지정상품에 ‘의료·한의원 경영 분석’이 비어 있는지 확인 → ② ‘의료기관·한의원 경영 관리 전용’으로 용도를 좁히고 새싹 캐릭터 그림+앞 단어를 합친 로고로 9류·42류·35류 검토 → ③ 거절 위험이 크면 공식 상표는 원지트/한지트로 등록하고 앱 안 캐릭터 애칭만 ‘아지트’로 유지합니다.",
              expectedImpact:
                "상용화 후 강제 이름 변경·내용증명 리스크를 사전에 0에 가깝게 차단하면서 정든 ‘아지트’ 정체성을 합법적으로 이어갈 수 있습니다.",
              status: "proposed",
            },
            {
              id: "prop_patent_ip_azit_2",
              teamId: "patent_ip",
              createdAt: nowIso,
              category: "management_idea",
              title: "기존 법인 업종 추가(소프트웨어·통신판매업) + 특허 1호 대상 구조 확정",
              problemDetected:
                "새 법인을 또 만들면 관리비만 2배 들지만, 기존 법인 등기에 소프트웨어·통신판매업이 없으면 월 구독 결제를 받을 수 없습니다.",
              userFriction:
                "상표·법인·특허 중 무엇부터 돈을 써야 낭비가 없는지 우선순위가 헷갈립니다.",
              proposedDesign:
                "1단계(즉시): 기존 법인 등기에 ‘소프트웨어 개발·공급업, 통신판매업’ 추가 → 2단계(1개월 내): 상표 출원 → 3단계(첫 유료 원장님 확보 후): ‘원장님 성향과 실제 한의원 차트를 대조해 매달 진화하는 경영 분석 구조’로 1호 특허 출원.",
              expectedImpact:
                "불필요한 법인 설립비·초기 특허 비용 수백만 원을 아끼고, 상용화 즉시 합법적으로 구독 결제를 받을 수 있습니다.",
              status: "proposed",
            },
          ]
        : [],
    };
  }
  return result;
}
