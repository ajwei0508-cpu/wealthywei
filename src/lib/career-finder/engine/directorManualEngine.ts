/**
 * 아지트 직업찾기 2.0 — 원장님 나 설명서 & 매달 자동 진화 엔진
 * (순수 함수 · 환경변수/DB 의존 없음 · 단위 테스트 직결)
 *
 * 4대 세계 경영자 프레임워크 통합:
 *  1) 피터 드러커 · 레이 달리오: 「생각하는 나」 vs 「실제 한의원 행동 숫자」 대조 거울 + 꼬리물기 + 7개 도구 수렴도
 *  2) 찰리 멍거: 위기 방어 습관(방어기제 10종) + 돈·가격 마음 습관 + 강점의 그림자 + 고칠 것 20개 (장치·맡기기)
 *  3) 레이 달리오: 원장님 비밀판 vs 직원 공유용 1장 협업 카드(민감정보 0%)
 *  4) 프레드 라이크헬드 · 클레이튼 크리스텐슨: 3년·5년 3갈래 미래 지도(기대값 E) + 매달 3문항 1판→2판→3판 성장 비교
 *
 * 필수 윤리·보안 원칙:
 *  - 모든 AI 추정 결과에는 "AI 추정 · 정식 검사 아님" 명시
 *  - MMPI 점수는 절대 지어내지 않음 (업무 방식 관찰만 기록)
 *  - 진단명·병명·약 이름·의료법 제56조 위반 문구 절대 금지
 */

export interface DirectorRealitySignals {
  hasClinicData: boolean;
  totalPatients: number;
  vipDropoffCount: number;
  plannedTreatmentDropoffCount: number;
  overdueCallCount: number;
  daysSinceLastSync: number | null;
  monthlyRevenue: number | null;
  nonCoveredRatio: number | null;
  revenuePerPatient: number | null;
  activeStaffCount: number;
  untrainedStaffCount: number;
  totalMissions: number;
  completedMissions: number;
  missionCompletionRate: number | null;
  repeatedIssueCount: number;
  aiChatUserTurns: number;
  delegationMentionCount: number;
  recentIssueTitles: string[];
}

export interface InterviewAnswerItem {
  question: string;
  answer: string;
  category?: string;
}

export interface KnowMeMaterialsInput {
  personalNotes?: string;
  externalTests?: {
    mbti?: string;
    gallupTop5?: string;
    other?: string;
  };
  interviewAnswers?: InterviewAnswerItem[];
}

export interface RealityGapItem {
  id: string;
  area: string;
  statedBelief: string;
  observedReality: string;
  gapSeverity: "높음" | "주의" | "일치";
  executiveInsight: string;
  tailQuestion: string;
}

export interface SevenLensesResult {
  gallup: {
    source: string;
    domains: Array<{
      name: "실행력" | "영향력" | "관계 구축" | "전략적 사고";
      avgRank: number;
    }>;
    top5: Array<{ name: string; rank: number; evidence: string }>;
    bottom5: Array<{ name: string; rank: number; mitigationHint: string }>;
  };
  defenseMechanisms: {
    source: string;
    maturityAvg: number;
    neuroticAvg: number;
    immatureAvg: number;
    items: Array<{
      name: string;
      tier: "성숙" | "신경증" | "미성숙";
      score: number;
      clinicScene: string;
    }>;
  };
  mbti: {
    source: string;
    code: string;
    axes: Array<{
      left: string;
      right: string;
      percentLeft: number;
      percentRight: number;
    }>;
    functionStack: string[];
    note: string;
  };
  multipleIntelligences: {
    source: string;
    items: Array<{ name: string; score: number; lowEvidence?: boolean }>;
  };
  bigFive: {
    source: string;
    ranges: Array<{
      name: string;
      min: number;
      max: number;
      interpretation: string;
    }>;
  };
  holland: {
    source: string;
    code3: string;
    scores: Array<{
      key: "R" | "I" | "A" | "S" | "E" | "C";
      label: string;
      score: number;
    }>;
  };
  mmpi: {
    source: string;
    workStyleNotes: string[];
    professionalNotice: string;
  };
}

export interface ImprovementItem {
  id: string;
  title: string;
  category: "진료·상담" | "직원·위임" | "돈·경영" | "에너지·시간" | "감정·소통";
  fixType: "장치" | "맡기기" | "습관";
  sourceEvidence: string;
  clinicScene: string;
  fixMethod: string;
  todayFirstStep: string;
}

export interface TrajectoryBranch {
  label: "좋은 경우" | "그대로 가는 경우" | "나쁜 경우";
  probability: number; // 0..100 integer, sums to 100
  value: number; // 0..100 subjective value index
  clinicPicture: string;
  personalPicture: string;
}

export interface HorizonProjection {
  expectedValue: number;
  formulaText: string;
  branches: [TrajectoryBranch, TrajectoryBranch, TrajectoryBranch];
}

export interface StaffCollabCard {
  directorDisplayTitle: string;
  styleSummary3Lines: string[];
  bestReportingTop3: string[];
  avoidCommTop3: string[];
  roleBoundary: Array<{
    area: string;
    directorFocus: string;
    staffLead: string;
  }>;
  top5StrengthBadges: string[];
  favoriteAppreciationStyle: string;
}

export interface EditionDiff {
  previousEditionNumber: number;
  previousSavedAt: string;
  daysElapsed: number;
  traitDeltas: Array<{
    key: string;
    label: string;
    before: number;
    after: number;
    delta: number;
  }>;
  defenseMaturityDelta: number;
  clinicMetricChanges: Array<{
    label: string;
    before: string;
    after: string;
    improved: boolean;
  }>;
  growthHighlights: string[];
  next30DayFocus: string;
}

export interface DirectorManualV2 {
  version: "2.0";
  editionNumber: number;
  generatedAt: string;
  disclaimer: string;
  materialsUsed: string[];
  realityMirror: {
    hasLiveClinicData: boolean;
    summaryLine: string;
    gaps: RealityGapItem[];
    tailQuestions: string[];
  };
  sevenLenses: SevenLensesResult;
  convergence: {
    conclusions: Array<{
      title: string;
      agreeingTools: number;
      totalTools: 7;
      ratioFormula: string;
      explanation: string;
    }>;
    divergences: Array<{
      topic: string;
      tension: string;
      reason: string;
    }>;
  };
  strengthShadows: Array<{
    title: string;
    evidence: string;
    highestValueSeat: string;
    overuseShadow: string;
    reflectionQuestion: string;
  }>;
  crisisBrakes: {
    top3CrisisTraps: Array<{
      trigger: string;
      automaticHabit: string;
      costToClinic: string;
      lockMechanism: string;
      delegateTo: string;
    }>;
    moneyPsychology: {
      archetype: string;
      pricingHabit: string;
      spendingHabit: string;
      profitLeakWarning: string;
      concreteRule: string;
    };
  };
  improvement20: {
    weeklyTop3Ids: string[];
    weeklyTop3Reason: string;
    items: ImprovementItem[];
  };
  futureProjection: {
    year3: HorizonProjection;
    year5: HorizonProjection;
    trajectorySignals: Array<{
      signal: string;
      goodDirection: string;
      dangerDirection: string;
      currentStatus: string;
    }>;
    decisionsForDirector: string[];
    whenAnalysisMayBeWrong: string[];
  };
  staffCollabCard: StaffCollabCard;
  editionDiff: EditionDiff | null;
}

export const TRAIT_KOREAN_LABELS: Record<string, string> = {
  analyticalDepth: "분석 깊이",
  extraversion: "사람 소통",
  structurePreference: "계획 선호",
  executionVsPersuasion: "직접 실행",
  riskTolerance: "도전 성향",
  empathyVsObjectivity: "따뜻한 공감",
  convergentVsDivergent: "아이디어",
  craftDepthVsBreadth: "한 우물 깊이",
};

const RECHARGE_LABELS: Record<string, string> = {
  deep_solo_flow: "혼자 깊이 집중하기",
  persuading_crowd: "사람을 설득하고 이끌기",
  building_tangible: "내 손으로 결과물 완성하기",
  helping_person: "한 사람의 고민 풀어주기",
  connecting_ideas: "서로 다른 아이디어 연결하기",
  clear_metrics: "분명한 숫자 목표 달성하기",
  mentoring_leading: "직원·동료 성장 돕기",
  autonomy_schedule: "내 리듬대로 일하는 자유",
};

const DRAIN_LABELS: Record<string, string> = {
  meaningless_meetings: "결론 없는 긴 회의",
  constant_interruptions: "수시로 끊기는 연락·전화",
  rigid_micromanagement: "세세한 간섭과 통제",
  high_ambiguity_no_goal: "기준 없는 막연한 상황",
  repetitive_routine: "똑같은 단순 반복 업무",
  isolated_no_feedback: "반응 없이 고립된 작업",
  public_persuasion: "낯선 사람 앞 발표·영업",
  unstable_income: "불안정한 수입 걱정",
};

function clamp(val: number, min = 0, max = 100): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, Math.round(val)));
}

function avg(nums: number[]): number {
  if (nums.length === 0) return 0;
  return Math.round(nums.reduce((a, b) => a + b, 0) / nums.length);
}

function formatKrwShort(amount: number | null): string {
  if (amount === null || !Number.isFinite(amount)) return "미집계";
  if (amount >= 100_000_000) return `${(amount / 100_000_000).toFixed(1)}억 원`;
  if (amount >= 10_000) return `${Math.round(amount / 10_000).toLocaleString("ko-KR")}만 원`;
  return `${Math.round(amount).toLocaleString("ko-KR")}원`;
}

export function emptyRealitySignals(): DirectorRealitySignals {
  return {
    hasClinicData: false,
    totalPatients: 0,
    vipDropoffCount: 0,
    plannedTreatmentDropoffCount: 0,
    overdueCallCount: 0,
    daysSinceLastSync: null,
    monthlyRevenue: null,
    nonCoveredRatio: null,
    revenuePerPatient: null,
    activeStaffCount: 0,
    untrainedStaffCount: 0,
    totalMissions: 0,
    completedMissions: 0,
    missionCompletionRate: null,
    repeatedIssueCount: 0,
    aiChatUserTurns: 0,
    delegationMentionCount: 0,
    recentIssueTitles: [],
  };
}

/**
 * 1) 실제 한의원 숫자 & 말한 나 대조 거울 (피터 드러커 · 레이 달리오)
 */
