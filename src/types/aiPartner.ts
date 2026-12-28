export type DirectorPrimaryGoal =
  | "new_patients"
  | "retention"
  | "non_covered"
  | "staff_automation";

export type DirectorManagementStyle =
  | "hands_on"
  | "delegator"
  | "system_builder";

export type DirectorFeedbackStyle =
  | "direct_numbers"
  | "warm_coaching"
  | "short_checklist";

export type ClinicStage =
  | "early"
  | "growing"
  | "stable"
  | "plateau";

export type DirectorPainPoint =
  | "dropoff"
  | "closing"
  | "staff_execution"
  | "marketing"
  | "director_fatigue";

export type ClinicTeamSize = "solo" | "small" | "medium" | "large";

export interface DirectorPersonalityAnswers {
  primaryGoal: DirectorPrimaryGoal;
  managementStyle: DirectorManagementStyle;
  feedbackStyle: DirectorFeedbackStyle;
  clinicStage: ClinicStage;
  painPoint: DirectorPainPoint;
  teamSize: ClinicTeamSize;
}

export type DirectorArchetype =
  | "공격적 성장형"
  | "내실·재진 집중형"
  | "진료 장인·위임형"
  | "시스템·팀 빌딩형";

export interface DirectorPersonalityProfile {
  completed: boolean;
  archetype: DirectorArchetype;
  archetypeSummary: string;
  coachingGuide: string;
  answers: DirectorPersonalityAnswers;
  traits: {
    growthDrive: number;
    retentionFocus: number;
    delegationLevel: number;
    clinicalFocus: number;
  };
  updatedAt: string;
}

export interface LabelCountItem {
  label: string;
  count: number;
}

export interface ClinicLiveSnapshot {
  generatedAt: string;
  hasAnyChartData: boolean;
  dataSources: {
    happycall: boolean;
    okchartProfiles: boolean;
    clinicMetrics: boolean;
    firstVisit: boolean;
  };
  happycall: {
    totalPatients: number;
    totalProfiles: number;
    goldenTimeTotal: number;
    stage4Count: number;
    stage7Count: number;
    stage8PlusCount: number;
    uncontactedCount: number;
    vipDropoffCount: number;
    plannedTreatmentDropoffCount: number;
    firstVisitOnlyDropoffCount: number;
    topPlannedTreatments: LabelCountItem[];
    topDoctors: LabelCountItem[];
    topVisitRoutes: LabelCountItem[];
    activeReservationsCount: number;
    daysSinceLastSync: number | null;
    lastSyncAt: string | null;
  };
  revenue: {
    latestMonth: string | null;
    totalRevenue: number;
    nonCoveredRevenue: number;
    nonCoveredRatioPct: number;
    totalPatients: number;
    newPatients: number;
    prevMonth: string | null;
    prevTotalRevenue: number;
    momChangePct: number | null;
    monthsCount: number;
  };
  firstVisit: {
    totalRows: number;
    secondVisitRatePct: number | null;
    thirdVisitRatePct: number | null;
    topRoutes: LabelCountItem[];
  };
  staff: {
    activeStaffCount: number;
  };
}

export type IssueCategory =
  | "이탈방지"
  | "매출·비급여"
  | "초진·마케팅"
  | "직원·운영"
  | "데이터연동";

export type IssueSeverity = "긴급" | "주의" | "개선";
export type IssueStatus = "open" | "in_progress" | "resolved" | "snoozed";

export interface TrackedIssue {
  id: string;
  ruleKey?: string;
  title: string;
  category: IssueCategory;
  severity: IssueSeverity;
  evidence: string;
  proposedSolution: string;
  actionLink?: string;
  actionLabel?: string;
  status: IssueStatus;
  firstDetectedAt: string;
  lastMentionedAt: string;
  mentionCount: number;
  resolvedAt?: string;
  resolutionNote?: string;
}

export type MissionTarget = "진료" | "직원" | "원장경영";
export type MissionStatus = "pending" | "in_progress" | "completed" | "skipped";

export interface ClinicMission {
  id: string;
  target: MissionTarget;
  title: string;
  description: string;
  expectedImpact: string;
  linkedIssueId?: string;
  status: MissionStatus;
  dueLabel: string;
  createdAt: string;
  completedAt?: string;
}

export interface PartnerChatMessage {
  id: string;
  role: "assistant" | "user";
  content: string;
  createdAt: string;
  modelUsed?: "fast" | "deep" | "rule";
  createdMissionIds?: string[];
}

export interface AiPartnerStoreData {
  clinicEmail: string;
  personality: DirectorPersonalityProfile | null;
  issues: TrackedIssue[];
  missions: ClinicMission[];
  messages: PartnerChatMessage[];
  lastProactiveScanAt: string | null;
  lastProactiveScanDateKst: string | null;
  lastSnapshot: ClinicLiveSnapshot | null;
  updatedAt: string;
}
