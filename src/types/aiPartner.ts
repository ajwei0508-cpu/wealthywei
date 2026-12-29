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

export interface CareerFinderDnaLink {
  linked: boolean;
  reportId?: string;
  savedAt?: string;
  editionNumber?: number;
  archetypeTitle: string;
  executiveSummary: string;
  keyHireRole: string;
  keyHireWhy: string;
  delegationScope: string;
  energyRechargers: string[];
  energyDrains: string[];
  topCluster?: string;
  topDefenseTrap?: string;
  realityGapHighlight?: string;
  weeklyTop3?: string[];
  trajectorySignal?: string;
  brainMemory: string[];
}

export interface ApplicantResumeDetail {
  summary?: string;
  careerHistory?: string[];
  education?: string;
  qualifications?: string[];
  skills?: string[];
  selfIntroSummary?: string;
}

export interface ApplicantAnalysisItem {
  id: string;
  maskedName: string;
  jobTitle: string;
  careerSummary: string;
  desiredSalary: string;
  desiredRegion: string;
  applicantArea?: string;
  regionMatch: "일치" | "확인필요" | "불일치";
  distanceLabel?: string;
  distanceDelta?: number;
  photoStatus?: "present" | "missing" | "unknown";
  photoDelta?: number;
  directorFitComment?: string;
  grade: "A" | "B" | "C";
  fitScore: number;
  strengths: string[];
  cautions: string[];
  interviewQuestions: string[];
  analyzedAt: string;
  sourceFileName?: string;
  sourceFileType?: "pdf" | "image" | "excel" | "text";
  attachmentId?: string;
  attachmentMime?: string;
  resumeDetail?: ApplicantResumeDetail;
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
    loyalRegularTotal: number;
    loyalRegularDropoffCount: number;
    newPatient30dCount: number;
    upcomingBirthdayCount: number;
    familyHouseholdPatients: number;
    ageGroups: LabelCountItem[];
    genderSplit: { male: number; female: number };
    insuranceSplit: LabelCountItem[];
    topDistricts: LabelCountItem[];
    distantPatientsCount: number;
    topDistantAreas: LabelCountItem[];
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
    revenuePerPatient: number;
  };
  firstVisit: {
    totalRows: number;
    secondVisitRatePct: number | null;
    thirdVisitRatePct: number | null;
    topRoutes: LabelCountItem[];
  };
  staff: {
    activeStaffCount: number;
    trainedStaffCount: number;
    totalVideosCompleted: number;
    untrainedStaffCount: number;
  };
  expenses: {
    hasCardData: boolean;
    latestMonth: string | null;
    latestMonthTotal: number;
    prevMonth: string | null;
    prevMonthTotal: number;
    momChangePct: number | null;
    topCategories: LabelCountItem[];
    totalTransactions: number;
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
  delegationOneLiner?: string;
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

export type SmsDraftFilter =
  | "vip"
  | "planned"
  | "vip_or_planned"
  | "loyal_regular"
  | "upcoming_birthday"
  | "first_visit"
  | "stage4"
  | "stage7"
  | "stage8plus"
  | "all_uncontacted";

export interface SmsApprovalRecipient {
  patient_id: string;
  chart_no: string;
  patient_name: string;
  phone_masked: string;
  has_valid_phone: boolean;
  stage: string;
  badges: string[];
  text: string;
  bytes: number;
  msg_type: "SMS" | "LMS";
  estimated_cost_krw: number;
  included: boolean;
}

export interface SmsApprovalBatch {
  id: string;
  title: string;
  filter: SmsDraftFilter;
  reason: string;
  status: "pending" | "sent" | "dry_run" | "rejected";
  createdAt: string;
  actedAt?: string;
  recipients: SmsApprovalRecipient[];
  totalEstimatedCostKrw: number;
  resultSummary?: string;
}

export interface MorningAlertConfig {
  enabled: boolean;
  sendHourKst: number;
  recipientPhone: string;
  skipClosedDays: boolean;
  closedDaysOfWeek: number[];
  lastSentDateKst: string | null;
  lastSentAt: string | null;
  lastStatus: "SENT" | "DRY_RUN" | "FAILED" | "SKIPPED" | null;
  lastPreview: string | null;
  lastError?: string | null;
}

export interface PartnerChatMessage {
  id: string;
  role: "assistant" | "user";
  content: string;
  createdAt: string;
  modelUsed?: "fast" | "deep" | "rule";
  createdMissionIds?: string[];
  createdApprovalBatchId?: string;
}

export interface SelfCheckItem {
  id: string;
  label: string;
  ok: boolean;
  detail: string;
}

export interface SelfCheckReport {
  checkedAt: string;
  allPassed: boolean;
  scorePct: number;
  checks: SelfCheckItem[];
}

export interface DailyManagementInsight {
  dateKst: string;
  authority: string;
  framework: string;
  title: string;
  summary: string;
  clinicApplication: string;
  actionStep: string;
  updatedAt: string;
}

export type PartnerVoiceCategory = "아지트 공식";

export type PartnerVoicePresetId = "azit_signature";

export type PartnerVoiceEngine = "gemini_tts";

export type PartnerAvatarAuraColor =
  | "emerald"
  | "amber"
  | "sky"
  | "rose"
  | "violet"
  | "sunset";

export interface PartnerAvatarConfig {
  imageUrl?: string;
  videoUrl?: string;
  listeningVideoUrl?: string;
  thinkingVideoUrl?: string;
  speakingVideoUrl?: string;
  auraColor: PartnerAvatarAuraColor;
}

export interface PartnerCharacterConfig {
  name: string;
  voicePresetId: PartnerVoicePresetId;
  voiceEngine: PartnerVoiceEngine;
  autoSpeakInVoiceMode: boolean;
  applySpeechStyle: boolean;
  avatar: PartnerAvatarConfig;
  updatedAt: string;
}

export interface PartnerSideChat {
  id: string;
  title: string;
  messages: PartnerChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export type AgentTeamId =
  | "cards_finance"
  | "career_leadership"
  | "hr_hiring"
  | "barun_consulting"
  | "first_visit"
  | "happycall_retention"
  | "emr_analytics"
  | "barun_marketing"
  | "barun_opening"
  | "barun_treatment"
  | "barun_prescription"
  | "barun_lifting"
  | "patent_ip";

export type AgentTeamCategoryGroup = "base" | "consulting" | "course";

export type AgentEvolutionCategory =
  | "system_issue"
  | "user_pain"
  | "management_idea";

export interface AgentCitation {
  title: string;
  url: string;
}

export interface AgentKnowledgeEntry {
  id: string;
  learnedAt: string;
  dateKst: string;
  querySummary: string;
  title: string;
  keyFinding: string;
  clinicApplication: string;
  citations: AgentCitation[];
  groundedByWeb: boolean;
}

export interface AgentEvolutionProposal {
  id: string;
  teamId: AgentTeamId;
  createdAt: string;
  category: AgentEvolutionCategory;
  title: string;
  problemDetected: string;
  userFriction: string;
  proposedDesign: string;
  expectedImpact: string;
  status: "proposed" | "adopted" | "dismissed";
  adoptedMissionId?: string;
}

export interface AgentTeamBriefing {
  generatedAt: string;
  statusLevel: "양호" | "주의" | "긴급";
  headline: string;
  summary: string;
  recommendedAction: string;
  modelUsed: "deep" | "fast" | "rule";
}

export interface AgentTeamRecord {
  teamId: AgentTeamId;
  hired: boolean;
  hiredAt?: string;
  customRules: string;
  evolutionCount: number;
  lastLearnedAt?: string;
  lastBriefing?: AgentTeamBriefing;
  knowledgeEntries: AgentKnowledgeEntry[];
  proposals: AgentEvolutionProposal[];
}

export interface ExecutiveCouncilStatement {
  teamId: AgentTeamId;
  teamName: string;
  roleTitle: string;
  opinion: string;
  keyAction: string;
}

export interface ExecutiveCouncilLog {
  id: string;
  createdAt: string;
  topic: string;
  participantTeamIds: AgentTeamId[];
  statements: ExecutiveCouncilStatement[];
  azitConclusion: string;
  modelUsed: "deep" | "fast";
}

export interface AiPartnerStoreData {
  clinicEmail: string;
  character: PartnerCharacterConfig;
  personality: DirectorPersonalityProfile | null;
  careerDna: CareerFinderDnaLink | null;
  issues: TrackedIssue[];
  missions: ClinicMission[];
  messages: PartnerChatMessage[];
  sideChats?: PartnerSideChat[];
  approvalQueue: SmsApprovalBatch[];
  applicants: ApplicantAnalysisItem[];
  agentTeams?: Record<string, AgentTeamRecord>;
  councilLogs?: ExecutiveCouncilLog[];
  morningAlert: MorningAlertConfig;
  lastSelfCheck: SelfCheckReport | null;
  dailyInsight: DailyManagementInsight | null;
  lastProactiveScanAt: string | null;
  lastProactiveScanDateKst: string | null;
  lastSnapshot: ClinicLiveSnapshot | null;
  updatedAt: string;
}