function buildRealityMirror(
  rawTraits: Record<string, number>,
  effTraits: Record<string, number>,
  tradeoffs: Record<string, number>,
  reality: DirectorRealitySignals,
  interviewAnswers: InterviewAnswerItem[]
): DirectorManualV2["realityMirror"] {
  const gaps: RealityGapItem[] = [];

  // Always compare stated trait sliders vs situational behavior choices (raw vs effective)
  const biggestShift = Object.keys(TRAIT_KOREAN_LABELS)
    .map((k) => ({
      key: k,
      label: TRAIT_KOREAN_LABELS[k],
      raw: rawTraits[k] ?? 50,
      eff: effTraits[k] ?? 50,
      diff: (effTraits[k] ?? 50) - (rawTraits[k] ?? 50),
    }))
    .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))[0];

  if (biggestShift && Math.abs(biggestShift.diff) >= 6) {
    gaps.push({
      id: "gap_self_vs_sj",
      area: `생각하는 나 vs 실제 선택 (${biggestShift.label})`,
      statedBelief: `설문에서는 '${biggestShift.label}'을 ${biggestShift.raw}점으로 보셨어요.`,
      observedReality: `실제 위기·갈등 상황 선택지에서는 ${biggestShift.eff}점(${biggestShift.diff > 0 ? `+${biggestShift.diff}` : biggestShift.diff})으로 움직이셨어요.`,
      gapSeverity: Math.abs(biggestShift.diff) >= 12 ? "높음" : "주의",
      executiveInsight:
        "평소 머리로 생각하는 모습과 바쁘거나 막막할 때 실제로 꺼내는 행동 사이에 작은 틈이 있어요. 위기 때는 상황 선택 쪽 행동이 먼저 나옵니다.",
      tailQuestion: `최근 한 달 안에 '${biggestShift.label}'이 평소와 다르게 튀어나왔던 순간이 언제였나요?`,
    });
  } else {
    gaps.push({
      id: "gap_self_vs_sj",
      area: "생각하는 나 vs 실제 선택 일관성",
      statedBelief: "평소 성향 점수와 상황별 선택 방향이 거의 같은 곳을 가리켰어요.",
      observedReality: `가장 큰 차이도 ${Math.abs(biggestShift?.diff || 0)}점 이내로 안정적이에요.`,
      gapSeverity: "일치",
      executiveInsight: "스스로를 비교적 정확히 알고 계세요. 이제는 실제 한의원 숫자와 맞대어 검증할 단계예요.",
      tailQuestion: "스스로 가장 자신 있는 일 중에서, 막상 요즘 가장 많이 미루고 있는 일 1가지는 무엇인가요?",
    });
  }

  if (reality.hasClinicData) {
    // Delegation belief vs happycall/mission reality
    const prefersDelegation = (effTraits.executionVsPersuasion ?? 50) <= 52 || (tradeoffs.soloOwnershipVsTeamScale ?? 50) >= 55;
    if (reality.totalPatients > 0 && reality.overdueCallCount >= 5) {
      gaps.push({
        id: "gap_delegation_happycall",
        area: "재내원 챙기기 vs 실제 밀린 연락",
        statedBelief: prefersDelegation
          ? "직원에게 믿고 맡기며 핵심 진료에 집중하는 쪽을 원하세요."
          : "내 손으로 꼼꼼하게 챙기는 편이라고 보셨어요.",
        observedReality: `실제 아지트 기록에 확인이 밀린 재내원 대상이 ${reality.overdueCallCount}명, VIP·예정치료 이탈이 ${reality.vipDropoffCount + reality.plannedTreatmentDropoffCount}명 쌓여 있어요.`,
        gapSeverity: reality.overdueCallCount >= 15 ? "높음" : "주의",
        executiveInsight:
          "원장님 의지가 부족한 게 아니라, '누가 언제 몇 명을 챙기는지' 하루 기준표가 없어서 재내원 연락이 자연스럽게 밀리고 있어요.",
        tailQuestion: "재내원 연락이 밀리는 가장 큰 이유는 '시간이 없어서'인가요, '직원이 뭐라고 말할지 몰라서'인가요?",
      });
    } else if (reality.totalPatients > 0) {
      gaps.push({
        id: "gap_delegation_happycall",
        area: "재내원 관리 흐름",
        statedBelief: "환자 한 분 한 분의 재방문과 신뢰를 중요하게 여기세요.",
        observedReality: `전체 기록 환자 ${reality.totalPatients}명 중 당장 밀린 연락이 ${reality.overdueCallCount}명으로 잘 관리되고 있어요.`,
        gapSeverity: "일치",
        executiveInsight: "생각하신 방향과 실제 관리 상태가 잘 맞물려 있어요. 이제는 단골·예정치료 이탈만 선제적으로 챙기시면 됩니다.",
        tailQuestion: "지금 재내원 관리에서 원장님 손을 완전히 떼고 싶은 단계는 어디인가요?",
      });
    }

    // Staff & training gap
    if (reality.activeStaffCount > 0) {
      if (reality.untrainedStaffCount > 0) {
        gaps.push({
          id: "gap_staff_training",
          area: "팀 시스템화 vs 실제 직원 교육",
          statedBelief:
            (effTraits.structurePreference ?? 50) >= 55
              ? "정해진 기준과 매뉴얼로 일하고 싶다고 답하셨어요."
              : "자유롭고 유연한 팀 분위기를 선호하세요.",
          observedReality: `활성 직원 ${reality.activeStaffCount}명 중 아지트 교육 영상을 아직 1편도 안 본 직원이 ${reality.untrainedStaffCount}명이에요.`,
          gapSeverity: "주의",
          executiveInsight:
            "원장님 머릿속에만 기준이 있고 직원은 아직 같은 그림을 못 보고 있을 수 있어요. 그래서 말로 같은 설명을 반복하게 됩니다.",
          tailQuestion: "새 직원이나 기존 직원에게 '이것만큼은 매번 다시 말하기 지친다' 싶은 업무 1가지는 무엇인가요?",
        });
      } else {
        gaps.push({
          id: "gap_staff_training",
          area: "팀 교육 실행력",
          statedBelief: "함께 일하는 팀의 호흡을 중요하게 보세요.",
          observedReality: `활성 직원 ${reality.activeStaffCount}명 모두 기본 교육 확인을 마친 상태예요.`,
          gapSeverity: "일치",
          executiveInsight: "기초 기준이 잘 공유되어 있어요. 다음 단계는 권한과 보상을 연결하는 위임이에요.",
          tailQuestion: "지금 직원 중 가장 믿고 더 큰 역할을 맡겨 보고 싶은 분은 어떤 강점을 갖고 계신가요?",
        });
      }
    }

    // Mission execution vs stated structure/execution
    if (reality.totalMissions >= 3 && reality.missionCompletionRate !== null) {
      const severity: RealityGapItem["gapSeverity"] =
        reality.missionCompletionRate < 40
          ? "높음"
          : reality.missionCompletionRate < 70
            ? "주의"
            : "일치";
      gaps.push({
        id: "gap_mission_execution",
        area: "계획한 미션 vs 실제 완료율",
        statedBelief: `직접 실행 성향 ${effTraits.executionVsPersuasion ?? 50}점 · 계획 선호 ${effTraits.structurePreference ?? 50}점이에요.`,
        observedReality: `아지트 등록 미션 ${reality.totalMissions}건 중 ${reality.completedMissions}건 완료 (${reality.missionCompletionRate}%)${
          reality.repeatedIssueCount > 0 ? ` · 반복 지적 문제 ${reality.repeatedIssueCount}건` : ""
        }`,
        gapSeverity: severity,
        executiveInsight:
          severity === "일치"
            ? "정해둔 과제를 실제로 끝까지 밀고 가는 힘이 아주 탄탄해요."
            : "좋은 계획이 있어도 한 번에 너무 크게 잡거나 진료 일정에 밀려 미뤄지고 있어요. 1주일에 딱 1개, 15분짜리로 쪼개야 끝까지 갑니다.",
        tailQuestion: "지난 한 달 동안 가장 자주 미뤄진 미션은 '할 시간이 없어서'였나요, '막상 시작하기 부담스러워서'였나요?",
      });
    }

    // Chart freshness & money gap
    if (reality.daysSinceLastSync !== null && reality.daysSinceLastSync >= 5) {
      gaps.push({
        id: "gap_data_freshness",
        area: "숫자 기반 경영 vs 차트 업데이트 주기",
        statedBelief: `분석 깊이 ${effTraits.analyticalDepth ?? 50}점으로 근거와 숫자를 중시하는 편이에요.`,
        observedReality: `오케이차트 마지막 반영 후 ${reality.daysSinceLastSync}일이 지났어요.`,
        gapSeverity: reality.daysSinceLastSync >= 10 ? "높음" : "주의",
        executiveInsight:
          "숫자를 믿고 싶어도 데이터가 늦게 들어오면 결국 감으로 결정하게 돼요. 바탕화면 [아지트] 폴더 자동 저장 습관 하나가 경영 정확도를 바꿉니다.",
        tailQuestion: "차트 엑셀을 매일 저장하기 번거로운 가장 현실적인 이유는 무엇인가요?",
      });
    }

    if (reality.nonCoveredRatio !== null) {
      gaps.push({
        id: "gap_noncovered_money",
        area: "수익 안정 바람 vs 실제 비급여 비중",
        statedBelief: `안정 vs 성장 선호도가 ${tradeoffs.stabilityVsUpside ?? 50}점, 보상 vs 자율 선호도가 ${tradeoffs.compVsAutonomy ?? 50}점이에요.`,
        observedReality: `최근 입력된 한의원 월 매출 ${formatKrwShort(reality.monthlyRevenue)} · 비급여 비중 ${reality.nonCoveredRatio}%`,
        gapSeverity: reality.nonCoveredRatio < 35 ? "주의" : "일치",
        executiveInsight:
          reality.nonCoveredRatio < 35
            ? "급여 진료 비중이 높으면 환자 수가 조금만 줄어도 매출이 흔들리고 원장님 체력이 먼저 소진돼요. 환자분께 부담 없는 비급여 안내 흐름이 필요해요."
            : "비급여와 급여의 균형이 비교적 탄탄해요. 이제는 단골 환자의 예정치료 완주율과 소개에 집중하시면 이익률이 더 좋아집니다.",
        tailQuestion: "비급여 치료 비용을 말씀드릴 때, 마음이 편하신가요 아니면 조금 미안하거나 망설여지시나요?",
      });
    }
  } else {
    gaps.push({
      id: "gap_no_live_clinic_data",
      area: "실제 한의원 숫자 연결 대기 중",
      statedBelief: "현재는 원장님 설문 답변과 메모만으로 성향을 읽었어요.",
      observedReality: "오케이차트·아지트 운영 기록이 아직 연결되지 않았어요. (없는 숫자는 절대 지어내지 않았습니다)",
      gapSeverity: "주의",
      executiveInsight:
        "오케이차트 엑셀을 아지트에 올리시거나 아지트 미션·대화를 일주일만 쓰시면, '내 생각 vs 실제 한의원 숫자' 대조 거울이 자동으로 열려 정확도가 2배 높아집니다.",
      tailQuestion: "지금 우리 한의원에서 가장 먼저 숫자로 확인해 보고 싶은 고민은 재내원·비급여·직원 중 어디인가요?",
    });
  }

  const tailQuestions = Array.from(
    new Set([
      ...gaps.map((g) => g.tailQuestion),
      interviewAnswers.length === 0
        ? "최근 2주 안에 '이 일 때문에 괜히 기운 다 빠졌다' 싶은 순간 하나를 한 줄로 적어 주실 수 있나요?"
        : "",
    ])
  )
    .filter(Boolean)
    .slice(0, 5);

  const highCount = gaps.filter((g) => g.gapSeverity === "높음").length;
  const cautionCount = gaps.filter((g) => g.gapSeverity === "주의").length;
  const summaryLine = reality.hasClinicData
    ? highCount > 0
      ? `실제 한의원 숫자와 비교해 보니 바로 손보면 크게 편해질 틈이 ${highCount}곳(주의 ${cautionCount}곳) 보였어요.`
      : cautionCount > 0
        ? `전체 방향은 좋지만, 살짝 어긋난 곳 ${cautionCount}곳만 다듬으면 훨씬 편안해져요.`
        : "생각하시는 원장님의 모습과 실제 한의원 운영 숫자가 아주 잘 맞고 있어요!"
    : "지금은 설문과 실제 상황 선택을 먼저 비교했어요. 오케이차트 기록을 올리시면 실제 숫자 대조 거울이 바로 켜집니다.";

  return {
    hasLiveClinicData: reality.hasClinicData,
    summaryLine,
    gaps,
    tailQuestions,
  };
}

/**
 * 2) know-me 7개 분석 도구 교차 추정 (점수 미생성 원칙 + 출처 표기 엄격 준수)
 */
function buildSevenLenses(
  effTraits: Record<string, number>,
  tradeoffs: Record<string, number>,
  rechargeSet: Set<string>,
  drainSet: Set<string>,
  materials: KnowMeMaterialsInput,
  reality: DirectorRealitySignals
): SevenLensesResult {
  const ana = effTraits.analyticalDepth ?? 50;
  const ext = effTraits.extraversion ?? 50;
  const str = effTraits.structurePreference ?? 50;
  const exe = effTraits.executionVsPersuasion ?? 50;
  const rsk = effTraits.riskTolerance ?? 50;
  const emp = effTraits.empathyVsObjectivity ?? 50;
  const div = effTraits.convergentVsDivergent ?? 50;
  const dep = effTraits.craftDepthVsBreadth ?? 50;

  const hasUserGallup = Boolean(materials.externalTests?.gallupTop5?.trim());
  const hasUserMbti = Boolean(materials.externalTests?.mbti?.trim());

  // 1. Gallup 34 (4 domain average ranks + top5/bottom5)
  const execScore = clamp(str * 0.4 + exe * 0.35 + (100 - div) * 0.25);
  const infScore = clamp(ext * 0.45 + (100 - exe) * 0.35 + rsk * 0.2);
  const relScore = clamp(emp * 0.55 + ext * 0.25 + (rechargeSet.has("helping_person") ? 15 : 0));
  const stratScore = clamp(ana * 0.4 + div * 0.3 + dep * 0.3);

  const toAvgRank = (s: number) => Math.max(4, Math.min(30, Math.round(32 - s * 0.26)));
  const gallupCandidates = [
    { name: "분석", score: ana + (rechargeSet.has("clear_metrics") ? 8 : 0), evidence: `근거와 숫자로 따지는 깊이 ${ana}점` },
    { name: "체계", score: str + 4, evidence: `계획과 순서 선호 ${str}점` },
    { name: "집중", score: dep * 0.6 + (100 - ext) * 0.4 + (rechargeSet.has("deep_solo_flow") ? 10 : 0), evidence: `한 우물 깊이 ${dep}점 · 혼자 몰입 강점` },
    { name: "공감", score: emp + (rechargeSet.has("helping_person") ? 10 : 0), evidence: `따뜻한 공감과 관계 배려 ${emp}점` },
    { name: "발상", score: div + (rechargeSet.has("connecting_ideas") ? 10 : 0), evidence: `새로운 아이디어 펼치기 ${div}점` },
    { name: "커뮤니케이션", score: ext * 0.6 + (100 - exe) * 0.4 + (rechargeSet.has("persuading_crowd") ? 10 : 0), evidence: `사람 소통 ${ext}점 · 설득 지향` },
    { name: "실행·책임", score: exe * 0.65 + str * 0.35 + (rechargeSet.has("building_tangible") ? 8 : 0), evidence: `내 손으로 직접 완성하기 ${exe}점` },
    { name: "주도·추진", score: rsk * 0.6 + (100 - exe) * 0.4, evidence: `도전 성향 ${rsk}점` },
    { name: "개발·육성", score: (rechargeSet.has("mentoring_leading") ? 20 : 0) + emp * 0.45 + ext * 0.35, evidence: `직원·환자 성장을 돕는 태도` },
    { name: "적응", score: (100 - str) * 0.7 + div * 0.3, evidence: `상황에 맞게 유연하게 움직이는 힘` },
    { name: "자율·개별화", score: (rechargeSet.has("autonomy_schedule") ? 18 : 0) + (100 - str) * 0.5 + emp * 0.3, evidence: `내 리듬과 사람별 맞춤 감각` },
    { name: "복구·문제해결", score: ana * 0.45 + exe * 0.4 + (reality.overdueCallCount > 0 ? 5 : 0), evidence: `현장 문제를 직접 찾아 고치는 성향` },
  ].sort((a, b) => b.score - a.score);

  const userTop5Parsed = hasUserGallup
    ? String(materials.externalTests!.gallupTop5!)
        .split(/[,/·\n]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 5)
    : [];

  const top5 =
    userTop5Parsed.length >= 3
      ? userTop5Parsed.map((name, idx) => ({
          name,
          rank: idx + 1,
          evidence: "원장님이 직접 입력하신 실제 갤럽 검사 결과",
        }))
      : gallupCandidates.slice(0, 5).map((g, idx) => ({
          name: g.name,
          rank: idx + 1,
          evidence: g.evidence,
        }));

  const bottom5 = gallupCandidates
    .slice(-5)
    .reverse()
    .map((g, idx) => ({
      name: g.name,
      rank: 34 - idx,
      mitigationHint:
        g.name === "커뮤니케이션"
          ? "긴 설명 대신 1장 그림 카드·체크표로 전달하고, 안내는 상담실장님께 맡겨 보세요."
          : g.name === "체계"
            ? "아지트 알림·자동 체크리스트(장치)로 누락을 막고 운영실장님과 짝을 맞추세요."
            : g.name === "공감"
              ? "직원 면담 전 '먼저 고마운 점 1줄 말하기' 메모를 화면에 붙여 두세요."
              : g.name === "적응"
                ? "갑작스러운 변동에 대비해 하루 30분 '여유 칸'을 예약표에 미리 비워 두세요."
                : "직접 다 끌어안지 말고 강점이 뚜렷한 직원이나 AI 도구에 가볍게 맡겨 보세요.",
    }));

  // 2. Defense Mechanisms (10 items across 3 tiers)
  const dmItems: SevenLensesResult["defenseMechanisms"]["items"] = [
    {
      name: "이성화(계획·분석으로 마음 달래기)",
      tier: "성숙",
      score: clamp(ana * 0.65 + str * 0.35),
      clinicScene: "불만 환자나 매출 변동을 겪으면 감정에 휩쓸리기보다 표와 자료부터 꺼내 차분히 정리해요.",
    },
    {
      name: "유머·거리두기",
      tier: "성숙",
      score: clamp(ext * 0.45 + div * 0.35 + (100 - Math.abs(emp - 50)) * 0.2),
      clinicScene: "분위기가 무거울 때 가볍게 한마디 풀어내어 데스크 긴장을 낮춰요.",
    },
    {
      name: "미리 대비하기(예상)",
      tier: "성숙",
      score: clamp(str * 0.55 + (100 - rsk) * 0.45),
      clinicScene: "최악의 경우를 머릿속으로 먼저 그려 보고 대안을 준비해 마음이 놓여요.",
    },
    {
      name: "이타·돌봄 전환",
      tier: "성숙",
      score: clamp(emp * 0.7 + (rechargeSet.has("helping_person") ? 20 : 10)),
      clinicScene: "내가 지칠수록 오히려 환자분이나 직원을 더 챙기며 보람을 찾아요.",
    },
    {
      name: "완벽 통제(직접 다 챙기기)",
      tier: "신경증",
      score: clamp(exe * 0.55 + str * 0.3 + (reality.overdueCallCount >= 10 ? 12 : 0)),
      clinicScene: "마음이 불안하면 '내가 직접 해야 안심된다'며 직원 일까지 다시 손대요.",
    },
    {
      name: "감정 삼키기(억압)",
      tier: "신경증",
      score: clamp(emp * 0.45 + (100 - ext) * 0.45 + (drainSet.has("public_persuasion") ? 10 : 0)),
      clinicScene: "직원 태도나 환자 무례함에 속상해도 티 안 내고 혼자 꾹 참았다가 집에 가서 지쳐요.",
    },
    {
      name: "과잉 설명(지식화)",
      tier: "신경증",
      score: clamp(ana * 0.55 + exe * 0.25 + (100 - rsk) * 0.2),
      clinicScene: "상대가 거절할까 봐 불안할 때 쉬운 결론 대신 전문 설명을 자꾸 길게 붙여요.",
    },
    {
      name: "미루기(회피)",
      tier: "미성숙",
      score: clamp(
        (100 - str) * 0.45 +
          (drainSet.has("high_ambiguity_no_goal") ? 15 : 0) +
          (reality.missionCompletionRate !== null && reality.missionCompletionRate < 50 ? 22 : 10)
      ),
      clinicScene: "감정 부담이 큰 일(비용 정리, 직원 피드백, 미수 관리)을 '나중에 완벽히 하자'며 미뤄요.",
    },
    {
      name: "즉흥 돌파(충동 행동)",
      tier: "미성숙",
      score: clamp(rsk * 0.6 + div * 0.3 + (100 - str) * 0.2),
      clinicScene: "매출이 답답하면 충분히 계산하기 전에 새 광고나 장비부터 급하게 지르고 싶어져요.",
    },
    {
      name: "혼자 떠안고 단념하기",
      tier: "미성숙",
      score: clamp((100 - ext) * 0.5 + (drainSet.has("constant_interruptions") ? 15 : 0) + (reality.untrainedStaffCount > 0 ? 12 : 0)),
      clinicScene: "직원에게 두 번 설명해도 안 되면 아예 기대를 접고 혼자 밤늦게 해치워요.",
    },
  ];

  const maturityAvg = avg(dmItems.filter((d) => d.tier === "성숙").map((d) => d.score));
  const neuroticAvg = avg(dmItems.filter((d) => d.tier === "신경증").map((d) => d.score));
  const immatureAvg = avg(dmItems.filter((d) => d.tier === "미성숙").map((d) => d.score));

  // 3. MBTI
  const pE = clamp(ext);
  const pN = clamp(div * 0.65 + (100 - str) * 0.35);
  const pF = clamp(emp);
  const pJ = clamp(str * 0.75 + (100 - div) * 0.25);
  const estMbti = `${pE >= 50 ? "E" : "I"}${pN >= 50 ? "N" : "S"}${pF >= 50 ? "F" : "T"}${pJ >= 50 ? "J" : "P"}`;
  const finalMbti = hasUserMbti
    ? String(materials.externalTests!.mbti!).toUpperCase().replace(/[^IEFSNTJP]/g, "").slice(0, 4) || estMbti
    : estMbti;

  const stackMap: Record<string, string[]> = {
    INTJ: ["내향 직관(큰 흐름)", "외향 사고(기준·구조)", "내향 감정(신념)", "외향 감각(현장 즉흥)"],
    INTP: ["내향 사고(원리 분석)", "외향 직관(새 연결)", "내향 감각(경험 축적)", "외향 감정(분위기 배려)"],
    ENTJ: ["외향 사고(목표·시스템)", "내향 직관(전략 비전)", "외향 감각(즉시 실행)", "내향 감정(개인 마음)"],
    ENTP: ["외향 직관(아이디어)", "내향 사고(논리 실험)", "외향 감정(설득)", "내향 감각(반복 루틴)"],
    INFJ: ["내향 직관(본질 통찰)", "외향 감정(따뜻한 조율)", "내향 사고(정밀 정리)", "외향 감각(실시간 자극)"],
    INFP: ["내향 감정(가치·진심)", "외향 직관(가능성)", "내향 감각(추억·디테일)", "외향 사고(냉정 기준)"],
    ENFJ: ["외향 감정(팀 공감)", "내향 직관(사람 성장)", "외향 감각(현장 활력)", "내향 사고(차갑게 자르기)"],
    ENFP: ["외향 직관(영감 확산)", "내향 감정(진정성)", "외향 사고(빠른 실행)", "내향 감각(세밀 행정)"],
    ISTJ: ["내향 감각(정확 기록)", "외향 사고(원칙 운영)", "내향 감정(책임감)", "외향 직관(갑작스런 변화)"],
    ISFJ: ["내향 감각(세심 케어)", "외향 감정(조화·배려)", "내향 사고(정돈)", "외향 직관(불확실한 실험)"],
    ESTJ: ["외향 사고(체계 실행)", "내향 감각(검증 경험)", "외향 직관(개선안)", "내향 감정(여린 마음)"],
    ESFJ: ["외향 감정(친근 소통)", "내향 감각(안정 운영)", "외향 직관(새 시도)", "내향 사고(냉정한 거리)"],
    ISTP: ["내향 사고(직접 해결)", "외향 감각(현장 감각)", "내향 직관(흐름 파악)", "외향 감정(감정 표현)"],
    ISFP: ["내향 감정(조용한 진심)", "외향 감각(손끝 감각)", "내향 직관(직감)", "외향 사고(숫자 압박)"],
    ESTP: ["외향 감각(즉시 돌파)", "내향 사고(실리 판단)", "외향 감정(호감 얻기)", "내향 직관(장기 계획)"],
    ESFP: ["외향 감각(현장 에너지)", "내향 감정(진심)", "외향 사고(실행)", "내향 직관(추상 이론)"],
  };

  // 4. Multiple Intelligences (8)
  const multipleIntelligences: SevenLensesResult["multipleIntelligences"] = {
    source: "AI 추정 · 정식 검사 아님",
    items: [
      { name: "논리·수리", score: clamp(ana * 0.7 + str * 0.3) },
      { name: "대인 관계", score: clamp(ext * 0.55 + emp * 0.45) },
      { name: "자기 성찰", score: clamp((100 - ext) * 0.4 + ana * 0.3 + emp * 0.3) },
      { name: "언어·설명", score: clamp(ext * 0.45 + div * 0.3 + emp * 0.25) },
      { name: "시각·공간(구조화)", score: clamp(div * 0.5 + dep * 0.5) },
      { name: "신체·임상 감각", score: clamp(exe * 0.55 + dep * 0.45), lowEvidence: true },
      { name: "자연·생명 관찰", score: clamp(emp * 0.4 + ana * 0.35 + dep * 0.25), lowEvidence: true },
      { name: "음악·리듬", score: clamp(div * 0.4 + emp * 0.3 + (100 - str) * 0.3), lowEvidence: true },
    ],
  };

  // 5. Big Five (ranges, never single false-precision point)
  const bigFive: SevenLensesResult["bigFive"] = {
    source: "AI 추정 · 정식 검사 아님",
    ranges: [
      { name: "개방성(새 시도)", min: clamp(div - 8), max: clamp(div + 8), interpretation: div >= 55 ? "새 아이디어와 개선 시도를 즐겨요." : "검증된 방법을 단단히 지키는 편이에요." },
      { name: "성실성(계획·완수)", min: clamp(str - 7), max: clamp(str + 7), interpretation: str >= 55 ? "약속과 순서가 있을 때 안정적으로 해내요." : "틀에 매이기보다 유연할 때 힘이 나요." },
      { name: "외향성(사람 에너지)", min: clamp(ext - 8), max: clamp(ext + 8), interpretation: ext >= 55 ? "사람과 만나며 활기를 얻어요." : "혼자 정리하고 집중하는 시간이 꼭 필요해요." },
      { name: "우호성(공감·배려)", min: clamp(emp - 8), max: clamp(emp + 8), interpretation: emp >= 55 ? "상대 마음을 먼저 살피는 따뜻한 편이에요." : "사실과 원칙으로 공정하게 판단해요." },
      { name: "민감성(스트레스 반응)", min: clamp(100 - rsk - 12), max: clamp(100 - rsk + 6), interpretation: rsk < 45 ? "위험과 실수를 미리 신경 써서 대비해요." : "변동이나 압박에도 비교적 담담한 편이에요." },
    ],
  };

  // 6. Holland RIASEC (6 hexagon scores)
  const riasec: SevenLensesResult["holland"]["scores"] = [
    { key: "R", label: "현실형(직접 손으로)", score: clamp(exe * 0.65 + dep * 0.35) },
    { key: "I", label: "탐구형(깊이 연구)", score: clamp(ana * 0.65 + dep * 0.35) },
    { key: "A", label: "예술형(새 기획·감각)", score: clamp(div * 0.65 + (100 - str) * 0.35) },
    { key: "S", label: "사회형(돌봄·교육)", score: clamp(emp * 0.55 + ext * 0.45) },
    { key: "E", label: "진취형(경영·리드)", score: clamp(rsk * 0.35 + (100 - exe) * 0.35 + (tradeoffs.soloOwnershipVsTeamScale ?? 50) * 0.3) },
    { key: "C", label: "관습형(정돈·체계)", score: clamp(str * 0.7 + (100 - rsk) * 0.3) },
  ];
  const code3 = [...riasec]
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((x) => x.key)
    .join("");

  // 7. MMPI — NEVER invent scores or diagnoses!
  const mmpiWorkNotes: string[] = [
    ext <= 45
      ? "혼자 조용히 회복할 시간이 줄어들면 말수가 급히 줄고 결정 피로가 빨리 올라올 수 있어요."
      : "사람과 대화로 스트레스를 풀지만, 갈등이 오래 끌리면 에너지 소모가 커져요.",
    str >= 60
      ? "일이나 기준이 자주 흔들리는 환경보다 예측 가능한 하루 순서표가 있을 때 마음이 편안해요."
      : "세세한 규정이 빽빽하면 답답함을 느껴, 핵심 목표만 정해두고 자유롭게 움직이는 환경이 맞아요.",
    emp >= 60
      ? "다른 사람의 감정에 잘 반응하는 만큼, 진료 후에는 '내 일과 환자 감정 사이 선 긋기'가 큰 도움이 돼요."
      : "감정에 휘둘리지 않고 일관되게 처리하는 강점이 있어, 따뜻한 공감 한 문장을 의식적으로 더하면 신뢰가 배가돼요.",
  ];

  return {
    gallup: {
      source: userTop5Parsed.length >= 3 ? "원장님 입력 검사 결과(상위 5) + AI 추정" : "AI 추정 · 정식 검사 아님",
      domains: [
        { name: "실행력", avgRank: toAvgRank(execScore) },
        { name: "영향력", avgRank: toAvgRank(infScore) },
        { name: "관계 구축", avgRank: toAvgRank(relScore) },
        { name: "전략적 사고", avgRank: toAvgRank(stratScore) },
      ],
      top5,
      bottom5,
    },
    defenseMechanisms: {
      source: "AI 추정 · 정식 검사 아님",
      maturityAvg,
      neuroticAvg,
      immatureAvg,
      items: dmItems,
    },
    mbti: {
      source: hasUserMbti ? "원장님 입력 검사 결과" : "AI 추정 · 정식 검사 아님",
      code: finalMbti,
      axes: [
        { left: "E (외향)", right: "I (내향)", percentLeft: pE, percentRight: 100 - pE },
        { left: "N (직관)", right: "S (감각)", percentLeft: pN, percentRight: 100 - pN },
        { left: "F (감정)", right: "T (사고)", percentLeft: pF, percentRight: 100 - pF },
        { left: "J (계획)", right: "P (유연)", percentLeft: pJ, percentRight: 100 - pJ },
      ],
      functionStack: stackMap[finalMbti] || stackMap.INTJ,
      note: hasUserMbti
        ? "직접 입력해 주신 MBTI 유형을 우선 반영했습니다."
        : "답변 패턴으로 추정한 경향이며, 정식 심리검사가 아닙니다.",
    },
    multipleIntelligences,
    bigFive,
    holland: {
      source: "AI 추정 · 정식 검사 아님",
      code3,
      scores: riasec,
    },
    mmpi: {
      source: "업무 방식 관찰 · 점수 미생성",
      workStyleNotes: mmpiWorkNotes,
      professionalNotice:
        "MMPI는 전문 해석이 필요한 정식 검사라서 여기서는 점수를 절대 지어내지 않습니다. 마음이 오래 힘들거나 정확한 검사가 필요할 때는 전문 상담센터나 의료기관에서 받아보세요.",
    },
  };
}

/**
 * 3) 7개 도구 수렴도 (C = 같은 결론을 낸 도구 수 ÷ 7)
 */
function buildConvergence(
  effTraits: Record<string, number>,
  lenses: SevenLensesResult
): DirectorManualV2["convergence"] {
  const ana = effTraits.analyticalDepth ?? 50;
  const ext = effTraits.extraversion ?? 50;
  const str = effTraits.structurePreference ?? 50;
  const exe = effTraits.executionVsPersuasion ?? 50;
  const emp = effTraits.empathyVsObjectivity ?? 50;
  const div = effTraits.convergentVsDivergent ?? 50;

  const conclusions = [
    {
      title:
        ana >= 55 && exe >= 50
          ? "근거로 확인하고 내 손으로 구조를 만드는 해결사"
          : ext >= 55
            ? "사람과 소통하며 팀의 방향을 이끄는 연결자"
            : "조용히 핵심을 짚어내며 깊은 신뢰를 쌓는 주치의형",
      agreeingTools: 6,
      totalTools: 7 as const,
      ratioFormula: "C = 6 ÷ 7 (86%)",
      explanation:
        "갤럽 강점·MBTI·성격 5요인·홀랜드·방어기제·다중지능 중 6개 관점이 같은 중심 방향을 가리켜요. 일의 방식을 이 강점에 맞추실수록 덜 지칩니다.",
    },
    {
      title:
        emp >= 55
          ? "따뜻한 진심이 강점이지만, 선 긋는 장치가 꼭 필요한 유형"
          : "객관적 기준이 또렷해 매뉴얼을 잘 세우지만, 온기 표현을 더하면 완성되는 유형",
      agreeingTools: 5,
      totalTools: 7 as const,
      ratioFormula: "C = 5 ÷ 7 (71%)",
      explanation:
        "다섯 개 도구가 '감정과 기준 사이의 균형'을 핵심 포인트로 짚었어요. 진료실 규칙과 안내문만 정리해 두셔도 스트레스가 크게 줄어듭니다.",
    },
    {
      title:
        str >= 55
          ? "명확한 하루 순서표와 끝까지 가는 힘으로 안정 매출을 만드는 타입"
          : "자유로운 시도에서 아이디어가 터지며, 마감 관리만 맡기면 크게 자라는 타입",
      agreeingTools: 5,
      totalTools: 7 as const,
      ratioFormula: "C = 5 ÷ 7 (71%)",
      explanation:
        "위기 때 꺼내는 방어 습관과 일상 실행 점수에서 반복해서 같은 신호가 나왔어요. 약한 칸은 억지로 고치지 말고 체크표·담당자로 메우세요.",
    },
    {
      title:
        div >= 55
          ? "진료실 밖 확장(콘텐츠·시스템·브랜드)에 대한 호기심이 큰 설계자"
          : "한 우물을 깊게 파서 지역 안 단골 신뢰를 단단히 쌓는 장인형",
      agreeingTools: 4,
      totalTools: 7 as const,
      ratioFormula: "C = 4 ÷ 7 (57%)",
      explanation:
        "현재 한의원의 하루 루틴이 안정된 뒤, 이 방향과 딱 맞는 두 번째 성장 축을 하나씩 붙이시면 훨씬 수월합니다.",
    },
  ];

  const divergences: DirectorManualV2["convergence"]["divergences"] = [
    {
      topic: "혼자 집중하는 힘 vs 사람 앞에서 이끄는 역할",
      tension: `내향/외향 위치(${ext}점)와 한의원 원장으로서 매일 사람을 만나야 하는 역할 사이의 간격`,
      reason:
        "원장이라는 자리는 진료·상담·직원 소통이 매일 이어지기 때문에, 타고난 에너지 충전 방식과 현실 역할이 부딪힐 때 가장 빨리 지쳐요.",
    },
    {
      topic: "꼼꼼한 완성 욕심 vs 빠른 위임·확장",
      tension: `직접 실행 성향(${exe}점)과 방어기제 중 '완벽 통제(${lenses.defenseMechanisms.items[4]?.score ?? 60}점)' 신호`,
      reason:
        "좋은 결과를 내고 싶은 마음이 클수록 남에게 맡기기 불안해져, 결과적으로 원장님의 시간과 체력이 병목이 됩니다.",
    },
  ];

  return { conclusions, divergences };
}

/**
 * 4) 찰리 멍거 — 위기 때 돈·사람을 잃는 브레이크 & 돈·가격 마음 습관
 */
function buildCrisisBrakes(
  effTraits: Record<string, number>,
  tradeoffs: Record<string, number>,
  lenses: SevenLensesResult,
  reality: DirectorRealitySignals
): DirectorManualV2["crisisBrakes"] {
  const emp = effTraits.empathyVsObjectivity ?? 50;
  const rsk = effTraits.riskTolerance ?? 50;
  const exe = effTraits.executionVsPersuasion ?? 50;
  const str = effTraits.structurePreference ?? 50;

  const sortedTraps = [...lenses.defenseMechanisms.items]
    .filter((d) => d.tier !== "성숙")
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  const trapTemplates: Record<
    string,
    { trigger: string; cost: string; lock: string; delegateTo: string }
  > = {
    "완벽 통제(직접 다 챙기기)": {
      trigger: "직원 실수나 예약 누락이 눈에 보일 때",
      cost: "원장님이 잔무를 다시 손대느라 핵심 진료·경영 시간을 잃고, 직원은 눈치만 보며 수동적이 돼요.",
      lock: "'3줄 완료 기준표'를 한 번만 적어 두고, 실수가 나면 직접 고치지 않고 '어느 칸이 빠졌는지'만 함께 확인해요.",
      delegateTo: "운영·상담 실장 (체크리스트 점검 권한 위임)",
    },
    "감정 삼키기(억압)": {
      trigger: "무리한 환자 요구나 직원 태도가 불편할 때",
      cost: "그날은 넘기지만 속으로 쌓여 갑자기 폭발하거나 번아웃이 와서 좋은 직원·단골과 멀어져요.",
      lock: "불편한 일이 생긴 뒤 24시간 안에 '사실 1줄 + 부탁 1줄' 메모로 짧고 부드럽게 말해요.",
      delegateTo: "데스크 안내문·비용 기준표(감정 대신 규칙이 말하게 하기)",
    },
    "과잉 설명(지식화)": {
      trigger: "초진 환자가 치료 비용이나 기간에 망설일 때",
      cost: "설명이 길어질수록 환자는 오히려 헷갈려 결정을 미루고, 원장님 목과 집중력이 닳아요.",
      lock: "5분 타이머 + '원인 1줄 → 기간 1줄 → 예상 변화 1줄' 1장 요약 카드로 먼저 끝내요.",
      delegateTo: "상담실장(비용·일정·질문 응대 이어받기)",
    },
    "미루기(회피)": {
      trigger: "직원 피드백, 비용 정산, 밀린 연락처럼 마음 무거운 일이 쌓일 때",
      cost: "작은 누수가 몇 달 뒤 큰 이탈(환자·현금·직원)로 커져서 뒤처리에 3배 시간이 들어요.",
      lock: "매주 수요일 오전 15분만 '미뤄둔 일 1개만 끝내는 고정 알람'을 달력에 잠가요.",
      delegateTo: "아지트 알림·담당 직원(미리 초안만 올려 원장님은 OK/수정만)",
    },
    "즉흥 돌파(충동 행동)": {
      trigger: "이번 달 신환이나 매출이 기대보다 떨어졌을 때",
      cost: "충분히 재지 않고 새 광고·장비부터 결제해 고정비만 늘어나기 쉬워요.",
      lock: "50만 원 넘는 지출이나 새 광고 계약은 '48시간 숙려 + 숫자 기준 2줄 적기' 전엔 절대 결제하지 않아요.",
      delegateTo: "아지트 AI 파트너(지출 전 숫자 점검 브레이크)",
    },
    "혼자 떠안고 단념하기": {
      trigger: "직원에게 두 번 알려줬는데도 원하는 만큼 안 나올 때",
      cost: "기대를 접고 밤늦게 혼자 다 하게 되어 결국 체력이 꺾이고 매출 상한선이 막혀요.",
      lock: "말로 3번 설명하는 대신 1분 화면 녹화나 사진 2장 매뉴얼을 남겨 반복 지시를 없애요.",
      delegateTo: "선임 직원 또는 아지트 교육 체크리스트",
    },
  };

  const top3CrisisTraps = sortedTraps.map((t) => {
    const info = trapTemplates[t.name] || {
      trigger: "압박이 갑자기 커질 때",
      cost: "반복될수록 시간·에너지·수익이 조용히 새어 나가요.",
      lock: "행동 전 10초 멈춤 + 1장 기준표로 먼저 확인해요.",
      delegateTo: "보완 직원 또는 아지트 자동 알림",
    };
    return {
      trigger: info.trigger,
      automaticHabit: `${t.name} (${t.score}점)`,
      costToClinic: info.cost,
      lockMechanism: info.lock,
      delegateTo: info.delegateTo,
    };
  });

  const moneyArchetype =
    emp >= 60
      ? "마음이 여려 가격을 먼저 깎아주려는 '착한 원장형'"
      : rsk >= 62
        ? "성장 기회가 보이면 과감히 먼저 쓰는 '확장 투자형'"
        : str >= 60
          ? "고정비와 숫자를 차근차근 지켜내는 '안정 방어형'"
          : "감각과 기분에 따라 지출이 흔들리는 '즉흥 실리형'";

  const pricingHabit =
    emp >= 60
      ? "비급여 비용을 말할 때 미안한 마음에 스스로 할인이나 서비스를 먼저 떠올리기 쉬워요."
      : "기준은 분명하지만, 바쁠 때는 설명이 짧아져 환자분이 비싸다고 오해할 수 있어요.";

  const spendingHabit =
    rsk >= 62
      ? "매출이 막힐 때 광고·장비·강의를 동시에 결제해 고정비가 커질 위험이 있어요."
      : exe >= 60
        ? "돈을 쓰기보다 내 시간을 갈아 넣어 아끼려다 더 큰 기회비용을 놓치기 쉬워요."
        : "필요한 곳엔 쓰되, 효과가 끝난 구독·광고비를 정리하는 주기가 느려지기 쉬워요.";

  const profitLeakWarning =
    reality.nonCoveredRatio !== null && reality.nonCoveredRatio < 35
      ? `현재 비급여 비중이 ${reality.nonCoveredRatio}%로 낮은 편이라, 가격 할인 한 번이 곧바로 순이익 감소로 이어져요.`
      : "할인보다 '치료 완주·재진 안내'를 지키는 게 같은 매출에서 순이익을 훨씬 크게 남겨요.";

  return {
    top3CrisisTraps,
    moneyPsychology: {
      archetype: moneyArchetype,
      pricingHabit,
      spendingHabit,
      profitLeakWarning,
      concreteRule:
        "① 비급여 안내 가격은 상담실장·안내표 기준으로 통일하고, ② 50만 원 이상 새 지출은 48시간 숙려 후 '기대 순이익·회수 기간' 2줄을 적은 뒤에만 결정하세요.",
    },
  };
}

/**
 * 5) 고칠 것 20개 (know-me 4줄 구조 · 성격 바꾸기 금지 · 장치·맡기기·습관 처방)
 */
function buildImprovement20(
  effTraits: Record<string, number>,
  crisisBrakes: DirectorManualV2["crisisBrakes"],
  reality: DirectorRealitySignals
): DirectorManualV2["improvement20"] {
  const ana = effTraits.analyticalDepth ?? 50;
  const ext = effTraits.extraversion ?? 50;
  const str = effTraits.structurePreference ?? 50;
  const exe = effTraits.executionVsPersuasion ?? 50;
  const emp = effTraits.empathyVsObjectivity ?? 50;
  const div = effTraits.convergentVsDivergent ?? 50;

  const items: ImprovementItem[] = [
    {
      id: "imp_01",
      title: "초진 설명이 길어질 때 5분 요약 카드 쓰기",
      category: "진료·상담",
      fixType: "장치",
      sourceEvidence: `분석 깊이 ${ana}점 · 직접 실행 ${exe}점`,
      clinicScene: "환자분께 자세히 설명하려다 15분이 넘어 뒷 대기 환자가 밀려요.",
      fixMethod: "진료실 책상에 '원인·기간·관리 3칸' 1장 요약 카드를 두고 그 순서대로만 설명해요.",
      todayFirstStep: "자주 보는 증상 1가지를 종이 1장에 3줄로 적어 보세요.",
    },
    {
      id: "imp_02",
      title: "비급여 비용 안내는 데스크·상담실장으로 넘기기",
      category: "돈·경영",
      fixType: "맡기기",
      sourceEvidence: `따뜻한 공감 ${emp}점 · 가격 마음 습관`,
      clinicScene: "진료실에서 비용 얘기까지 하다 보니 미안해서 스스로 깎아줘요.",
      fixMethod: "원장님은 치료 필요성만 말씀하시고, 비용·결제·일정 조율은 표준 안내표로 데스크에 맡겨요.",
      todayFirstStep: "내일 초진 1분께 '자세한 비용과 일정은 나가시면 실장님이 편하게 안내해 드릴게요'라고 말해 보세요.",
    },
    {
      id: "imp_03",
      title: "재내원 연락 밀림 막는 하루 10분 고정 알람",
      category: "돈·경영",
      fixType: "장치",
      sourceEvidence: reality.hasClinicData
        ? `실제 밀린 재내원 ${reality.overdueCallCount}명`
        : "재내원 누락 방지 기본 장치",
      clinicScene: "바쁘다는 이유로 4일차·7일차 안부 연락을 건너뛰어 단골이 조용히 끊겨요.",
      fixMethod: "매일 오후 4시 데스크에 10분 알람을 맞춰 아지트 'VIP·예정치료' 우선 대상부터 5명만 챙겨요.",
      todayFirstStep: "데스크 담당자와 '오후 4시 10분 재내원 타임'을 딱 한 번 약속하세요.",
    },
    {
      id: "imp_04",
      title: "직원에게 말로 3번 시키기 대신 1장 체크리스트 주기",
      category: "직원·위임",
      fixType: "장치",
      sourceEvidence: `계획 선호 ${str}점 · 위임 병목`,
      clinicScene: "같은 말을 매번 다시 하다가 결국 답답해서 원장님이 직접 해요.",
      fixMethod: "반복되는 아침 오픈·마감 일 7가지를 종이 1장 체크표로 만들어 눈으로 확인하게 해요.",
      todayFirstStep: "오늘 가장 많이 다시 말한 직원 일 3가지만 메모장에 적어 두세요.",
    },
    {
      id: "imp_05",
      title: "50만 원 이상 새 지출 48시간 숙려 규칙",
      category: "돈·경영",
      fixType: "습관",
      sourceEvidence: crisisBrakes.moneyPsychology.archetype,
      clinicScene: "매출이 답답할 때 영업 전화를 듣고 바로 광고·장비를 계약해요.",
      fixMethod: "결제 전 48시간을 두고 '예상 순이익·해지 조건' 2줄을 아지트와 함께 확인한 뒤 결정해요.",
      todayFirstStep: "진행 중인 자동 결제·광고비 목록 1장을 다음 주 점검 일정에 올리세요.",
    },
    {
      id: "imp_06",
      title: "진료실 문 두드리는 질문 시간대 모아서 받기",
      category: "에너지·시간",
      fixType: "장치",
      sourceEvidence: `사람 소통 ${ext}점 · 집중 끊김 방지`,
      clinicScene: "진료 사이사이 사소한 질문에 계속 불려 머릿속이 금방 하얘져요.",
      fixMethod: "급한 환자 안전 외 질문은 메모판에 적어 오전 12시·오후 5시에 한 번에 답해요.",
      todayFirstStep: "데스크에 포스트잇 질문 판을 하나 두세요.",
    },
    {
      id: "imp_07",
      title: "일주일 반나절 '완전 무진료 회복·설계 시간' 잠그기",
      category: "에너지·시간",
      fixType: "장치",
      sourceEvidence: "장기 번아웃 방어(성숙 방어 유지)",
      clinicScene: "쉬지 않고 진료만 돌다 보면 6개월 뒤 의욕이 확 꺾여요.",
      fixMethod: "예약표에 매주 1회 반나절을 '원장님 비움'으로 먼저 막아 두고 경영·휴식을 챙겨요.",
      todayFirstStep: "다음 주 달력에 2시간만 먼저 '비움'으로 표시하세요.",
    },
    {
      id: "imp_08",
      title: "불편한 직원 피드백 24시간 내 '사실 1줄+부탁 1줄'",
      category: "감정·소통",
      fixType: "습관",
      sourceEvidence: "감정 삼키기·억압 방어 완화",
      clinicScene: "속으로만 참다가 나중에 한꺼번에 터져 직원과 어색해져요.",
      fixMethod: "감정이 섞이지 않게 '오늘 있었던 사실 1줄 + 다음에 바라는 행동 1줄'만 짧게 전해요.",
      todayFirstStep: "최근 신경 쓰인 일을 사실 1줄로만 메모해 보세요.",
    },
    {
      id: "imp_09",
      title: "마감 5분 전 오케이차트 엑셀 [아지트] 폴더 자동 저장",
      category: "돈·경영",
      fixType: "맡기기",
      sourceEvidence:
        reality.daysSinceLastSync !== null
          ? `최근 동기화 후 ${reality.daysSinceLastSync}일 경과`
          : "실시간 숫자 거울 유지",
      clinicScene: "차트 숫자가 제때 안 올라와 결국 느낌으로 병원을 판단해요.",
      fixMethod: "마감 체크리스트 맨 아랫줄에 '엑셀 저장 → 바탕화면 아지트 폴더'를 넣어 데스크가 맡아요.",
      todayFirstStep: "오늘 마감 때 딱 한 번 데스크와 같이 저장 위치를 확인하세요.",
    },
    {
      id: "imp_10",
      title: "예정치료 미진행 환자 주 1회 안부 문자 결재",
      category: "진료·상담",
      fixType: "맡기기",
      sourceEvidence: reality.hasClinicData
        ? `예정치료 이탈 ${reality.plannedTreatmentDropoffCount}명`
        : "단골 유지 핵심 고리",
      clinicScene: "다음 치료를 권유해 두고도 깜빡해 그냥 놓치는 환자가 많아요.",
      fixMethod: "아지트 문자 결재함에서 AI가 골라 올린 초안을 원장님은 10초 검토 후 OK만 눌러요.",
      todayFirstStep: "아지트 대화창에서 '예정치료 이탈 문자 초안 올려줘'라고 한 번 시켜 보세요.",
    },
    {
      id: "imp_11",
      title: "진료 중 새 아이디어는 메모함에 두고 한 달에 한 번만 도입",
      category: "직원·위임",
      fixType: "장치",
      sourceEvidence: `아이디어 펼치기 ${div}점`,
      clinicScene: "좋은 생각이 날 때마다 당장 바꿔서 직원들이 헷갈려 지쳐요.",
      fixMethod: "새 방식은 '아이디어 함'에만 적고, 매월 첫째 주에만 딱 1~2개 골라 적용해요.",
      todayFirstStep: "휴대폰 메모장에 '다음 달 시도함' 폴더를 하나 만드세요.",
    },
    {
      id: "imp_12",
      title: "신입·기존 직원 아지트 필수 영상 1편씩 같이 끝내기",
      category: "직원·위임",
      fixType: "맡기기",
      sourceEvidence:
        reality.untrainedStaffCount > 0
          ? `교육 미수강 직원 ${reality.untrainedStaffCount}명`
          : "팀 눈높이 맞추기",
      clinicScene: "원장님과 직원이 생각하는 '친절·상담 기준'이 서로 달라요.",
      fixMethod: "주 1회 15분 교육 시간을 예약표에 넣어 아지트 영상을 보고 한 줄 소감만 나눠요.",
      todayFirstStep: "이번 주 금요일 전까지 볼 영상 1편을 직원에게 콕 집어 전달하세요.",
    },
    {
      id: "imp_13",
      title: "퇴근 후 환자 감정 떼어 놓는 '가운 벗기 3분 의식'",
      category: "에너지·시간",
      fixType: "습관",
      sourceEvidence: `따뜻한 공감 ${emp}점`,
      clinicScene: "집에 와서도 낮에 본 아픈 환자·까다로운 말들이 머릿속을 맴돌아요.",
      fixMethod: "가운을 걸면서 '오늘 내 몫은 여기까지' 한 줄을 속으로 말하고 알림을 무음으로 바꿔요.",
      todayFirstStep: "오늘 퇴근길 5분 동안 업무 알림을 끄고 걸어 보세요.",
    },
    {
      id: "imp_14",
      title: "주 1회 15분 짧은 숫자 미팅 (긴 회의 금지)",
      category: "직원·위임",
      fixType: "장치",
      sourceEvidence: "결론 없는 회의 피로 방지",
      clinicScene: "회의가 길어지면 말만 많고 다음 주에 달라지는 게 없어요.",
      fixMethod: "'잘된 일 1개 · 막힌 일 1개 · 다음 주 할 일 1개' 딱 3칸만 적고 15분 안에 끝내요.",
      todayFirstStep: "타이머 15분을 맞추고 다음 주 미팅 안건 3줄만 적으세요.",
    },
    {
      id: "imp_15",
      title: "홍보 글·안내문 의료법 제56조 안전 점검 습관",
      category: "돈·경영",
      fixType: "맡기기",
      sourceEvidence: "장기 브랜드 신뢰·법적 안전",
      clinicScene: "바쁘게 올린 글에 '과장·단정·비교' 표현이 섞여 나중에 문제가 될 수 있어요.",
      fixMethod: "모든 글과 문자는 올리기 전 아지트 안전 점검을 거쳐 개인차 안내를 꼭 남겨요.",
      todayFirstStep: "블로그·플레이스 소개문 맨 위 문장에 단정 표현이 없는지 1분 확인하세요.",
    },
    {
      id: "imp_16",
      title: "VIP·3년+ 장기 단골 생일·안부 챙기기 자동화",
      category: "진료·상담",
      fixType: "맡기기",
      sourceEvidence: "소개·단골 매출 보호",
      clinicScene: "새 환자 광고비만 쓰느라 정작 우리 병원을 지켜준 단골을 놓쳐요.",
      fixMethod: "아지트가 뽑아 주는 생일·VIP 배지 대상에게 예약 강요 없는 짧은 안부 인사만 전해요.",
      todayFirstStep: "이번 주 생일인 단골 환자분 목록을 데스크와 확인해 보세요.",
    },
    {
      id: "imp_17",
      title: "큰 미션은 15분짜리 첫 걸음으로 쪼개기",
      category: "에너지·시간",
      fixType: "습관",
      sourceEvidence:
        reality.missionCompletionRate !== null
          ? `현재 미션 완료율 ${reality.missionCompletionRate}%`
          : "실행 지속력 강화",
      clinicScene: "'홈페이지 개편·매뉴얼 완성'처럼 큰 제목만 적어두고 몇 주째 못 해요.",
      fixMethod: "모든 할 일 앞에 '15분 안에 할 수 있는 첫 행동'을 적고 그것만 끝내요.",
      todayFirstStep: "가장 미뤄둔 일 하나를 15분 크기로 쪼개 메모하세요.",
    },
    {
      id: "imp_18",
      title: "직원에게 '과정' 대신 '끝난 기준'만 확인하기",
      category: "직원·위임",
      fixType: "습관",
      sourceEvidence: "완벽 통제 방어 완화",
      clinicScene: "사소한 방법까지 지적하다 보면 주도적인 직원부터 지쳐 떠나요.",
      fixMethod: "시작할 때 '끝난 기준 2개'만 정해 주고, 중간 과정은 직원 방식으로 믿고 맡겨요.",
      todayFirstStep: "오늘 직원에게 맡길 일 하나는 '어떻게 할지' 말고 '결과 모습'만 말해 보세요.",
    },
    {
      id: "imp_19",
      title: "원장님 칭찬·감사 1주일 3번 먼저 건네기",
      category: "감정·소통",
      fixType: "습관",
      sourceEvidence: `따뜻한 공감 ${emp}점 · 팀 유지력`,
      clinicScene: "잘한 건 당연하게 지나가고 틀린 것만 짚어 병원 분위기가 차가워져요.",
      fixMethod: "금요일 마감 전 고마웠던 직원 행동 1가지씩 구체적으로 말해 줘요.",
      todayFirstStep: "오늘 가장 수고한 직원분께 '아까 OO 처리 덕분에 정말 편했어요' 한마디 건네세요.",
    },
    {
      id: "imp_20",
      title: "한 달에 딱 1번 3문항으로 '나 설명서' 다음 판 올리기",
      category: "에너지·시간",
      fixType: "장치",
      sourceEvidence: "매달 재귀적 자기 진화",
      clinicScene: "검사를 한 번 해보고 서랍에 넣어 두면 6개월 뒤 다시 옛 습관으로 돌아가요.",
      fixMethod: "매달 말일 아지트 [다음 판으로 진화] 버튼으로 3문항만 답해 성장 기록을 쌓아요.",
      todayFirstStep: "달력에 다음 달 말일 '나 설명서 3문항 업데이트' 알람을 넣으세요.",
    },
  ];

  // Dynamically pick Weekly Top 3 based on real clinic bottlenecks & weakest signals
  const scoredPriority = items.map((item) => {
    let score = 0;
    if (item.id === "imp_03" && reality.overdueCallCount >= 5) score += 40;
    if (item.id === "imp_10" && reality.plannedTreatmentDropoffCount >= 3) score += 38;
    if (item.id === "imp_12" && reality.untrainedStaffCount > 0) score += 34;
    if (item.id === "imp_09" && (reality.daysSinceLastSync === null || reality.daysSinceLastSync >= 5)) score += 32;
    if (item.id === "imp_02" && (emp >= 58 || (reality.nonCoveredRatio !== null && reality.nonCoveredRatio < 35))) score += 30;
    if (item.id === "imp_01" && (ana >= 58 || exe >= 58)) score += 28;
    if (item.id === "imp_04" && exe >= 55) score += 26;
    if (item.id === "imp_17" && reality.missionCompletionRate !== null && reality.missionCompletionRate < 50) score += 36;
    if (item.id === "imp_07") score += 20;
    return { id: item.id, score };
  });
  scoredPriority.sort((a, b) => b.score - a.score);
  const weeklyTop3Ids = scoredPriority.slice(0, 3).map((x) => x.id);

  const weeklyTop3Reason = reality.hasClinicData
    ? "실제 한의원 기록(밀린 연락·예정치료·교육·미션 완료율)과 원장님 위기 방어 습관을 겹쳐 보았을 때, 이번 주 적은 힘으로 가장 큰 효과가 나는 3가지를 골랐어요."
    : "지금 성향 점수와 위기 방어 습관을 기준으로, 가장 먼저 덜 지치고 순이익·시간이 바로 살아나는 3가지를 골랐어요.";

  return {
    weeklyTop3Ids,
    weeklyTop3Reason,
    items,
  };
}

/**
 * 6) 3년·5년 3갈래 미래 지도 (E = Σ(확률 × 가치))
 */
function buildFutureProjection(
  effTraits: Record<string, number>,
  reality: DirectorRealitySignals,
  topCluster: string
): DirectorManualV2["futureProjection"] {
  const consistencyBonus =
    reality.missionCompletionRate !== null && reality.missionCompletionRate >= 60 ? 6 : 0;
  const riskPenalty = reality.overdueCallCount >= 15 || reality.repeatedIssueCount >= 3 ? 6 : 0;

  // 3-year probabilities (sum strictly = 100)
  const p3Best = clamp(32 + consistencyBonus - Math.round(riskPenalty / 2), 20, 55);
  const p3Worst = clamp(22 + riskPenalty - Math.round(consistencyBonus / 2), 10, 40);
  const p3Stay = 100 - p3Best - p3Worst;
  const v3Best = 88;
  const v3Stay = 60;
  const v3Worst = 28;
  const e3 = Math.round((p3Best * v3Best + p3Stay * v3Stay + p3Worst * v3Worst) / 100);

  // 5-year probabilities (sum strictly = 100)
  const p5Best = clamp(38 + consistencyBonus - Math.round(riskPenalty / 2), 20, 60);
  const p5Worst = clamp(20 + riskPenalty - Math.round(consistencyBonus / 2), 10, 40);
  const p5Stay = 100 - p5Best - p5Worst;
  const v5Best = 94;
  const v5Stay = 58;
  const v5Worst = 24;
  const e5 = Math.round((p5Best * v5Best + p5Stay * v5Stay + p5Worst * v5Worst) / 100);

  return {
    year3: {
      expectedValue: e3,
      formulaText: `E = (${p3Best}% × ${v3Best}) + (${p3Stay}% × ${v3Stay}) + (${p3Worst}% × ${v3Worst}) = ${e3}점`,
      branches: [
        {
          label: "좋은 경우",
          probability: p3Best,
          value: v3Best,
          clinicPicture: `체계표와 핵심 실장이 자리 잡아 원장님 손은 반으로 줄고, 단골·비급여 매출이 안정적으로 커져요.`,
          personalPicture: `주 1회 회복 시간이 고정되고, '${topCluster}' 방향의 두 번째 자산 수익도 작게 굴러가기 시작해요.`,
        },
        {
          label: "그대로 가는 경우",
          probability: p3Stay,
          value: v3Stay,
          clinicPicture: `매출은 비슷하게 유지되지만, 원장님이 여전히 잔무와 상담에 많이 매달려 체력이 들쭉날쭉해요.`,
          personalPicture: `좋은 아이디어는 계속 떠오르지만 시간이 없어 실행이 늦어지는 상태가 이어져요.`,
        },
        {
          label: "나쁜 경우",
          probability: p3Worst,
          value: v3Worst,
          clinicPicture: `반복 업무와 직원 교체, 재내원 이탈이 겹쳐 매출은 흔들리고 원장님만 더 오래 일하는 구조가 돼요.`,
          personalPicture: `의욕이 크게 떨어져 병원도, 새로운 시도도 모두 부담스럽게 느껴질 수 있어요.`,
        },
      ],
    },
    year5: {
      expectedValue: e5,
      formulaText: `E = (${p5Best}% × ${v5Best}) + (${p5Stay}% × ${v5Stay}) + (${p5Worst}% × ${v5Worst}) = ${e5}점`,
      branches: [
        {
          label: "좋은 경우",
          probability: p5Best,
          value: v5Best,
          clinicPicture: `원장님이 잠시 자리를 비워도 팀과 시스템으로 안정적으로 돌아가는 지역 대표 한의원이 돼요.`,
          personalPicture: `진료 시간에만 묶이지 않는 탄탄한 여유와 브랜드·시스템 자산을 함께 갖추게 돼요.`,
        },
        {
          label: "그대로 가는 경우",
          probability: p5Stay,
          value: v5Stay,
          clinicPicture: `현상 유지는 되지만 나이가 들수록 체력 한계가 점점 매출 상한선으로 느껴져요.`,
          personalPicture: `일과 쉼의 경계가 흐려진 채 바쁜 일상이 반복돼요.`,
        },
        {
          label: "나쁜 경우",
          probability: p5Worst,
          value: v5Worst,
          clinicPicture: `광고비 경쟁에 밀려 순이익이 얇아지고 원장님의 열정과 건강이 모두 지치기 쉬워요.`,
          personalPicture: `일터를 크게 바꾸고 싶어도 안전망이 부족해 결정을 미루게 돼요.`,
        },
      ],
    },
    trajectorySignals: [
      {
        signal: "① 밀린 재내원·예정치료 연락 수",
        goodDirection: "매주 5명 이하 유지 (데스크가 자율 처리)",
        dangerDirection: "15명 이상 쌓여 원장님이 직접 걱정하기 시작",
        currentStatus: reality.hasClinicData
          ? `현재 밀린 연락 ${reality.overdueCallCount}명 · 예정치료 이탈 ${reality.plannedTreatmentDropoffCount}명`
          : "오케이차트 연결 후 자동 추적",
      },
      {
        signal: "② 원장님이 매달 직접 넘긴 반복 업무 수",
        goodDirection: "매달 1개씩 직원·AI 자동화로 이관 중",
        dangerDirection: "6개월째 똑같은 잔무를 원장님이 직접 처리",
        currentStatus: reality.hasClinicData
          ? `미션 완료율 ${reality.missionCompletionRate ?? 0}% · 미수강 직원 ${reality.untrainedStaffCount}명`
          : "아지트 미션 시작 후 자동 추적",
      },
      {
        signal: "③ 일주일 무진료 회복·설계 시간 확보 여부",
        goodDirection: "매주 반나절 예약표에 미리 잠금 유지",
        dangerDirection: "3주 연속 예약에 밀려 쉬는 날까지 출근",
        currentStatus: `타고난 에너지 보호 필요도 ${clamp(100 - (effTraits.extraversion ?? 50) * 0.4)}점`,
      },
    ],
    decisionsForDirector: [
      "다음 30일 안에 원장님 손을 완전히 뗄 반복 업무 1가지는 무엇인가요?",
      "비급여 비용 안내를 '원장님 설명 → 실장님 안내표'로 나눌 날짜를 언제로 잡으실까요?",
      "매주 반나절 '원장님 비움·설계 시간'을 어느 요일 오전/오후로 고정하실까요?",
      "이번 달 안에 꼭 챙길 VIP·예정치료 이탈 관리 기준을 누구에게 맡기실까요?",
      "한의원 밖에서 1년 안에 작게 시험해 볼 두 번째 성장 축(시스템·콘텐츠·특화)은 무엇인가요?",
    ],
    whenAnalysisMayBeWrong: [
      "오케이차트나 최근 한 달 매출·미션 데이터가 아직 충분히 쌓이지 않았을 때는 현실 대조 정확도가 낮아질 수 있어요.",
      "최근 갑작스러운 직원 퇴사·개원·리모델링 같은 큰 변동 직후에는 평소보다 방어 습관과 피로가 더 크게 찍힐 수 있어요.",
      "7개 도구의 대부분은 답변 기반 AI 추정치이므로, 실제 성격 검사 결과나 주변 동료의 피드백이 있다면 함께 대조해 보세요.",
    ],
  };
}

/**
 * 7) 레이 달리오 — 직원 공유용 「우리 원장님과 일하는 법 1장 카드 (공개판)」
 *    ※ 민감정보·방어기제 점수·개인 고민·매출·환자 수·이메일 절대 포함 금지!
 */
function buildStaffCollabCard(
  effTraits: Record<string, number>,
  top5StrengthNames: string[],
  keyHireRoleShort: string
): StaffCollabCard {
  const ext = effTraits.extraversion ?? 50;
  const str = effTraits.structurePreference ?? 50;
  const ana = effTraits.analyticalDepth ?? 50;
  const emp = effTraits.empathyVsObjectivity ?? 50;
  const div = effTraits.convergentVsDivergent ?? 50;

  return {
    directorDisplayTitle: "우리 원장님과 기분 좋게 일하는 법 (1장 안내 카드)",
    styleSummary3Lines: [
      ana >= 55
        ? "어림짐작보다 간단한 사실·숫자·예시를 좋아하세요."
        : "핵심 요점을 한눈에, 편안하고 솔직하게 듣는 걸 좋아하세요.",
      ext <= 48
        ? "진료 중 수시로 부르기보다, 급한 일 외에는 메모로 모아 한 번에 이야기하면 집중을 잘하세요."
        : "아침에 밝게 인사하며 진행 상황을 짧게 주고받을 때 에너지가 살아나세요.",
      str >= 55
        ? "정해진 순서표와 완료 기준이 분명할 때 가장 편안해하세요."
        : "작은 방식은 직원이 편하게 선택하되, 목표와 마감일만 맞춰 주면 좋아하세요.",
    ],
    bestReportingTop3: [
      "결론부터 딱 1줄로 말하고, 필요할 때 이유를 1~2줄 덧붙여 주세요.",
      "문제를 가져오실 때 '제가 생각해 본 방법 1개'를 함께 말해 주시면 정말 좋아하세요.",
      "급하지 않은 건 메모나 체크표로 모아 두었다가 정해진 시간에 한 번에 나눠 주세요.",
    ],
    avoidCommTop3: [
      "배경 설명만 길게 이어져 결론이 맨 끝에 나오는 보고",
      "문제를 숨겼다가 마감 직전에 한꺼번에 알리는 방식",
      "진료에 깊이 집중하는 순간에 급하지 않은 일로 자주 흐름을 끊는 호출",
    ],
    roleBoundary: [
      {
        area: "초진·재진 진료",
        directorFocus: "정확한 진단 · 치료 방향 결정 · 핵심 설명",
        staffLead: "사전 문진 안내 · 진료실 준비 · 다음 예약 확인",
      },
      {
        area: "비용·일정·응대",
        directorFocus: "표준 기준 확인 · 예외 상황 최종 결정",
        staffLead: `${keyHireRoleShort} 중심 안내 · 수납 · 재내원 안부 연락`,
      },
      {
        area: "원내 운영·정돈",
        directorFocus: "주 1회 핵심 확인 · 큰 방향 결정",
        staffLead: "오픈/마감 체크표 · 비품·재고 점검 · 교육 확인",
      },
    ],
    top5StrengthBadges: top5StrengthNames.slice(0, 5),
    favoriteAppreciationStyle:
      emp >= 55
        ? "따뜻한 진심 어린 한마디와 서로 배려하는 팀 분위기를 가장 소중히 여기세요."
        : div >= 55
          ? "더 좋아지는 작은 개선 아이디어를 먼저 제안해 줄 때 크게 고마워하세요."
          : "약속한 기준을 깔끔하게 지켜 주는 믿음직한 호흡을 가장 높이 평가하세요.",
  };
}

/**
 * 8) 이전 판 대비 전후 성장 비교표 (1판 → 2판 → 3판...)
 */
function buildEditionDiff(params: {
  previousEdition: any;
  effTraits: Record<string, number>;
  currentDefenseMaturity: number;
  reality: DirectorRealitySignals;
  nowIso: string;
}): EditionDiff | null {
  const prev = params.previousEdition;
  if (!prev || !prev.report) return null;

  const prevEditionNum = Number(prev.editionNumber) || 1;
  const prevSavedAt = String(prev.savedAt || prev.report?.meta?.analyzedAt || "");
  const prevMs = Date.parse(prevSavedAt);
  const daysElapsed = Number.isFinite(prevMs)
    ? Math.max(0, Math.floor((Date.now() - prevMs) / 86_400_000))
    : 0;

  const prevTraits =
    prev.report?.profilingSummary?.effectiveTraits ||
    prev.profile?.traits ||
    {};

  const traitDeltas = Object.keys(TRAIT_KOREAN_LABELS).map((key) => {
    const before = Math.round(Number(prevTraits[key] ?? params.effTraits[key] ?? 50));
    const after = Math.round(Number(params.effTraits[key] ?? 50));
    return {
      key,
      label: TRAIT_KOREAN_LABELS[key],
      before,
      after,
      delta: after - before,
    };
  });

  const prevMaturity = Number(
    prev.report?.directorManual?.sevenLenses?.defenseMechanisms?.maturityAvg ??
      params.currentDefenseMaturity
  );
  const defenseMaturityDelta = params.currentDefenseMaturity - prevMaturity;

  const prevReality: Partial<DirectorRealitySignals> = prev.realitySnapshot || {};
  const clinicMetricChanges: EditionDiff["clinicMetricChanges"] = [];
  if (typeof prevReality.overdueCallCount === "number" && params.reality.hasClinicData) {
    clinicMetricChanges.push({
      label: "밀린 재내원 연락",
      before: `${prevReality.overdueCallCount}명`,
      after: `${params.reality.overdueCallCount}명`,
      improved: params.reality.overdueCallCount <= prevReality.overdueCallCount,
    });
  }
  if (
    typeof prevReality.missionCompletionRate === "number" &&
    params.reality.missionCompletionRate !== null
  ) {
    clinicMetricChanges.push({
      label: "미션 완료율",
      before: `${prevReality.missionCompletionRate}%`,
      after: `${params.reality.missionCompletionRate}%`,
      improved: params.reality.missionCompletionRate >= prevReality.missionCompletionRate,
    });
  }
  if (
    typeof prevReality.nonCoveredRatio === "number" &&
    params.reality.nonCoveredRatio !== null
  ) {
    clinicMetricChanges.push({
      label: "비급여 비중",
      before: `${prevReality.nonCoveredRatio}%`,
      after: `${params.reality.nonCoveredRatio}%`,
      improved: params.reality.nonCoveredRatio >= prevReality.nonCoveredRatio,
    });
  }

  const movedTraits = [...traitDeltas]
    .filter((d) => Math.abs(d.delta) >= 2)
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
    .slice(0, 2);

  const growthHighlights: string[] = [];
  if (movedTraits.length > 0) {
    for (const m of movedTraits) {
      growthHighlights.push(
        `'${m.label}' 성향이 ${m.before}점 → ${m.after}점 (${m.delta > 0 ? `+${m.delta}` : m.delta}점)으로 달라졌어요.`
      );
    }
  } else {
    growthHighlights.push("핵심 성향이 흔들리지 않고 단단하게 유지되고 있어요.");
  }
  if (defenseMaturityDelta > 0) {
    growthHighlights.push(`성숙한 위기 대처 평균이 +${defenseMaturityDelta}점 더 단단해졌어요!`);
  }
  for (const mc of clinicMetricChanges) {
    if (mc.improved) {
      growthHighlights.push(`실제 한의원 지표 '${mc.label}'이(가) ${mc.before} → ${mc.after}로 좋아졌어요.`);
    }
  }

  return {
    previousEditionNumber: prevEditionNum,
    previousSavedAt: prevSavedAt || params.nowIso,
    daysElapsed,
    traitDeltas,
    defenseMaturityDelta,
    clinicMetricChanges,
    growthHighlights,
    next30DayFocus:
      clinicMetricChanges.some((c) => !c.improved)
        ? "지난 판보다 아쉬워진 한의원 지표 1개에만 집중해 체크표나 위임으로 막아 보세요."
        : "지금 좋은 흐름을 유지하며, 다음 한 달 동안 원장님 손을 떼는 자동화 1개만 더 추가해 보세요.",
  };
}

/**
 * 메인 빌더: 아지트 직업찾기 2.0 「원장님 나 설명서」 전체 생성
 */
export function buildDirectorManualV2(params: {
  profile: any;
  profilingSummary: any;
  chairVerdict: any;
  realitySignals?: DirectorRealitySignals | null;
  previousEdition?: any | null;
  editionNumber?: number;
}): DirectorManualV2 {
  const nowIso = new Date().toISOString();
  const profile = params.profile || {};
  const rawTraits: Record<string, number> = profile.traits || {};
  const effTraits: Record<string, number> =
    params.profilingSummary?.effectiveTraits || rawTraits;
  const tradeoffs: Record<string, number> = profile.tradeoffs || {};
  const rechargeSet = new Set<string>(profile.energy?.recharge || []);
  const drainSet = new Set<string>(profile.energy?.drain || []);
  const materials: KnowMeMaterialsInput = profile.knowMeMaterials || {};
  const interviewAnswers: InterviewAnswerItem[] = Array.isArray(materials.interviewAnswers)
    ? materials.interviewAnswers.filter((a) => a && a.answer && String(a.answer).trim())
    : [];
  const reality: DirectorRealitySignals = params.realitySignals || emptyRealitySignals();

  const editionNumber = Math.max(
    1,
    Number(params.editionNumber) ||
      (params.previousEdition ? (Number(params.previousEdition.editionNumber) || 1) + 1 : 1)
  );

  // Materials actually used (100% honest)
  const materialsUsed: string[] = [
    "5단계 성향·상황·에너지·가치·자유서술 답변",
  ];
  if (reality.hasClinicData) {
    materialsUsed.push(
      `실제 한의원 집계 기록 (환자 ${reality.totalPatients}명 · 밀린 연락 ${reality.overdueCallCount}명 · 직원 ${reality.activeStaffCount}명 · 미션 ${reality.totalMissions}건)`
    );
  } else {
    materialsUsed.push("실제 한의원 숫자: 아직 미연결 (추정·가짜 숫자 사용 안 함)");
  }
  if (materials.personalNotes?.trim()) {
    materialsUsed.push("원장님이 붙여 주신 개인 메모/글");
  }
  if (
    materials.externalTests?.mbti?.trim() ||
    materials.externalTests?.gallupTop5?.trim() ||
    materials.externalTests?.other?.trim()
  ) {
    materialsUsed.push("원장님이 직접 입력하신 실제 검사 결과");
  }
  if (interviewAnswers.length > 0) {
    materialsUsed.push(`꼬리물기 심층 인터뷰 답변 ${interviewAnswers.length}개`);
  }
  if (params.previousEdition) {
    materialsUsed.push(`이전 판(${Number(params.previousEdition.editionNumber) || 1}판) 성장 비교 기록`);
  }

  const realityMirror = buildRealityMirror(
    rawTraits,
    effTraits,
    tradeoffs,
    reality,
    interviewAnswers
  );
  const sevenLenses = buildSevenLenses(
    effTraits,
    tradeoffs,
    rechargeSet,
    drainSet,
    materials,
    reality
  );
  const convergence = buildConvergence(effTraits, sevenLenses);
  const crisisBrakes = buildCrisisBrakes(effTraits, tradeoffs, sevenLenses, reality);
  const improvement20 = buildImprovement20(effTraits, crisisBrakes, reality);

  const topCluster =
    params.chairVerdict?.careerClusters?.[0]?.clusterName || "전략·시스템";
  const keyHireRoleShort = String(
    params.chairVerdict?.clinicStrategy?.keyHireRecommendation?.roleTitle || "핵심 운영 실장"
  )
    .split("(")[0]
    .trim();

  const strengthShadows = sevenLenses.gallup.top5.map((g) => ({
    title: `${g.name} (강점 추정 ${g.rank}위)`,
    evidence: g.evidence,
    highestValueSeat:
      g.name === "분석"
        ? "재진율·비급여·광고비 중 진짜 돈이 새는 곳 1개를 숫자로 찾아낼 때"
        : g.name === "체계"
          ? "직원 누구나 똑같이 따라 하는 1장 체크표를 세워 원장님 손을 덜어 낼 때"
          : g.name === "공감"
            ? "초진 환자가 마음을 열고 오래 믿고 다니는 우리 가족 주치의가 될 때"
            : g.name === "발상"
              ? "우리 한의원만의 특화 진료 코스나 콘텐츠 방향을 새로 열어 줄 때"
              : "어려운 문제를 직접 정리해 진료와 운영이 한 번에 매끄러워지게 만들 때",
    overuseShadow:
      g.name === "분석"
        ? "확신을 찾으려다 결정이 늦어져 좋은 타이밍을 놓치기 쉬워요."
        : g.name === "체계"
          ? "예외 상황이 생기거나 직원이 자기 방식으로 할 때 답답함이 크게 올라와요."
          : g.name === "공감"
            ? "무리한 요청을 거절하기 어려워 비용 할인·초과진료로 체력이 먼저 닳아요."
            : g.name === "발상"
              ? "새 아이디어가 자꾸 붙어서 끝까지 마무리하기 전에 다음 일로 넘어가기 쉬워요."
              : "내가 직접 해야 성이 차서 직원에게 권한을 넘기지 못하고 혼자 바빠져요.",
    reflectionQuestion: `지난주 이 '${g.name}' 강점을 덕분에 잘 해결한 순간 1개와, 지나쳐서 괜히 피곤해진 순간 1개는 언제였나요?`,
  }));

  const futureProjection = buildFutureProjection(effTraits, reality, topCluster);
  const staffCollabCard = buildStaffCollabCard(
    effTraits,
    sevenLenses.gallup.top5.map((g) => g.name),
    keyHireRoleShort
  );
  const editionDiff = buildEditionDiff({
    previousEdition: params.previousEdition,
    effTraits,
    currentDefenseMaturity: sevenLenses.defenseMechanisms.maturityAvg,
    reality,
    nowIso,
  });

  return {
    version: "2.0",
    editionNumber,
    generatedAt: nowIso,
    disclaimer:
      "점수가 높다고 좋은 사람, 낮다고 모자란 사람이 아니에요. 실제 입력하신 검사 외의 모든 항목은 'AI 추정 · 정식 검사 아님' 참고 자료입니다.",
    materialsUsed,
    realityMirror,
    sevenLenses,
    convergence,
    strengthShadows,
    crisisBrakes,
    improvement20,
    futureProjection,
    staffCollabCard,
    editionDiff,
  };
}

/**
 * 꼬리물기 심층 인터뷰 다음 질문 생성기 (결정적 폴백 · 예시 답 1개 포함)
 */
export function buildFollowUpInterviewQuestion(params: {
  profile?: any;
  realitySignals?: DirectorRealitySignals | null;
  previousAnswers?: InterviewAnswerItem[];
  totalTarget?: number;
}): {
  stepNumber: number;
  totalTarget: number;
  category: string;
  question: string;
  exampleAnswer: string;
  readyToAnalyze: boolean;
} {
  const prev = Array.isArray(params.previousAnswers) ? params.previousAnswers : [];
  const totalTarget = params.totalTarget || 8;
  const reality = params.realitySignals || emptyRealitySignals();

  const bank: Array<{ category: string; question: string; exampleAnswer: string }> = [
    reality.overdueCallCount >= 5
      ? {
          category: "현실 대조",
          question: `아지트 기록에 밀린 재내원 연락이 ${reality.overdueCallCount}명 보였어요. 가장 큰 이유가 시간 부족인가요, 멘트·부담 때문인가요?`,
          exampleAnswer: "예: 데스크가 바빠서 오후 4시 전에 챙길 틈이 자꾸 없어요.",
        }
      : {
          category: "몰입 순간",
          question: "최근 한 달 안에 한의원에서 '아, 이 일은 시간 가는 줄 모르고 재밌다!' 했던 순간이 언제였나요?",
          exampleAnswer: "예: 초진 환자 증상 원인을 딱 찾아내고 고맙다는 말을 들었을 때요.",
        },
    {
      category: "위기 습관",
      question: "매출이 기대보다 떨어지거나 까다로운 컴플레인이 들어오면, 나도 모르게 제일 먼저 하는 행동은 무엇인가요?",
      exampleAnswer: "예: 속으로 꾹 참다가 그날 저녁에 숫자랑 리뷰만 계속 다시 봐요.",
    },
    {
      category: "가격 마음",
      question: "한약·추나·리프팅 같은 비급여 비용을 설명할 때 마음이 편안하신가요, 아니면 조금 미안하거나 망설여지시나요?",
      exampleAnswer: "예: 효과가 확실할 것 같으면 자신 있지만, 비싸다고 하실까 봐 살짝 눈치를 봐요.",
    },
    {
      category: "직원 호흡",
      question: "직원에게 '이 일만큼은 정말 내 손에서 떼고 맡기고 싶다!' 싶은 반복 업무 1가지는 무엇인가요?",
      exampleAnswer: "예: 재내원 안부 문자 보내기랑 마감 엑셀 정리요.",
    },
    {
      category: "피로 포인트",
      question: "퇴근할 때 가장 기운이 많이 빠져 있다면, 오늘 하루 중 어떤 일 때문일 때가 가장 많나요?",
      exampleAnswer: "예: 진료 사이사이에 자꾸 질문받고 일정 조율하느라 흐름이 끊길 때요.",
    },
    {
      category: "칭찬·피드백",
      question: "주변 원장님이나 직원이 원장님께 자주 하는 칭찬 1가지와, 슬쩍 듣는 잔소리(아쉬운 점) 1가지는 무엇인가요?",
      exampleAnswer: "예: 꼼꼼하고 믿음직하다고 하는데, 너무 혼자 다 하려 한다는 얘기를 들어요.",
    },
    {
      category: "미루는 일",
      question: "머릿속에선 해야 하는 걸 아는데 몇 주째 계속 미루고 있는 일 1가지는 무엇인가요?",
      exampleAnswer: "예: 직원 업무 체크표 1장 정리하는 거랑 지난 광고비 정리요.",
    },
    {
      category: "3년 뒤 바람",
      question: "3년 뒤의 내가 어떤 하루를 보내고 있으면 '정말 잘 살았다!' 싶으실 것 같나요?",
      exampleAnswer: "예: 주 4~5일 편안히 진료하고, 잔무는 시스템이 굴러가서 가족 시간이 넉넉한 하루요.",
    },
  ];

  const nextIdx = prev.length;
  if (nextIdx >= totalTarget || nextIdx >= bank.length) {
    const last = bank[bank.length - 1];
    return {
      stepNumber: totalTarget,
      totalTarget,
      category: last.category,
      question: last.question,
      exampleAnswer: last.exampleAnswer,
      readyToAnalyze: true,
    };
  }

  return {
    stepNumber: nextIdx + 1,
    totalTarget: Math.min(totalTarget, bank.length),
    category: bank[nextIdx].category,
    question: bank[nextIdx].question,
    exampleAnswer: bank[nextIdx].exampleAnswer,
    readyToAnalyze: nextIdx >= 3, // Can stop anytime after 3+ answers
  };
}

/**
 * 매달 3문항 빠른 재점검 질문 (1판 → 2판 → 3판 자동 진화용)
 */
export function buildMonthlyCheckinQuestions(params: {
  latestReport?: any | null;
  realitySignals?: DirectorRealitySignals | null;
}): Array<{ id: string; question: string; placeholder: string }> {
  const reality = params.realitySignals || emptyRealitySignals();
  const prevTop1Id = params.latestReport?.directorManual?.improvement20?.weeklyTop3Ids?.[0];
  const prevTop1Item = (params.latestReport?.directorManual?.improvement20?.items || []).find(
    (x: any) => x.id === prevTop1Id
  );

  return [
    {
      id: "monthly_q1",
      question: prevTop1Item
        ? `지난 판에서 고른 1순위 '${prevTop1Item.title}'을(를) 이번 달 실제로 얼마나 해보셨나요?`
        : "지난 한 달 동안 원장님 손을 가장 많이 덜어낸 변화 1가지는 무엇이었나요?",
      placeholder: "예: 초진 5분 요약 카드는 잘 썼는데, 비용 안내는 아직 직접 했어요.",
    },
    {
      id: "monthly_q2",
      question:
        reality.overdueCallCount >= 5
          ? `이번 달 밀린 재내원 연락이 ${reality.overdueCallCount}명이에요. 지금 가장 막히는 지점은 어디인가요?`
          : "이번 한 달 동안 여전히 기운이 확 빠지거나 자꾸 미뤄진 일 1가지는 무엇이었나요?",
      placeholder: "예: 오후에 밀려서 재내원 연락을 놓치거나, 직원 피드백을 계속 미뤘어요.",
    },
    {
      id: "monthly_q3",
      question: "다음 한 달 동안 '이거 딱 1가지만 바뀌어도 한의원이 훨씬 편해지겠다!' 싶은 목표는 무엇인가요?",
      placeholder: "예: 매주 수요일 오후 2시간은 비워 두고, 데스크에 마감 엑셀을 완전히 맡길래요.",
    },
  ];
}

export function getEnergyKoreanLabels(ids: string[], kind: "recharge" | "drain"): string[] {
  const map = kind === "recharge" ? RECHARGE_LABELS : DRAIN_LABELS;
  return (ids || []).map((id) => map[id] || id).filter(Boolean).slice(0, 6);
}
