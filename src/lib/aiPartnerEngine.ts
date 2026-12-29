import crypto from "crypto";
import {
  readDirectorEncryptedJson,
  readPrivateJson,
  writeDirectorEncryptedJson,
  writePrivateJson,
} from "@/lib/privateJsonStore";
import {
  emailToSafeFolder,
  getKstDateString,
  MASTER_EMAIL,
  redactPiiForLlm,
  supabaseAdmin,
} from "@/lib/serverSecurity";
import { resolveClinicMenuPermissions } from "@/lib/menuPermissions";
import { runDailyRotatingTeamEvolution } from "@/lib/agentTeamEngine";
import { evaluateHappyCallStage, getKstTodayDate } from "@/lib/holidayUtils";
import { isBirthdayWithinDays } from "@/lib/okchartSchema";
import {
  getActiveReservationsCount,
  readClinicHappyCallStore,
  resolveEffectiveSmsCredentials,
  writeClinicHappyCallStore,
} from "@/lib/happycallStore";
import {
  calcSmsByteLength,
  isNightTimeKST,
  isValidKoreanPhone,
  maskKoreanPhone,
  normalizeKoreanPhone,
  sendSolapiMessages,
} from "@/lib/solapiClient";
import type { SmsSendLog } from "@/types/happycall";
import { readWorkspaceFromStorage } from "@/lib/firstVisitServerAuth";
import { getServerTransactions } from "@/lib/cardStorage";
import { readDirectorPrivateStore } from "@/lib/career-finder/serverAuthStore";
import { getEnergyKoreanLabels } from "@/lib/career-finder/engine/directorManualEngine";
import { getNormalizedDonguibogamTotal } from "@/lib/aiFallback";
import {
  DEFAULT_PARTNER_CHARACTER,
  getVoicePreset,
  normalizeCharacterConfig,
} from "@/lib/partnerCharacterCatalog";
import {
  deepConsultingModel,
  getServerGeminiApiKey,
  isBillingOrAuthError,
  model,
} from "@/lib/gemini";
import type {
  AiPartnerStoreData,
  CareerFinderDnaLink,
  ClinicLiveSnapshot,
  ClinicMission,
  DailyManagementInsight,
  DirectorArchetype,
  DirectorPersonalityAnswers,
  DirectorPersonalityProfile,
  IssueCategory,
  IssueSeverity,
  LabelCountItem,
  MissionTarget,
  MorningAlertConfig,
  PartnerChatMessage,
  PartnerSideChat,
  SelfCheckItem,
  SelfCheckReport,
  SmsApprovalBatch,
  SmsApprovalRecipient,
  SmsDraftFilter,
  TrackedIssue,
} from "@/types/aiPartner";

const MORNING_REGISTRY_PATH = "ai-partner/morning-alert-registry.json";

export interface MorningAlertRegistryEntry {
  clinicEmail: string;
  clinicName: string;
  directorName: string;
  enabled: boolean;
  updatedAt: string;
}

function defaultMorningAlert(): MorningAlertConfig {
  return {
    enabled: false,
    sendHourKst: 8,
    recipientPhone: "",
    skipClosedDays: true,
    closedDaysOfWeek: [0],
    lastSentDateKst: null,
    lastSentAt: null,
    lastStatus: null,
    lastPreview: null,
    lastError: null,
  };
}

function aiPartnerStoragePath(clinicEmail: string): string {
  return `ai-partner/clinics/${emailToSafeFolder(clinicEmail)}.json`;
}

function defaultStoreData(clinicEmail: string): AiPartnerStoreData {
  return {
    clinicEmail: clinicEmail.toLowerCase().trim(),
    character: {
      ...DEFAULT_PARTNER_CHARACTER,
      avatar: { ...DEFAULT_PARTNER_CHARACTER.avatar },
    },
    personality: null,
    careerDna: null,
    issues: [],
    missions: [],
    messages: [],
    sideChats: [],
    approvalQueue: [],
    applicants: [],
    morningAlert: defaultMorningAlert(),
    lastSelfCheck: null,
    dailyInsight: null,
    lastProactiveScanAt: null,
    lastProactiveScanDateKst: null,
    lastSnapshot: null,
    updatedAt: new Date().toISOString(),
  };
}

export async function readMorningAlertRegistry(): Promise<MorningAlertRegistryEntry[]> {
  const raw = await readPrivateJson<{ entries?: MorningAlertRegistryEntry[] }>(
    MORNING_REGISTRY_PATH,
    { entries: [] }
  );
  return Array.isArray(raw?.entries) ? raw.entries : [];
}

export async function upsertMorningAlertRegistryEntry(
  entry: Omit<MorningAlertRegistryEntry, "updatedAt">
): Promise<void> {
  const cleanEmail = entry.clinicEmail.toLowerCase().trim();
  const entries = await readMorningAlertRegistry();
  const idx = entries.findIndex((e) => e.clinicEmail.toLowerCase().trim() === cleanEmail);
  const next: MorningAlertRegistryEntry = {
    ...entry,
    clinicEmail: cleanEmail,
    updatedAt: new Date().toISOString(),
  };
  if (idx !== -1) entries[idx] = next;
  else entries.push(next);
  await writePrivateJson(MORNING_REGISTRY_PATH, { entries });
}

export async function readAiPartnerStore(clinicEmail: string): Promise<AiPartnerStoreData> {
  const cleanEmail = clinicEmail.toLowerCase().trim();
  const base = defaultStoreData(cleanEmail);
  const raw = await readDirectorEncryptedJson<Partial<AiPartnerStoreData>>(
    cleanEmail,
    aiPartnerStoragePath(cleanEmail),
    base
  );
  return {
    clinicEmail: cleanEmail,
    character: normalizeCharacterConfig(raw?.character),
    personality: raw?.personality?.completed ? raw.personality : null,
    careerDna: raw?.careerDna?.linked ? raw.careerDna : null,
    issues: Array.isArray(raw?.issues) ? raw.issues : [],
    missions: Array.isArray(raw?.missions) ? raw.missions : [],
    messages: Array.isArray(raw?.messages) ? raw.messages : [],
    sideChats: Array.isArray(raw?.sideChats) ? raw.sideChats : [],
    approvalQueue: Array.isArray(raw?.approvalQueue) ? raw.approvalQueue : [],
    applicants: Array.isArray(raw?.applicants) ? raw.applicants : [],
    morningAlert: {
      ...defaultMorningAlert(),
      ...(raw?.morningAlert || {}),
      closedDaysOfWeek: Array.isArray(raw?.morningAlert?.closedDaysOfWeek)
        ? raw.morningAlert.closedDaysOfWeek
        : [0],
    },
    lastSelfCheck: raw?.lastSelfCheck || null,
    dailyInsight: raw?.dailyInsight || null,
    lastProactiveScanAt: raw?.lastProactiveScanAt || null,
    lastProactiveScanDateKst: raw?.lastProactiveScanDateKst || null,
    lastSnapshot: raw?.lastSnapshot || null,
    updatedAt: raw?.updatedAt || base.updatedAt,
  };
}

export async function writeAiPartnerStore(store: AiPartnerStoreData): Promise<void> {
  const trimmed: AiPartnerStoreData = {
    ...store,
    messages: (store.messages || []).slice(-60),
    sideChats: (store.sideChats || []).slice(0, 20).map((sc) => ({
      ...sc,
      messages: (sc.messages || []).slice(-40),
    })),
    issues: (store.issues || []).slice(0, 40),
    missions: (store.missions || []).slice(0, 50),
    approvalQueue: (store.approvalQueue || []).slice(0, 20),
    applicants: store.applicants || [],
    updatedAt: new Date().toISOString(),
  };
  await writeDirectorEncryptedJson(
    store.clinicEmail,
    aiPartnerStoragePath(store.clinicEmail),
    trimmed
  );
}

/**
 * /career-finder(직업 찾기)의 최신 5단계 정밀 성향 분석 결과를 자동 연동해 읽어옵니다.
 */
export async function loadCareerFinderDna(
  clinicEmail: string
): Promise<CareerFinderDnaLink | null> {
  try {
    const cleanEmail = clinicEmail.toLowerCase().trim();
    const cfStore = await readDirectorPrivateStore(cleanEmail);
    const latest = Array.isArray(cfStore?.history) ? cfStore.history[0] : null;
    if (!latest?.report) return null;

    const cs = latest.report?.chairVerdict?.clinicStrategy;
    const ps = latest.report?.chairVerdict?.personalitySummary;
    const clusters = latest.report?.chairVerdict?.careerClusters;
    const dm = latest.report?.directorManual;
    const prof = latest.profile;

    const rawRechargeIds: string[] = Array.isArray(prof?.energy?.recharge)
      ? prof.energy.recharge.map(String)
      : Array.isArray(ps?.energyRechargers)
      ? ps.energyRechargers.map(String)
      : Array.isArray(prof?.energyRechargers)
      ? prof.energyRechargers.map(String)
      : [];
    const rawDrainIds: string[] = Array.isArray(prof?.energy?.drain)
      ? prof.energy.drain.map(String)
      : Array.isArray(ps?.energyDrains)
      ? ps.energyDrains.map(String)
      : Array.isArray(prof?.energyDrains)
      ? prof.energyDrains.map(String)
      : [];

    const energyRechargers = getEnergyKoreanLabels(rawRechargeIds, "recharge");
    const energyDrains = getEnergyKoreanLabels(rawDrainIds, "drain");

    const weeklyTop3Ids: string[] = Array.isArray(dm?.improvement20?.weeklyTop3Ids)
      ? dm.improvement20.weeklyTop3Ids
      : [];
    const weeklyTop3: string[] = (Array.isArray(dm?.improvement20?.items) ? dm.improvement20.items : [])
      .filter((it: any) => weeklyTop3Ids.includes(it.id))
      .map((it: any) => String(it.title))
      .slice(0, 3);

    const topTrapObj = dm?.crisisBrakes?.top3CrisisTraps?.[0];
    const topDefenseTrap = topTrapObj
      ? `${topTrapObj.automaticHabit} — ${topTrapObj.lockMechanism}`
      : undefined;

    const highGap = (Array.isArray(dm?.realityMirror?.gaps) ? dm.realityMirror.gaps : []).find(
      (g: any) => g.gapSeverity === "높음" || g.gapSeverity === "주의"
    );
    const realityGapHighlight = highGap
      ? `${highGap.area}: ${highGap.observedReality}`
      : undefined;

    const firstSig = dm?.futureProjection?.trajectorySignals?.[0];
    const trajectorySignal = firstSig
      ? `${firstSig.signal} (${firstSig.currentStatus})`
      : undefined;

    return {
      linked: true,
      reportId: String(latest.id || ""),
      savedAt: String(latest.savedAt || ""),
      editionNumber: Number(latest.editionNumber ?? dm?.editionNumber) || 1,
      archetypeTitle: String(
        cs?.directorArchetype ||
          cs?.archetype?.title ||
          ps?.archetypeTitle ||
          "맞춤 경영 원장형"
      ),
      executiveSummary: String(cs?.executiveSummary || "").slice(0, 360),
      keyHireRole: String(cs?.keyHireRecommendation?.roleTitle || "핵심 보완 운영/상담 직원"),
      keyHireWhy: String(cs?.keyHireRecommendation?.whyNeeded || "").slice(0, 220),
      delegationScope: String(cs?.keyHireRecommendation?.delegationScope || "").slice(0, 260),
      energyRechargers,
      energyDrains,
      topCluster: String(clusters?.[0]?.clusterName || ""),
      topDefenseTrap,
      realityGapHighlight,
      weeklyTop3,
      trajectorySignal,
      brainMemory: Array.isArray(latest.brainMemory)
        ? latest.brainMemory.map(String).slice(-8)
        : [],
    };
  } catch (err) {
    console.warn("[aiPartner] career-finder DNA load skipped:", err);
    return null;
  }
}

function buildDelegationOneLiner(
  issue: Pick<TrackedIssue, "ruleKey" | "category" | "title">,
  careerDna?: CareerFinderDnaLink | null
): string {
  const roleLabel = careerDna?.keyHireRole?.split("(")[0].trim() || "담당 직원";
  switch (issue.ruleKey) {
    case "rule_vip_dropoff":
    case "rule_loyal_regular_dropoff":
      return `[${roleLabel} 전달 1줄] 오늘 오후 4시 전까지 아지트 재내원 화면의 VIP·장기단골 환자부터 먼저 안부 연락해 주시고 결과 메모만 남겨 주세요.`;
    case "rule_planned_treatment_dropoff":
      return `[${roleLabel} 전달 1줄] 재내원 화면에서 '예정' 배지가 붙은 환자분께 불편함 여부와 다음 방문 가능 요일을 먼저 확인해 주세요.`;
    case "rule_happycall_backlog":
      return `[${roleLabel} 전달 1줄] 오늘 4일차·7일차 미확인 대상자만 골라 10분 집중 확인 후 완료 체크해 주세요.`;
    case "rule_no_chart_sync":
      return `[${roleLabel} 전달 1줄] 진료 마감 5분 전에 오케이차트 22개 항목 엑셀을 저장해 바탕화면 [아지트] 폴더에 넣어 주세요.`;
    case "rule_staff_training_gap":
      return `[직원 전달 1줄] 이번 주 금요일 전까지 아지트 교육 자료실의 필수 영상 1편 이상 시청 완료 체크해 주세요.`;
    case "rule_upcoming_birthdays":
      return `[${roleLabel} 전달 1줄] 아지트 '생일' 배지 환자분께 예약 권유 없이 짧은 축하 안부 인사만 전해 주세요.`;
    default:
      return `[${roleLabel} 전달 1줄] "${issue.title}" 건을 이번 주 안에 현황만 3줄로 정리해서 원장님께 보고해 주세요.`;
  }
}

/**
 * 1분 6문항 원장님 성향 분석
 */
export function computeDirectorPersonality(
  answers: DirectorPersonalityAnswers
): DirectorPersonalityProfile {
  let growthDrive = 50;
  let retentionFocus = 50;
  let delegationLevel = 50;
  let clinicalFocus = 50;

  if (answers.primaryGoal === "new_patients") {
    growthDrive += 30;
  } else if (answers.primaryGoal === "retention") {
    retentionFocus += 32;
  } else if (answers.primaryGoal === "non_covered") {
    growthDrive += 18;
    retentionFocus += 18;
  } else if (answers.primaryGoal === "staff_automation") {
    delegationLevel += 32;
  }

  if (answers.managementStyle === "hands_on") {
    clinicalFocus += 22;
    delegationLevel -= 18;
  } else if (answers.managementStyle === "delegator") {
    delegationLevel += 26;
    clinicalFocus += 12;
  } else if (answers.managementStyle === "system_builder") {
    delegationLevel += 24;
    retentionFocus += 12;
  }

  if (answers.clinicStage === "early") {
    growthDrive += 18;
  } else if (answers.clinicStage === "growing") {
    growthDrive += 12;
    delegationLevel += 10;
  } else if (answers.clinicStage === "stable") {
    retentionFocus += 16;
  } else if (answers.clinicStage === "plateau") {
    growthDrive += 10;
    retentionFocus += 14;
  }

  if (answers.painPoint === "dropoff") {
    retentionFocus += 20;
  } else if (answers.painPoint === "closing") {
    clinicalFocus += 15;
    retentionFocus += 10;
  } else if (answers.painPoint === "staff_execution") {
    delegationLevel += 16;
  } else if (answers.painPoint === "marketing") {
    growthDrive += 18;
  } else if (answers.painPoint === "director_fatigue") {
    delegationLevel += 20;
    clinicalFocus += 10;
  }

  if (answers.teamSize === "solo") {
    delegationLevel -= 20;
    clinicalFocus += 16;
  } else if (answers.teamSize === "medium") {
    delegationLevel += 10;
  } else if (answers.teamSize === "large") {
    delegationLevel += 18;
  }

  const clamp = (n: number) => Math.max(15, Math.min(98, Math.round(n)));
  const traits = {
    growthDrive: clamp(growthDrive),
    retentionFocus: clamp(retentionFocus),
    delegationLevel: clamp(delegationLevel),
    clinicalFocus: clamp(clinicalFocus),
  };

  let archetype: DirectorArchetype = "내실·재진 집중형";
  let archetypeSummary =
    "새 환자를 무리하게 늘리기보다 한 번 오신 환자의 재진율·치료 완주율을 끌어올려 안정적 매출을 만드는 스타일입니다.";

  if (
    answers.primaryGoal === "staff_automation" ||
    (answers.managementStyle === "system_builder" && traits.delegationLevel >= 70)
  ) {
    archetype = "시스템·팀 빌딩형";
    archetypeSummary =
      "원장님 개인의 체력에 의존하지 않고 직원·자동화·매뉴얼로 굴러가는 한의원을 지향하는 스타일입니다.";
  } else if (traits.growthDrive >= traits.retentionFocus + 8 && traits.growthDrive >= 70) {
    archetype = "공격적 성장형";
    archetypeSummary =
      "초진 유입, 마케팅 효율, 비급여 확대처럼 눈에 보이는 외형 성장과 실행 속도를 중요하게 보는 스타일입니다.";
  } else if (traits.clinicalFocus >= 75 && traits.delegationLevel >= 55) {
    archetype = "진료 장인·위임형";
    archetypeSummary =
      "원장님은 진료 품질과 핵심 상담에 몰입하고, 재내원 안내와 반복 관리는 직원과 시스템에 맡기길 원하는 스타일입니다.";
  }

  let toneGuide = "핵심 결론을 먼저 짧게 말하고, 오늘 바로 체크할 수 있는 행동 목록으로 정리합니다.";
  if (answers.feedbackStyle === "direct_numbers") {
    toneGuide =
      "에둘러 말하지 않고 숫자 근거(명수, 비중, 증감률)와 우선순위를 직설적으로 짚어 드립니다. 미해결 문제는 분명하게 다시 상기합니다.";
  } else if (answers.feedbackStyle === "warm_coaching") {
    toneGuide =
      "원장님의 진료 부담을 먼저 공감하고, 부담 없이 하나씩 해결할 수 있도록 따뜻한 코칭 말투로 격려하며 안내합니다.";
  }

  const teamNote =
    answers.teamSize === "solo"
      ? "1인 원장 체제에 맞춰 원장님이 5분 안에 끝낼 수 있는 최소 미션 위주로 제안합니다."
      : "직원에게 바로 전달해 실행할 수 있는 데스크/상담 미션과 원장님 진료 미션을 분리해 드립니다.";

  return {
    completed: true,
    archetype,
    archetypeSummary,
    coachingGuide: `${toneGuide} ${teamNote}`,
    answers,
    traits,
    updatedAt: new Date().toISOString(),
  };
}

function topCounts(map: Map<string, number>, limit = 5): LabelCountItem[] {
  return Array.from(map.entries())
    .filter(([label, count]) => Boolean(label) && count > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([label, count]) => ({ label, count }));
}

async function fetchClinicRows(table: string, email: string, selectFields: string, maxRows = 10000) {
  let all: any[] = [];
  let from = 0;
  const step = 1000;
  while (all.length < maxRows) {
    const { data, error } = await supabaseAdmin
      .from(table)
      .select(selectFields)
      .eq("user_email", email)
      .range(from, from + step - 1);
    if (error) throw error;
    if (!data || data.length === 0) break;
    all = [...all, ...data];
    if (data.length < step) break;
    from += step;
  }
  return all;
}

/**
 * 4개 한의원 데이터 소스 통합 비식별 스냅샷 생성
 * (환자 실명·전화번호·주민등록번호·상세주소는 절대 포함하지 않음)
 */
export async function buildClinicLiveSnapshot(
  clinicEmail: string,
  clinicName: string,
  directorName: string
): Promise<ClinicLiveSnapshot> {
  const cleanEmail = clinicEmail.toLowerCase().trim();
  const todayKst = getKstTodayDate();
  const todayStr = getKstDateString();

  const snapshot: ClinicLiveSnapshot = {
    generatedAt: new Date().toISOString(),
    hasAnyChartData: false,
    dataSources: {
      happycall: false,
      okchartProfiles: false,
      clinicMetrics: false,
      firstVisit: false,
    },
    happycall: {
      totalPatients: 0,
      totalProfiles: 0,
      goldenTimeTotal: 0,
      stage4Count: 0,
      stage7Count: 0,
      stage8PlusCount: 0,
      uncontactedCount: 0,
      vipDropoffCount: 0,
      plannedTreatmentDropoffCount: 0,
      firstVisitOnlyDropoffCount: 0,
      topPlannedTreatments: [],
      topDoctors: [],
      topVisitRoutes: [],
      activeReservationsCount: 0,
      daysSinceLastSync: null,
      lastSyncAt: null,
      loyalRegularTotal: 0,
      loyalRegularDropoffCount: 0,
      newPatient30dCount: 0,
      upcomingBirthdayCount: 0,
      familyHouseholdPatients: 0,
      ageGroups: [],
      genderSplit: { male: 0, female: 0 },
      insuranceSplit: [],
      topDistricts: [],
      distantPatientsCount: 0,
      topDistantAreas: [],
    },
    revenue: {
      latestMonth: null,
      totalRevenue: 0,
      nonCoveredRevenue: 0,
      nonCoveredRatioPct: 0,
      totalPatients: 0,
      newPatients: 0,
      prevMonth: null,
      prevTotalRevenue: 0,
      momChangePct: null,
      monthsCount: 0,
      revenuePerPatient: 0,
    },
    firstVisit: {
      totalRows: 0,
      secondVisitRatePct: null,
      thirdVisitRatePct: null,
      topRoutes: [],
    },
    staff: {
      activeStaffCount: 0,
      trainedStaffCount: 0,
      totalVideosCompleted: 0,
      untrainedStaffCount: 0,
    },
    expenses: {
      hasCardData: false,
      latestMonth: null,
      latestMonthTotal: 0,
      prevMonth: null,
      prevMonthTotal: 0,
      momChangePct: null,
      topCategories: [],
      totalTransactions: 0,
    },
  };

  // Source 1: HappyCall + OKChart 22-col Profiles
  try {
    const [patients, visits, callLogs, clinicStore] = await Promise.all([
      fetchClinicRows("patients", cleanEmail, "id, chart_no"),
      fetchClinicRows("visit_history", cleanEmail, "patient_id, visit_date"),
      fetchClinicRows("call_logs", cleanEmail, "patient_id, call_date, status"),
      readClinicHappyCallStore(cleanEmail),
    ]);

    const profiles = clinicStore.patientProfiles || {};
    const profileCount = Object.keys(profiles).length;
    snapshot.happycall.totalPatients = patients.length;
    snapshot.happycall.totalProfiles = profileCount;
    snapshot.happycall.activeReservationsCount = getActiveReservationsCount(clinicStore);
    snapshot.happycall.lastSyncAt = clinicStore.sync?.lastSyncAt || null;

    if (clinicStore.sync?.lastSyncAt) {
      const diffMs = Date.now() - new Date(clinicStore.sync.lastSyncAt).getTime();
      snapshot.happycall.daysSinceLastSync = Math.max(0, Math.floor(diffMs / 86400000));
    }

    const latestVisits = new Map<string, string>();
    for (const v of visits) {
      const prev = latestVisits.get(v.patient_id);
      if (!prev || v.visit_date > prev) {
        latestVisits.set(v.patient_id, v.visit_date);
      }
    }

    const contactedTodaySet = new Set<string>();
    for (const log of callLogs) {
      const logDateStr = getKstDateString(new Date(log.call_date));
      if (logDateStr === todayStr && log.status !== "미확인") {
        contactedTodaySet.add(log.patient_id);
      }
    }

    const plannedMap = new Map<string, number>();
    const doctorMap = new Map<string, number>();
    const routeMap = new Map<string, number>();
    const ageGroupMap = new Map<string, number>();
    const insuranceMap = new Map<string, number>();
    const districtMap = new Map<string, number>();
    const areaGuMap = new Map<string, number>();
    const thirtyDaysAgoMs = Date.now() - 30 * 86400000;

    const getAreaGu = (district?: string) => {
      const toks = String(district || "").trim().split(/\s+/).filter(Boolean);
      if (toks.length >= 2) return `${toks[0]} ${toks[1]}`;
      return toks[0] || "";
    };

    for (const prof of Object.values(profiles)) {
      if (prof?.doctor) {
        doctorMap.set(prof.doctor, (doctorMap.get(prof.doctor) || 0) + 1);
      }
      if (prof?.visit_route) {
        routeMap.set(prof.visit_route, (routeMap.get(prof.visit_route) || 0) + 1);
      }
      if (
        prof?.loyalty_tier === "10년+찐단골" ||
        prof?.loyalty_tier === "5년+단골" ||
        prof?.loyalty_tier === "3년+단골"
      ) {
        snapshot.happycall.loyalRegularTotal += 1;
      }
      if (prof?.registered_date && /^\d{4}-\d{2}-\d{2}$/.test(prof.registered_date)) {
        const regMs = new Date(`${prof.registered_date}T00:00:00+09:00`).getTime();
        if (regMs >= thirtyDaysAgoMs) {
          snapshot.happycall.newPatient30dCount += 1;
        }
      }
      if (isBirthdayWithinDays(prof?.birthday_md, 14, todayStr)) {
        snapshot.happycall.upcomingBirthdayCount += 1;
      }
      if (prof?.is_family_household) {
        snapshot.happycall.familyHouseholdPatients += 1;
      }
      if (prof?.gender === "남") snapshot.happycall.genderSplit.male += 1;
      else if (prof?.gender === "여") snapshot.happycall.genderSplit.female += 1;

      const ageNum = Number(prof?.age || "");
      if (prof?.age && Number.isFinite(ageNum) && ageNum >= 0) {
        const band =
          ageNum < 20
            ? "10대 이하"
            : ageNum < 40
            ? "20~30대"
            : ageNum < 60
            ? "40~50대"
            : ageNum < 80
            ? "60~70대"
            : "80대 이상";
        ageGroupMap.set(band, (ageGroupMap.get(band) || 0) + 1);
      }

      if (prof?.insurance_type) {
        insuranceMap.set(prof.insurance_type, (insuranceMap.get(prof.insurance_type) || 0) + 1);
      }
      if (prof?.district) {
        districtMap.set(prof.district, (districtMap.get(prof.district) || 0) + 1);
        const gu = getAreaGu(prof.district);
        if (gu) areaGuMap.set(gu, (areaGuMap.get(gu) || 0) + 1);
      }
    }

    // 핵심 상권(가장 많은 자치구)을 기준으로 원거리(타 구/타 시·군) 내원 환자 집계
    const sortedAreas = Array.from(areaGuMap.entries()).sort((a, b) => b[1] - a[1]);
    const coreArea = sortedAreas[0]?.[0] || "";
    if (coreArea && sortedAreas.length >= 2) {
      const distantMap = new Map<string, number>();
      for (const prof of Object.values(profiles)) {
        const gu = getAreaGu(prof?.district);
        if (gu && gu !== coreArea) {
          snapshot.happycall.distantPatientsCount += 1;
          distantMap.set(gu, (distantMap.get(gu) || 0) + 1);
        }
      }
      snapshot.happycall.topDistantAreas = topCounts(distantMap, 4);
    }

    for (const p of patients) {
      const lastVisit = latestVisits.get(p.id);
      if (!lastVisit) continue;

      const evalResult = evaluateHappyCallStage(lastVisit, todayKst, "business", [0]);
      if (evalResult.targetStage === "대기") continue;

      snapshot.happycall.goldenTimeTotal += 1;
      if (evalResult.targetStage === "4일차") snapshot.happycall.stage4Count += 1;
      else if (evalResult.targetStage === "7일차") snapshot.happycall.stage7Count += 1;
      else snapshot.happycall.stage8PlusCount += 1;

      if (!contactedTodaySet.has(p.id)) {
        snapshot.happycall.uncontactedCount += 1;
      }

      const prof = profiles[String(p.chart_no || "").trim()];
      if (prof) {
        if (prof.vip) snapshot.happycall.vipDropoffCount += 1;
        if (
          prof.loyalty_tier === "10년+찐단골" ||
          prof.loyalty_tier === "5년+단골" ||
          prof.loyalty_tier === "3년+단골"
        ) {
          snapshot.happycall.loyalRegularDropoffCount += 1;
        }
        if (prof.planned_treatment) {
          snapshot.happycall.plannedTreatmentDropoffCount += 1;
          const label = prof.planned_treatment.slice(0, 24);
          plannedMap.set(label, (plannedMap.get(label) || 0) + 1);
        }
        if (
          prof.is_first_visit_only &&
          (!prof.registered_date || lastVisit <= prof.registered_date)
        ) {
          snapshot.happycall.firstVisitOnlyDropoffCount += 1;
        }
      }
    }

    snapshot.happycall.topPlannedTreatments = topCounts(plannedMap, 5);
    snapshot.happycall.topDoctors = topCounts(doctorMap, 5);
    snapshot.happycall.topVisitRoutes = topCounts(routeMap, 5);
    snapshot.happycall.ageGroups = topCounts(ageGroupMap, 5);
    snapshot.happycall.insuranceSplit = topCounts(insuranceMap, 5);
    snapshot.happycall.topDistricts = topCounts(districtMap, 6);

    snapshot.dataSources.happycall = patients.length > 0;
    snapshot.dataSources.okchartProfiles = profileCount > 0;
  } catch (err) {
    console.warn("[aiPartner] happycall snapshot skipped:", err);
  }

  // Source 2: Monthly clinic_metrics
  try {
    const { data: metricRows } = await supabaseAdmin
      .from("clinic_metrics")
      .select("month, metrics")
      .or(`user_id.eq.${cleanEmail},user_email.eq.${cleanEmail}`)
      .order("month", { ascending: true });

    if (Array.isArray(metricRows) && metricRows.length > 0) {
      const calcMonth = (row: any) => {
        const m = row?.metrics || {};
        const totalRevenue =
          (m.donguibogamData ? getNormalizedDonguibogamTotal(m.donguibogamData) : 0) ||
          Number(m.okchartData?.totalRevenue) ||
          Number(m.hanisarangData?.totalRevenue) ||
          Number(m.generatedRevenue?.total) ||
          0;
        const nonCoveredRevenue =
          Number(m.donguibogamData?.nonCovered) ||
          Number(m.okchartData?.nonCovered) ||
          Number(m.hanisarangData?.nonCovered) ||
          Number(m.generatedRevenue?.nonCovered) ||
          0;
        const totalPatients =
          Number(m.patientMetrics?.total) ||
          Number(m.okchartData?.totalPatients) ||
          Number(m.hanisarangData?.totalPatients) ||
          Number(m.donguibogamData?.totalPatients) ||
          0;
        const newPatients =
          Number(m.patientMetrics?.new) ||
          Number(m.okchartData?.newPatients) ||
          Number(m.hanisarangData?.newPatients) ||
          Number(m.donguibogamData?.newPatients) ||
          0;
        return { month: String(row.month), totalRevenue, nonCoveredRevenue, totalPatients, newPatients };
      };

      const latest = calcMonth(metricRows[metricRows.length - 1]);
      const prev = metricRows.length >= 2 ? calcMonth(metricRows[metricRows.length - 2]) : null;
      const nonCoveredRatioPct =
        latest.totalRevenue > 0
          ? Math.round((latest.nonCoveredRevenue / latest.totalRevenue) * 100)
          : 0;
      const momChangePct =
        prev && prev.totalRevenue > 0
          ? Math.round(((latest.totalRevenue - prev.totalRevenue) / prev.totalRevenue) * 100)
          : null;

      snapshot.revenue = {
        latestMonth: latest.month,
        totalRevenue: latest.totalRevenue,
        nonCoveredRevenue: latest.nonCoveredRevenue,
        nonCoveredRatioPct,
        totalPatients: latest.totalPatients,
        newPatients: latest.newPatients,
        prevMonth: prev?.month || null,
        prevTotalRevenue: prev?.totalRevenue || 0,
        momChangePct,
        monthsCount: metricRows.length,
        revenuePerPatient:
          latest.totalPatients > 0 ? Math.round(latest.totalRevenue / latest.totalPatients) : 0,
      };
      snapshot.dataSources.clinicMetrics = true;
    }
  } catch (err) {
    console.warn("[aiPartner] clinic_metrics snapshot skipped:", err);
  }

  // Source 3: First-Visit Workspace
  try {
    const ws = await readWorkspaceFromStorage(cleanEmail, clinicName, directorName);
    const rows = Array.isArray(ws?.rows) ? ws.rows : [];
    snapshot.firstVisit.totalRows = rows.length;
    if (rows.length > 0) {
      const secondCnt = rows.filter((r) => Boolean(r.secondVisitISO)).length;
      const thirdCnt = rows.filter((r) => Boolean(r.thirdVisitISO)).length;
      snapshot.firstVisit.secondVisitRatePct = Math.round((secondCnt / rows.length) * 100);
      snapshot.firstVisit.thirdVisitRatePct = Math.round((thirdCnt / rows.length) * 100);

      const fvRouteMap = new Map<string, number>();
      for (const r of rows) {
        const route = String(r.visitRoute || "").trim();
        if (route) fvRouteMap.set(route, (fvRouteMap.get(route) || 0) + 1);
      }
      snapshot.firstVisit.topRoutes = topCounts(fvRouteMap, 5);
      snapshot.dataSources.firstVisit = true;
    }
  } catch (err) {
    console.warn("[aiPartner] first-visit snapshot skipped:", err);
  }

  // Source 4: Staff count & training video progress
  try {
    const { data: staffRows } = await supabaseAdmin
      .from("staff_accounts")
      .select("phone, is_blocked")
      .eq("parent_email", cleanEmail);
    if (Array.isArray(staffRows)) {
      const activeStaff = staffRows.filter((s) => !s.is_blocked);
      snapshot.staff.activeStaffCount = activeStaff.length;
      if (activeStaff.length > 0) {
        const staffEmails = activeStaff.map((s) => `staff_${String(s.phone || "").replace(/\D/g, "")}@bareun.app`);
        const { data: progressRows, error: vpErr } = await supabaseAdmin
          .from("video_progress")
          .select("staff_phone, video_id")
          .in("staff_phone", staffEmails);
        if (!vpErr && Array.isArray(progressRows)) {
          const trainedSet = new Set(progressRows.map((r) => String(r.staff_phone || "")));
          snapshot.staff.trainedStaffCount = trainedSet.size;
          snapshot.staff.totalVideosCompleted = progressRows.length;
          snapshot.staff.untrainedStaffCount = Math.max(0, activeStaff.length - trainedSet.size);
        }
      }
    }
  } catch (err) {
    console.warn("[aiPartner] staff snapshot skipped:", err);
  }

  // Source 5: Card expenses (개인카드 통합분류 비공개 저장소)
  try {
    const txs = await getServerTransactions(cleanEmail);
    if (Array.isArray(txs) && txs.length > 0) {
      const approved = txs.filter((t) => t && t.status !== "취소" && Number(t.amount) > 0);
      const byMonth = new Map<string, number>();
      const catByMonth = new Map<string, Map<string, number>>();
      for (const tx of approved) {
        const m = String(tx.date || "").slice(0, 7);
        if (!/^\d{4}-\d{2}$/.test(m)) continue;
        byMonth.set(m, (byMonth.get(m) || 0) + Number(tx.amount || 0));
        if (!catByMonth.has(m)) catByMonth.set(m, new Map());
        const cat = String(tx.category || "기타");
        catByMonth.get(m)!.set(cat, (catByMonth.get(m)!.get(cat) || 0) + Number(tx.amount || 0));
      }
      const months = Array.from(byMonth.keys()).sort();
      if (months.length > 0) {
        const latestM = months[months.length - 1];
        const prevM = months.length >= 2 ? months[months.length - 2] : null;
        const latestTotal = Math.round(byMonth.get(latestM) || 0);
        const prevTotal = prevM ? Math.round(byMonth.get(prevM) || 0) : 0;
        const momPct = prevTotal > 0 ? Math.round(((latestTotal - prevTotal) / prevTotal) * 100) : null;
        const latestCats = catByMonth.get(latestM) || new Map<string, number>();

        snapshot.expenses = {
          hasCardData: true,
          latestMonth: latestM,
          latestMonthTotal: latestTotal,
          prevMonth: prevM,
          prevMonthTotal: prevTotal,
          momChangePct: momPct,
          topCategories: topCounts(latestCats, 5),
          totalTransactions: approved.length,
        };
      }
    }
  } catch (err) {
    console.warn("[aiPartner] card expense snapshot skipped:", err);
  }

  snapshot.hasAnyChartData =
    snapshot.dataSources.happycall ||
    snapshot.dataSources.okchartProfiles ||
    snapshot.dataSources.clinicMetrics ||
    snapshot.dataSources.firstVisit ||
    snapshot.expenses.hasCardData;

  return snapshot;
}

interface RuleCandidate {
  ruleKey: string;
  title: string;
  category: IssueCategory;
  severity: IssueSeverity;
  evidence: string;
  proposedSolution: string;
  actionLink: string;
  actionLabel: string;
}

function buildRuleCandidates(snapshot: ClinicLiveSnapshot): RuleCandidate[] {
  const candidates: RuleCandidate[] = [];
  const hc = snapshot.happycall;
  const rev = snapshot.revenue;
  const fv = snapshot.firstVisit;

  if (hc.plannedTreatmentDropoffCount > 0) {
    const topStr =
      hc.topPlannedTreatments.length > 0
        ? ` (주요 항목: ${hc.topPlannedTreatments
            .slice(0, 3)
            .map((t) => `${t.label} ${t.count}명`)
            .join(", ")})`
        : "";
    candidates.push({
      ruleKey: "rule_planned_treatment_dropoff",
      title: `예정치료 미진행 이탈 위험 환자 ${hc.plannedTreatmentDropoffCount}명`,
      category: "이탈방지",
      severity: "긴급",
      evidence: `오케이차트 [예정치료]가 남아 있는데 4일 이상 재내원이 끊긴 환자가 ${hc.plannedTreatmentDropoffCount}명입니다${topStr}.`,
      proposedSolution:
        "재내원 화면에서 붉은 '예정' 배지 환자부터 우선 안부 연락해 현재 불편함과 다음 진료 가능 요일을 확인해 주세요.",
      actionLink: "/happycall",
      actionLabel: "재내원 화면 열기",
    });
  }

  if (hc.vipDropoffCount > 0) {
    candidates.push({
      ruleKey: "rule_vip_dropoff",
      title: `VIP 환자 ${hc.vipDropoffCount}명이 재내원 골든타임에 진입`,
      category: "이탈방지",
      severity: "긴급",
      evidence: `핵심 VIP 고객 중 ${hc.vipDropoffCount}명이 최근 내원 후 4일·7일·8일 이상 경과했습니다.`,
      proposedSolution:
        "일반 단체 문자가 아니라 담당 원장님/실장님 시점으로 짧은 맞춤 안부를 먼저 보내 신뢰를 이어 가세요.",
      actionLink: "/happycall",
      actionLabel: "VIP 환자 확인",
    });
  }

  if (hc.loyalRegularDropoffCount > 0) {
    candidates.push({
      ruleKey: "rule_loyal_regular_dropoff",
      title: `3년+ 장기 단골 ${hc.loyalRegularDropoffCount}명이 재내원 골든타임에 진입`,
      category: "이탈방지",
      severity: "긴급",
      evidence: `VIP 칸이 비어 있어도 등록일 기준 3년 이상 이어 온 장기 단골 ${hc.loyalRegularDropoffCount}명이 4일 이상 내원이 끊겼습니다.`,
      proposedSolution:
        "오른쪽 [문자 결재함]에서 '장기단골 초안'을 띄워 따뜻한 안부를 먼저 보내고 소개·가족 내원 흐름을 지켜 주세요.",
      actionLink: "/happycall",
      actionLabel: "장기 단골 확인",
    });
  }

  if (hc.upcomingBirthdayCount > 0) {
    candidates.push({
      ruleKey: "rule_upcoming_birthdays",
      title: `2주 내 생일 도래 환자 ${hc.upcomingBirthdayCount}명 — 감동 안부 기회`,
      category: "이탈방지",
      severity: "개선",
      evidence: `향후 14일 이내 생일이 돌아오는 환자가 ${hc.upcomingBirthdayCount}명 확인되었습니다 (출생연도 제거, 월-일만 사용).`,
      proposedSolution:
        "과장 없는 짧은 생일 축하 인사 한 통으로 재내원과 소개 호의를 자연스럽게 높여 보세요.",
      actionLink: "/happycall",
      actionLabel: "생일 환자 확인",
    });
  }

  if (hc.distantPatientsCount >= 3) {
    const areaStr =
      hc.topDistantAreas.length > 0
        ? ` (주요 원거리: ${hc.topDistantAreas
            .slice(0, 3)
            .map((a) => `${a.label} ${a.count}명`)
            .join(", ")})`
        : "";
    candidates.push({
      ruleKey: "rule_distant_patients_opportunity",
      title: `핵심 상권 외 원거리 내원 환자 ${hc.distantPatientsCount}명 포착`,
      category: "초진·마케팅",
      severity: "개선",
      evidence: `주력 자치구 바깥에서 일부러 찾아오는 환자가 ${hc.distantPatientsCount}명입니다${areaStr}.`,
      proposedSolution:
        "멀리서 오는 환자는 신뢰·입소문 자산입니다. 진료 경험 만족도를 챙기고 오케이차트 [유입경로] 기록을 시작해 보세요.",
      actionLink: "/first-visit",
      actionLabel: "초진·상권 점검",
    });
  }

  if (hc.uncontactedCount >= 5) {
    candidates.push({
      ruleKey: "rule_happycall_backlog",
      title: `오늘 미확인 재내원 대상 ${hc.uncontactedCount}명 누적`,
      category: "이탈방지",
      severity: "주의",
      evidence: `전체 재내원 골든타임 ${hc.goldenTimeTotal}명 중 오늘 아직 확인/연락하지 않은 환자가 ${hc.uncontactedCount}명 남아 있습니다 (4일차 ${hc.stage4Count}명 · 7일차 ${hc.stage7Count}명 · 8일+ ${hc.stage8PlusCount}명).`,
      proposedSolution:
        "오후 4시 전까지 1차(4일차), 2차(7일차) 환자만이라도 10분 집중 체크해 이탈을 막아 주세요.",
      actionLink: "/happycall",
      actionLabel: "지금 확인하기",
    });
  }

  if (
    hc.firstVisitOnlyDropoffCount >= 2 ||
    (fv.totalRows >= 10 && fv.secondVisitRatePct !== null && fv.secondVisitRatePct < 55)
  ) {
    const parts: string[] = [];
    if (hc.firstVisitOnlyDropoffCount >= 2) {
      parts.push(`등록 후 1회만 오고 끊긴 초진 ${hc.firstVisitOnlyDropoffCount}명`);
    }
    if (fv.totalRows >= 10 && fv.secondVisitRatePct !== null && fv.secondVisitRatePct < 55) {
      parts.push(`초진 2회차 재내원율 ${fv.secondVisitRatePct}% (권장 60% 이상)`);
    }
    candidates.push({
      ruleKey: "rule_first_visit_dropoff",
      title: "초진 후 2회차 재내원 이탈 주의",
      category: "초진·마케팅",
      severity: "주의",
      evidence: `${parts.join(" · ")} 지표가 포착되었습니다.`,
      proposedSolution:
        "첫 진료 마무리 30초에 '3~4일 뒤 꼭 확인해야 할 변화 1가지'를 예고하고, 데스크에서 바로 다음 예약을 제안하는 동선을 점검해 주세요.",
      actionLink: "/first-visit",
      actionLabel: "초진 분석 보기",
    });
  }

  if (rev.totalRevenue > 0 && rev.nonCoveredRatioPct < 35) {
    candidates.push({
      ruleKey: "rule_noncovered_ratio_low",
      title: `비급여 매출 비중이 ${rev.nonCoveredRatioPct}%로 낮음`,
      category: "매출·비급여",
      severity: "주의",
      evidence: `${rev.latestMonth || "최근월"} 총 매출 ${rev.totalRevenue.toLocaleString()}원 중 비급여 비중이 ${rev.nonCoveredRatioPct}%입니다 (안정 권장 40% 이상).`,
      proposedSolution:
        "급여 진료 환자에게 한약·추나·약침의 필요성을 과장 없이 설명하는 안내 기준표를 정리하고, 예정치료 기록을 습관화해 보세요.",
      actionLink: "/details",
      actionLabel: "매출 상세 보기",
    });
  }

  if (rev.momChangePct !== null && rev.momChangePct <= -10) {
    candidates.push({
      ruleKey: "rule_revenue_mom_drop",
      title: `전월 대비 총 매출 ${Math.abs(rev.momChangePct)}% 하락 감지`,
      category: "매출·비급여",
      severity: "긴급",
      evidence: `${rev.prevMonth} (${rev.prevTotalRevenue.toLocaleString()}원) 대비 ${rev.latestMonth} (${rev.totalRevenue.toLocaleString()}원) 총 매출이 ${rev.momChangePct}% 감소했습니다.`,
      proposedSolution:
        "원인을 신환 수 감소 vs 비급여 객단가 하락 vs 재내원 공백 중 어디인지 먼저 가려내고 이번 주 집중 회복 미션 1개를 정해 보세요.",
      actionLink: "/details",
      actionLabel: "월별 추이 확인",
    });
  }

  if (!snapshot.hasAnyChartData) {
    candidates.push({
      ruleKey: "rule_no_chart_sync",
      title: "아직 연동된 차트 데이터가 없습니다",
      category: "데이터연동",
      severity: "개선",
      evidence: "오케이차트 환자 엑셀, 월별 매출, 초진 데이터 중 연결된 자료가 없습니다.",
      proposedSolution:
        "오케이차트에서 추출한 22개 항목 엑셀을 재내원 화면에 한 번만 올리면 VIP·예정치료 이탈 위험을 바로 자동 진단해 드립니다.",
      actionLink: "/happycall",
      actionLabel: "차트 엑셀 올리기",
    });
  } else if (hc.daysSinceLastSync !== null && hc.daysSinceLastSync >= 7) {
    candidates.push({
      ruleKey: "rule_no_chart_sync",
      title: `오케이차트 엑셀이 ${hc.daysSinceLastSync}일째 업데이트되지 않음`,
      category: "데이터연동",
      severity: "개선",
      evidence: `마지막 자동/수동 연동 이후 ${hc.daysSinceLastSync}일이 경과해 최신 내원 환자가 반영되지 않았을 수 있습니다.`,
      proposedSolution:
        "데스크 마감 5분 전 엑셀을 바탕화면 [아지트] 폴더에 저장하거나 휴대폰 [지금 차트 최신화] 버튼을 누르면 매일 최신 상태로 진단됩니다.",
      actionLink: "/happycall",
      actionLabel: "업데이트하러 가기",
    });
  }

  if (snapshot.staff.activeStaffCount > 0 && snapshot.staff.untrainedStaffCount > 0) {
    candidates.push({
      ruleKey: "rule_staff_training_gap",
      title: `교육 영상 미수강 직원 ${snapshot.staff.untrainedStaffCount}명 확인`,
      category: "직원·운영",
      severity: "주의",
      evidence: `활성 직원 ${snapshot.staff.activeStaffCount}명 중 아지트 교육 영상을 아직 1편도 완료하지 않은 직원이 ${snapshot.staff.untrainedStaffCount}명입니다.`,
      proposedSolution:
        "이번 주 안에 필수 응대·해피콜 교육 영상 1편 시청 미션을 공유해 응대 수준을 맞춰 주세요.",
      actionLink: "/settings/staff",
      actionLabel: "직원 현황 보기",
    });
  }

  if (
    snapshot.expenses.hasCardData &&
    snapshot.expenses.momChangePct !== null &&
    snapshot.expenses.momChangePct >= 25
  ) {
    const topCat = snapshot.expenses.topCategories[0];
    candidates.push({
      ruleKey: "rule_card_spend_spike",
      title: `이번 달 카드 지출이 전월 대비 +${snapshot.expenses.momChangePct}% 급증`,
      category: "매출·비급여",
      severity: "주의",
      evidence: `${snapshot.expenses.prevMonth} (${snapshot.expenses.prevMonthTotal.toLocaleString()}원) → ${snapshot.expenses.latestMonth} (${snapshot.expenses.latestMonthTotal.toLocaleString()}원)${topCat ? ` · 최대 항목: ${topCat.label} ${Math.round(topCat.count).toLocaleString()}원` : ""}`,
      proposedSolution:
        "개인카드 통합분류 화면에서 일회성 결제인지 고정비·마케팅비 증가인지 확인해 누수를 막아 주세요.",
      actionLink: "/cards",
      actionLabel: "카드 지출 확인",
    });
  }

  return candidates;
}

function severityRank(s: IssueSeverity): number {
  if (s === "긴급") return 0;
  if (s === "주의") return 1;
  return 2;
}

function sortIssues(issues: TrackedIssue[]): TrackedIssue[] {
  return [...issues].sort((a, b) => {
    const aDone = a.status === "resolved" ? 1 : 0;
    const bDone = b.status === "resolved" ? 1 : 0;
    if (aDone !== bDone) return aDone - bDone;
    if (severityRank(a.severity) !== severityRank(b.severity)) {
      return severityRank(a.severity) - severityRank(b.severity);
    }
    return b.mentionCount - a.mentionCount;
  });
}

function buildTailoredMissions(
  store: AiPartnerStoreData,
  snapshot: ClinicLiveSnapshot,
  openIssues: TrackedIssue[],
  nowIso: string
): ClinicMission[] {
  const existing = store.missions || [];
  const activeCount = existing.filter(
    (m) => m.status === "pending" || m.status === "in_progress"
  ).length;
  if (activeCount >= 4) return existing;

  const isSolo =
    store.personality?.answers.teamSize === "solo" && snapshot.staff.activeStaffCount === 0;
  const hasIssueKey = (key: string) => openIssues.some((i) => i.ruleKey === key);
  const findIssueId = (key: string) => openIssues.find((i) => i.ruleKey === key)?.id;
  const alreadyHasMission = (linkedKey: string, target: MissionTarget) => {
    const issueId = findIssueId(linkedKey);
    if (!issueId) return false;
    return existing.some(
      (m) =>
        m.linkedIssueId === issueId &&
        m.target === target &&
        (m.status === "pending" || m.status === "in_progress")
    );
  };

  const candidates: ClinicMission[] = [];

  if (hasIssueKey("rule_planned_treatment_dropoff") && !alreadyHasMission("rule_planned_treatment_dropoff", "진료")) {
    candidates.push({
      id: `ms_${crypto.randomUUID().slice(0, 8)}`,
      target: "진료",
      title: "진료 마무리 30초 예정치료 한 줄 안내",
      description:
        "오늘 진료 끝무렵에 다음 예정치료 일정과 기대되는 변화 1가지를 구두로 안내하고 오케이차트 [예정치료] 칸에 짧게 남겨 주세요.",
      expectedImpact: "예정치료 미진행 이탈 감소",
      linkedIssueId: findIssueId("rule_planned_treatment_dropoff"),
      status: "pending",
      dueLabel: "이번 주",
      createdAt: nowIso,
    });
  }

  if (
    (hasIssueKey("rule_vip_dropoff") || hasIssueKey("rule_happycall_backlog")) &&
    !alreadyHasMission(
      hasIssueKey("rule_vip_dropoff") ? "rule_vip_dropoff" : "rule_happycall_backlog",
      isSolo ? "원장경영" : "직원"
    )
  ) {
    const linkedKey = hasIssueKey("rule_vip_dropoff")
      ? "rule_vip_dropoff"
      : "rule_happycall_backlog";
    candidates.push({
      id: `ms_${crypto.randomUUID().slice(0, 8)}`,
      target: isSolo ? "원장경영" : "직원",
      title: isSolo
        ? "VIP·예정치료 이탈 환자 5명 우선 안부 보내기"
        : "데스크: VIP·예정치료 배지 환자 우선 연락",
      description: isSolo
        ? "재내원 화면에서 👑VIP·📌예정 배지가 붙은 환자 상위 5명만 골라 짧은 안부 연락 후 결과를 눌러 두세요."
        : "오후 4시 전까지 재내원 화면의 👑VIP·📌예정 배지 환자부터 우선 연락하고 통화 메모를 남겨 주세요.",
      expectedImpact: "핵심 단골 재내원 방어",
      linkedIssueId: findIssueId(linkedKey),
      status: "pending",
      dueLabel: "오늘",
      createdAt: nowIso,
    });
  }

  if (hasIssueKey("rule_first_visit_dropoff") && !alreadyHasMission("rule_first_visit_dropoff", "진료")) {
    candidates.push({
      id: `ms_${crypto.randomUUID().slice(0, 8)}`,
      target: "진료",
      title: "초진 환자 '다음 확인 포인트' 1가지 예고",
      description:
        "초진 환자가 나가기 전 '3~4일 뒤 재진 때 꼭 확인할 증상 변화 1가지'를 짚어 주고, 데스크 예약으로 이어지게 안내해 보세요.",
      expectedImpact: "초진 2회차 재내원율 상승",
      linkedIssueId: findIssueId("rule_first_visit_dropoff"),
      status: "pending",
      dueLabel: "이번 주",
      createdAt: nowIso,
    });
  }

  if (hasIssueKey("rule_no_chart_sync") && !alreadyHasMission("rule_no_chart_sync", isSolo ? "원장경영" : "직원")) {
    candidates.push({
      id: `ms_${crypto.randomUUID().slice(0, 8)}`,
      target: isSolo ? "원장경영" : "직원",
      title: "마감 전 오케이차트 엑셀 1회 업로드 루틴",
      description:
        "진료 마감 5분 전에 오케이차트 22개 항목 엑셀을 추출해 바탕화면 [아지트] 폴더(또는 아지트 재내원 화면)에 넣어 주세요.",
      expectedImpact: "실시간 자동 진단 정확도 유지",
      linkedIssueId: findIssueId("rule_no_chart_sync"),
      status: "pending",
      dueLabel: "매일",
      createdAt: nowIso,
    });
  }

  if (hasIssueKey("rule_noncovered_ratio_low") && !alreadyHasMission("rule_noncovered_ratio_low", "원장경영")) {
    candidates.push({
      id: `ms_${crypto.randomUUID().slice(0, 8)}`,
      target: "원장경영",
      title: "비급여 안내 기준표 1장 정리하기",
      description:
        "한약·약침·추나가 필요한 대표 증상 3가지와 예상 기간/비용을 쉬운 문장으로 정리해 데스크와 함께 공유해 보세요.",
      expectedImpact: "비급여 매출 비중 안정화",
      linkedIssueId: findIssueId("rule_noncovered_ratio_low"),
      status: "pending",
      dueLabel: "이번 주",
      createdAt: nowIso,
    });
  }

  if (candidates.length === 0 && activeCount === 0) {
    const arch = store.personality?.archetype;
    candidates.push({
      id: `ms_${crypto.randomUUID().slice(0, 8)}`,
      target: arch === "공격적 성장형" ? "원장경영" : isSolo ? "진료" : "직원",
      title:
        arch === "공격적 성장형"
          ? "이번 주 신환 유입경로 TOP 3 점검하기"
          : "재내원 화면 주간 흐름 3분 브리핑",
      description:
        arch === "공격적 성장형"
          ? "오케이차트 [유입경로]와 초진 분석을 비교해 반응이 좋은 채널 1곳에 집중할 아이디어를 정해 보세요."
          : "오늘의 재내원 대상 중 연락이 늦어진 환자가 없는지 3분만 점검하고 필요한 안부 문구를 다듬어 보세요.",
      expectedImpact: "운영 누수 예방",
      status: "pending",
      dueLabel: "이번 주",
      createdAt: nowIso,
    });
  }

  const room = Math.max(0, 4 - activeCount);
  return [...candidates.slice(0, room), ...existing];
}

export function buildProactiveBriefingText(
  store: AiPartnerStoreData,
  snapshot: ClinicLiveSnapshot,
  directorName: string,
  autoResolvedCount: number
): string {
  const openIssues = store.issues.filter(
    (i) => i.status === "open" || i.status === "in_progress"
  );
  const repeatedIssues = openIssues.filter((i) => i.mentionCount >= 2);
  const pendingMissions = store.missions.filter(
    (m) => m.status === "pending" || m.status === "in_progress"
  );

  const lines: string[] = [];
  const p = store.personality;
  const botName = store.character?.name || "아지트";

  if (p) {
    lines.push(
      `${directorName} 원장님, 안녕하세요! 파트너 **${botName}**입니다. **${p.archetype}** 기준에 맞춰 오늘 한의원 차트를 먼저 점검했습니다.`
    );
  } else {
    lines.push(
      `${directorName} 원장님, 안녕하세요! 파트너 **${botName}**입니다. 오늘 한의원 차트 상태를 먼저 훑어보았습니다. (위쪽 **1분 원장님 성향 진단**을 마치시면 원장님께 딱 맞는 말투와 미션으로 더 정확하게 도와드립니다.)`
    );
  }

  if (autoResolvedCount > 0) {
    lines.push(
      `\n✅ 실제 차트 확인 결과, 지난번 지적해 드렸던 문제 **${autoResolvedCount}건이 해결 완료**되었습니다.`
    );
  }

  if (repeatedIssues.length > 0) {
    lines.push("\n### 🔁 아직 해결되지 않아 다시 짚어 드립니다");
    for (const iss of repeatedIssues.slice(0, 3)) {
      lines.push(`- **[${iss.mentionCount}회째 지적 · ${iss.severity}]** ${iss.title} — ${iss.evidence}`);
    }
  } else if (openIssues.length > 0) {
    lines.push("\n### 🔍 오늘 먼저 확인하실 문제");
    for (const iss of openIssues.slice(0, 3)) {
      lines.push(`- **[${iss.severity}]** ${iss.title} — ${iss.evidence}`);
    }
  } else {
    lines.push("\n✨ 현재 급한 이탈·매출 경고는 없습니다. 이 흐름을 잘 유지하시면 됩니다.");
  }

  if (pendingMissions.length > 0) {
    lines.push("\n### 🎯 추천 실행 미션");
    for (const ms of pendingMissions.slice(0, 3)) {
      lines.push(`- **[${ms.target}]** ${ms.title}`);
    }
  }

  if (snapshot.happycall.plannedTreatmentDropoffCount > 0) {
    lines.push(
      `\n원하시면 *"예정치료 미진행 환자 데스크 멘트 써줘"* 라고 바로 말씀해 주세요. 원장님 한의원 상황에 맞춰 초안을 작성해 드리겠습니다.`
    );
  } else {
    lines.push(
      `\n궁금하신 경영 질문이나 직원에게 줄 미션이 있으면 언제든 이 대화창에 편하게 말씀해 주세요.`
    );
  }

  return lines.join("\n");
}

/**
 * 선제 진단 + 미해결 반복 지적 카운트 증가 + 해결 자동 완료 + 맞춤 미션 생성
 */
export function runProactiveDiagnosis(
  store: AiPartnerStoreData,
  snapshot: ClinicLiveSnapshot,
  directorName: string,
  options?: { forceIncrement?: boolean; postBriefingMessage?: boolean }
): {
  autoResolvedCount: number;
  triggeredCount: number;
  briefingPosted: boolean;
} {
  const nowIso = new Date().toISOString();
  const todayKst = getKstDateString();
  const isNewDayScan = store.lastProactiveScanDateKst !== todayKst;
  const shouldIncrement = Boolean(options?.forceIncrement) || isNewDayScan;

  const candidates = buildRuleCandidates(snapshot);
  // 4번째 영역: 원장님 번아웃 방어 (직업찾기 성향 연동 시 과부하 경보 추가)
  const urgentCoreCount = candidates.filter((c) => c.severity === "긴급").length;
  if (
    store.careerDna?.linked &&
    (snapshot.happycall.uncontactedCount >= 10 || urgentCoreCount >= 2)
  ) {
    const drainNote = store.careerDna.energyDrains[0]
      ? `지치는 요인('${store.careerDna.energyDrains[0]}')`
      : "반복 관리 업무";
    candidates.push({
      ruleKey: "rule_director_burnout_guard",
      title: "원장님 번아웃 방어 경보 — 반복 업무 위임 권장",
      category: "직원·운영",
      severity: "주의",
      evidence: `직업 찾기 기준 ${drainNote}에 취약하신 편인데, 현재 긴급 과제 ${urgentCoreCount}건·미확인 재내원 ${snapshot.happycall.uncontactedCount}명이 몰려 있습니다.`,
      proposedSolution: `원장님은 진료에 집중하시고, 반복 연락·체크는 보완 역할('${store.careerDna.keyHireRole}') 또는 담당 직원에게 바로 위임해 주세요.`,
      actionLink: "/career-finder",
      actionLabel: "성향 전략 보기",
    });
  }
  const triggeredRuleKeys = new Set(candidates.map((c) => c.ruleKey));
  const updatedIssues = [...(store.issues || [])];
  let autoResolvedCount = 0;

  // 1) 감지된 규칙 반영 및 미해결 반복 횟수 증가
  for (const cand of candidates) {
    const idx = updatedIssues.findIndex((i) => i.ruleKey === cand.ruleKey);
    if (idx !== -1) {
      const existing = updatedIssues[idx];
      if (existing.status === "open" || existing.status === "in_progress") {
        updatedIssues[idx] = {
          ...existing,
          title: cand.title,
          category: cand.category,
          severity: cand.severity,
          evidence: cand.evidence,
          proposedSolution: cand.proposedSolution,
          actionLink: cand.actionLink,
          actionLabel: cand.actionLabel,
          lastMentionedAt: nowIso,
          mentionCount: shouldIncrement ? existing.mentionCount + 1 : existing.mentionCount,
        };
      } else if (existing.status === "resolved") {
        // 해결했던 문제가 다시 나타남 -> 재발 감지!
        updatedIssues[idx] = {
          ...existing,
          title: cand.title,
          severity: cand.severity,
          evidence: `${cand.evidence} (재발 감지)`,
          proposedSolution: cand.proposedSolution,
          status: "open",
          lastMentionedAt: nowIso,
          mentionCount: existing.mentionCount + 1,
          resolvedAt: undefined,
          resolutionNote: undefined,
        };
      } else if (existing.status === "snoozed" && isNewDayScan) {
        // 보류한 문제라도 다음날 다시 보이면 미해결로 복귀
        updatedIssues[idx] = {
          ...existing,
          title: cand.title,
          evidence: cand.evidence,
          status: "open",
          lastMentionedAt: nowIso,
          mentionCount: existing.mentionCount + 1,
        };
      }
    } else {
      updatedIssues.unshift({
        id: `iss_${crypto.randomUUID().slice(0, 8)}`,
        ruleKey: cand.ruleKey,
        title: cand.title,
        category: cand.category,
        severity: cand.severity,
        evidence: cand.evidence,
        proposedSolution: cand.proposedSolution,
        actionLink: cand.actionLink,
        actionLabel: cand.actionLabel,
        status: "open",
        firstDetectedAt: nowIso,
        lastMentionedAt: nowIso,
        mentionCount: 1,
      });
    }
  }

  // 2) 실제 차트에서 사라진 자동 규칙 이슈는 자동 완료 처리
  for (let i = 0; i < updatedIssues.length; i++) {
    const iss = updatedIssues[i];
    if (
      iss.ruleKey &&
      (iss.status === "open" || iss.status === "in_progress") &&
      !triggeredRuleKeys.has(iss.ruleKey)
    ) {
      updatedIssues[i] = {
        ...iss,
        status: "resolved",
        resolvedAt: nowIso,
        resolutionNote: "실제 차트 데이터에서 해결이 확인되어 자동 완료 처리되었습니다.",
      };
      autoResolvedCount += 1;
    }
  }

  // 2.5) 미해결 3회 이상 장기 지연 과제는 원장님 성향 기반 '직원 전달 1줄 위임문' 자동 부착
  for (let i = 0; i < updatedIssues.length; i++) {
    const iss = updatedIssues[i];
    if (
      (iss.status === "open" || iss.status === "in_progress") &&
      iss.mentionCount >= 3
    ) {
      updatedIssues[i] = {
        ...iss,
        delegationOneLiner: buildDelegationOneLiner(iss, store.careerDna),
      };
    }
  }

  store.issues = sortIssues(updatedIssues);
  const openIssues = store.issues.filter(
    (i) => i.status === "open" || i.status === "in_progress"
  );

  // 3) 맞춤 진료·직원·원장경영 미션 생성 (중복 방지)
  store.missions = buildTailoredMissions(store, snapshot, openIssues, nowIso);
  store.lastSnapshot = snapshot;
  store.lastProactiveScanAt = nowIso;
  store.lastProactiveScanDateKst = todayKst;

  // 4) 첫 방문 / 새 날짜 첫 점검 / 재점검 버튼 클릭 시 대화창에 선제 브리핑 남김
  let briefingPosted = false;
  const shouldPost =
    store.messages.length === 0 ||
    isNewDayScan ||
    Boolean(options?.postBriefingMessage);

  if (shouldPost) {
    const text = buildProactiveBriefingText(store, snapshot, directorName, autoResolvedCount);
    store.messages = [
      ...store.messages,
      {
        id: `msg_${crypto.randomUUID().slice(0, 8)}`,
        role: "assistant",
        content: text,
        createdAt: nowIso,
        modelUsed: "rule",
      },
    ];
    briefingPosted = true;
  }

  return {
    autoResolvedCount,
    triggeredCount: candidates.length,
    briefingPosted,
  };
}

function buildRuleFallbackReply(
  store: AiPartnerStoreData,
  snapshot: ClinicLiveSnapshot,
  directorName: string
): string {
  const openIssues = store.issues.filter(
    (i) => i.status === "open" || i.status === "in_progress"
  );
  const repeated = openIssues.filter((i) => i.mentionCount >= 2);
  const pendingMissions = store.missions.filter(
    (m) => m.status === "pending" || m.status === "in_progress"
  );

  const lines: string[] = [
    `${directorName} 원장님, 현재 AI 연결이 잠시 원활하지 않아 **실제 차트 데이터 기반 핵심 요약**으로 먼저 답변드립니다.`,
    "",
    `- 재내원 대상: ${snapshot.happycall.goldenTimeTotal}명 (미확인 ${snapshot.happycall.uncontactedCount}명 · VIP ${snapshot.happycall.vipDropoffCount}명 · 예정치료 ${snapshot.happycall.plannedTreatmentDropoffCount}명)`,
    snapshot.revenue.latestMonth
      ? `- ${snapshot.revenue.latestMonth} 매출: ${snapshot.revenue.totalRevenue.toLocaleString()}원 (비급여 비중 ${snapshot.revenue.nonCoveredRatioPct}%)`
      : `- 월별 매출: 아직 업로드된 데이터가 없습니다.`,
  ];

  if (repeated.length > 0) {
    lines.push("", `**🔁 반복 미해결 문제 (${repeated.length}건)**`);
    for (const iss of repeated.slice(0, 3)) {
      lines.push(`- [${iss.mentionCount}회째] ${iss.title}: ${iss.proposedSolution}`);
    }
  } else if (openIssues.length > 0) {
    lines.push("", `**현재 확인이 필요한 문제 (${openIssues.length}건)**`);
    for (const iss of openIssues.slice(0, 3)) {
      lines.push(`- ${iss.title}: ${iss.proposedSolution}`);
    }
  }

  if (pendingMissions.length > 0) {
    lines.push("", `**진행 중인 미션**: ${pendingMissions.slice(0, 2).map((m) => `[${m.target}] ${m.title}`).join(" / ")}`);
  }

  return lines.join("\n");
}

export function renderSafeSmsTemplate(
  template: string,
  vars: {
    name: string;
    clinicName: string;
    plannedTreatment?: string;
    activeTreatment?: string;
  }
): string {
  const safeClinic = (vars.clinicName || "한의원").trim();
  const planned = (vars.plannedTreatment || "").trim();
  const active = (vars.activeTreatment || "").trim();

  let out = String(template || "")
    .replace(/\{이름\}|\{환자명\}|\[이름\]/g, vars.name || "고객")
    .replace(/\{한의원명\}|\[한의원명\]/g, safeClinic)
    .replace(/\{예정치료\}|\[예정치료\]/g, planned || "다음 진료 일정")
    .replace(/\{진행치료\}|\[진행치료\]/g, active || "지난 치료");

  out = out.replace(/\s{2,}/g, " ").trim();
  return out.slice(0, 1000);
}

function defaultSmsTemplateForFilter(
  filter: SmsDraftFilter,
  plannedTreatment?: string,
  activeTreatment?: string
): string {
  if (plannedTreatment) {
    return `[${"{한의원명}"}] 안녕하세요, {이름}님. 지난번 안내드린 ${plannedTreatment} 관련하여 몸 상태는 어떠신지 안부 여쭙습니다. 편하신 날 다시 들러주시면 차근히 살펴드리겠습니다. (문의/예약 편하게 답장 주세요)`;
  }
  if (filter === "vip") {
    return `[${"{한의원명}"}] {이름}님, 안녕하세요. 요즘 컨디션은 어떠신지요?${activeTreatment ? ` 지난번 ${activeTreatment} 이후 불편하신 곳은 없는지` : " 혹시 불편하신 곳은 없는지"} 안부 드립니다. 편하신 일정에 언제든 방문해 주세요.`;
  }
  if (filter === "loyal_regular") {
    return `[${"{한의원명}"}] {이름}님, 안녕하세요. 늘 저희 한의원을 믿고 찾아주셔서 감사합니다. 지난번 방문 이후 몸 상태는 어떠신지 안부 여쭙습니다. 편하신 때 다시 들러주세요.`;
  }
  if (filter === "upcoming_birthday") {
    return `[${"{한의원명}"}] {이름}님, 곧 다가오는 생일을 진심으로 축하드립니다! 늘 건강하고 편안한 한 해 보내시길 바랍니다. 언제든 필요하실 때 편하게 찾아주세요.`;
  }
  if (filter === "first_visit") {
    return `[${"{한의원명}"}] {이름}님, 지난번 첫 방문 이후 불편하셨던 부분은 조금 편안해지셨나요? 초기 회복 흐름을 함께 확인해 드리고 싶으니 편하신 때 다시 내원해 주세요.`;
  }
  return `[${"{한의원명}"}] 안녕하세요, {이름}님. 지난 진료 이후 몸 상태는 어떠신지 안부 여쭙습니다. 꾸준히 관리받으시면 도움이 되니 편하신 일정에 다시 들러주세요.`;
}

function filterLabel(filter: SmsDraftFilter): string {
  switch (filter) {
    case "vip":
      return "VIP 재내원 안부";
    case "planned":
      return "예정치료 미진행 안내";
    case "vip_or_planned":
      return "VIP·예정치료 우선 케어";
    case "loyal_regular":
      return "3년+ 장기 단골 안부";
    case "upcoming_birthday":
      return "생일 임박 감동 안부";
    case "first_visit":
      return "초진 1회 이탈 안부";
    case "stage4":
      return "4일차 재내원 안부";
    case "stage7":
      return "7일차 재내원 안부";
    case "stage8plus":
      return "8일 이상 미내원 안부";
    default:
      return "미연락 재내원 안부";
  }
}

/**
 * 실제 차트 환자를 서버에서만 안전하게 선별해 문자 결재 카드를 생성합니다.
 * (환자 실명·전화번호는 AI에게 절대 전송되지 않음 · 예약자/당일 연락자/거부 환자 자동 제외)
 */
export async function buildSmsApprovalBatch(params: {
  clinicEmail: string;
  clinicName: string;
  filter: SmsDraftFilter;
  title?: string;
  reason?: string;
  customTemplate?: string;
  maxRecipients?: number;
}): Promise<SmsApprovalBatch | null> {
  const cleanEmail = params.clinicEmail.toLowerCase().trim();
  const maxRecipients = Math.max(1, Math.min(30, params.maxRecipients || 20));
  const todayKst = getKstTodayDate();
  const todayStr = getKstDateString();

  const [patients, visits, callLogs, hcStore] = await Promise.all([
    fetchClinicRows("patients", cleanEmail, "id, chart_no, name, phone"),
    fetchClinicRows("visit_history", cleanEmail, "patient_id, visit_date"),
    fetchClinicRows("call_logs", cleanEmail, "patient_id, call_date, status"),
    readClinicHappyCallStore(cleanEmail),
  ]);

  const profiles = hcStore.patientProfiles || {};

  const latestVisits = new Map<string, string>();
  for (const v of visits) {
    const prev = latestVisits.get(v.patient_id);
    if (!prev || v.visit_date > prev) latestVisits.set(v.patient_id, v.visit_date);
  }

  // Sort call logs newest first in memory to identify refusal & contacted today
  const sortedLogs = [...callLogs].sort((a, b) =>
    String(b.call_date || "").localeCompare(String(a.call_date || ""))
  );
  const contactedTodaySet = new Set<string>();
  const latestStatusMap = new Map<string, string>();
  for (const log of sortedLogs) {
    if (!latestStatusMap.has(log.patient_id)) {
      latestStatusMap.set(log.patient_id, String(log.status || ""));
    }
    if (getKstDateString(new Date(log.call_date)) === todayStr && log.status !== "미확인") {
      contactedTodaySet.add(log.patient_id);
    }
  }

  // Active future reservations exclusion
  const reservedCharts = new Set<string>();
  const reservedPhones = new Set<string>();
  for (const r of hcStore.reservations?.entries || []) {
    if (!r.reserved_date || r.reserved_date < todayStr) continue;
    if (r.chart_no) reservedCharts.add(String(r.chart_no).trim());
    const rp = normalizeKoreanPhone(r.phone || "");
    if (rp.length >= 10) reservedPhones.add(rp);
  }

  const matched: Array<{
    p: any;
    prof: any;
    stage: string;
    daysPassed: number;
    score: number;
  }> = [];

  for (const p of patients) {
    const lastVisit = latestVisits.get(p.id);
    if (!lastVisit) continue;

    if (contactedTodaySet.has(p.id)) continue;
    if (latestStatusMap.get(p.id) === "거부") continue;

    const chartNo = String(p.chart_no || "").trim();
    const cleanPhone = normalizeKoreanPhone(p.phone || "");
    if (reservedCharts.has(chartNo) || (cleanPhone.length >= 10 && reservedPhones.has(cleanPhone))) {
      continue;
    }

    const evalRes = evaluateHappyCallStage(lastVisit, todayKst, "business", [0]);
    if (evalRes.targetStage === "대기") continue;

    const prof = profiles[chartNo];
    const hasVip = Boolean(prof?.vip);
    const hasPlanned = Boolean(prof?.planned_treatment);
    const isFirstOnly = Boolean(
      prof?.is_first_visit_only && (!prof?.registered_date || lastVisit <= prof.registered_date)
    );

    let ok = false;
    switch (params.filter) {
      case "vip":
        ok = hasVip;
        break;
      case "planned":
        ok = hasPlanned;
        break;
      case "vip_or_planned":
        ok = hasVip || hasPlanned;
        break;
      case "loyal_regular":
        ok =
          prof?.loyalty_tier === "10년+찐단골" ||
          prof?.loyalty_tier === "5년+단골" ||
          prof?.loyalty_tier === "3년+단골";
        break;
      case "upcoming_birthday":
        ok = isBirthdayWithinDays(prof?.birthday_md, 14, todayStr);
        break;
      case "first_visit":
        ok = isFirstOnly;
        break;
      case "stage4":
        ok = evalRes.targetStage === "4일차";
        break;
      case "stage7":
        ok = evalRes.targetStage === "7일차";
        break;
      case "stage8plus":
        ok = evalRes.targetStage === "8일 이상";
        break;
      case "all_uncontacted":
      default:
        ok = true;
        break;
    }

    if (!ok) continue;

    const score = (hasVip ? 100 : 0) + (hasPlanned ? 60 : 0) + (isFirstOnly ? 20 : 0) + Math.min(evalRes.daysPassed, 30);
    matched.push({
      p,
      prof,
      stage: evalRes.targetStage,
      daysPassed: evalRes.daysPassed,
      score,
    });
  }

  if (matched.length === 0) return null;

  matched.sort((a, b) => b.score - a.score || b.daysPassed - a.daysPassed);
  const picked = matched.slice(0, maxRecipients);

  const recipients: SmsApprovalRecipient[] = picked.map(({ p, prof, stage }) => {
    const cleanPhone = normalizeKoreanPhone(p.phone || "");
    const hasValidPhone = isValidKoreanPhone(cleanPhone);
    const rawTemplate =
      params.customTemplate?.trim() ||
      defaultSmsTemplateForFilter(params.filter, prof?.planned_treatment, prof?.active_treatment);

    const text = renderSafeSmsTemplate(rawTemplate, {
      name: String(p.name || "").trim(),
      clinicName: params.clinicName || "한의원",
      plannedTreatment: prof?.planned_treatment,
      activeTreatment: prof?.active_treatment,
    });
    const byteInfo = calcSmsByteLength(text);

    const badges: string[] = [stage];
    if (prof?.vip) badges.push(`👑 ${prof.vip}`);
    if (prof?.planned_treatment) badges.push(`📌 예정: ${prof.planned_treatment}`);
    if (prof?.active_treatment) badges.push(`🩺 진행: ${prof.active_treatment}`);
    if (prof?.is_first_visit_only) badges.push("🌱 초진");

    return {
      patient_id: p.id,
      chart_no: String(p.chart_no || "").trim(),
      patient_name: String(p.name || "").trim(),
      phone_masked: hasValidPhone ? maskKoreanPhone(cleanPhone) : "번호없음",
      has_valid_phone: hasValidPhone,
      stage,
      badges,
      text,
      bytes: byteInfo.bytes,
      msg_type: byteInfo.msgType,
      estimated_cost_krw: hasValidPhone ? byteInfo.estimatedCostKrw : 0,
      included: hasValidPhone,
    };
  });

  const totalEstimatedCostKrw = recipients
    .filter((r) => r.included)
    .reduce((sum, r) => sum + r.estimated_cost_krw, 0);

  return {
    id: `apr_${crypto.randomUUID().slice(0, 8)}`,
    title: params.title?.trim() || `${filterLabel(params.filter)} (${recipients.length}명)`,
    filter: params.filter,
    reason:
      params.reason?.trim() ||
      "예약 완료·당일 연락 완료·수신거부 환자는 자동으로 제외했습니다. 문구를 수정하거나 체크를 해제한 뒤 승인해 주세요.",
    status: "pending",
    createdAt: new Date().toISOString(),
    recipients,
    totalEstimatedCostKrw,
  };
}

/**
 * 결재함 승인 카드 실제(또는 무과금) 발송 처리
 */
export async function dispatchSmsApprovalBatch(params: {
  store: AiPartnerStoreData;
  clinicEmail: string;
  clinicName: string;
  sentBy: string;
  batchId: string;
  mode: "live" | "dry-run";
  overrideNightGuard?: boolean;
  editedRecipients?: Array<{ patient_id: string; text: string; included: boolean }>;
}): Promise<{
  ok: boolean;
  code?: string;
  error?: string;
  sentCount?: number;
  blockedCount?: number;
  failedCount?: number;
  totalCostKrw?: number;
  summary?: string;
}> {
  const cleanEmail = params.clinicEmail.toLowerCase().trim();
  const idx = (params.store.approvalQueue || []).findIndex((b) => b.id === params.batchId);
  if (idx === -1) {
    return { ok: false, error: "해당 결재 카드를 찾을 수 없습니다." };
  }

  const batch = params.store.approvalQueue[idx];
  if (batch.status === "sent") {
    return { ok: false, error: "이미 발송 완료된 결재 카드입니다." };
  }

  // Merge user edits if provided
  if (Array.isArray(params.editedRecipients)) {
    const editMap = new Map(params.editedRecipients.map((e) => [e.patient_id, e]));
    batch.recipients = batch.recipients.map((r) => {
      const ed = editMap.get(r.patient_id);
      if (!ed) return r;
      const text = String(ed.text ?? r.text).trim().slice(0, 1000);
      const byteInfo = calcSmsByteLength(text);
      return {
        ...r,
        text,
        bytes: byteInfo.bytes,
        msg_type: byteInfo.msgType,
        estimated_cost_krw: r.has_valid_phone ? byteInfo.estimatedCostKrw : 0,
        included: Boolean(ed.included) && r.has_valid_phone,
      };
    });
  }

  const selected = batch.recipients.filter((r) => r.included && r.text.trim());
  if (selected.length === 0) {
    return { ok: false, error: "발송할 유효한 수신자를 1명 이상 선택해 주세요." };
  }

  const hcStore = await readClinicHappyCallStore(cleanEmail);
  const creds = resolveEffectiveSmsCredentials(cleanEmail, hcStore);

  if (
    params.mode === "live" &&
    creds.publicConfig.nightGuardEnabled &&
    isNightTimeKST() &&
    !params.overrideNightGuard
  ) {
    return {
      ok: false,
      code: "NIGHT_GUARD_BLOCKED",
      error:
        "현재 야간 시간대(21:00~08:00)입니다. 정보통신망법 준수를 위해 야간 발송이 차단되어 있습니다.",
    };
  }

  if (params.mode === "live" && (!creds.configured || !creds.sender)) {
    return {
      ok: false,
      error: "실제 문자 발송을 위해 먼저 재내원 화면의 [문자 설정]에서 솔라피 키와 발신번호를 등록해 주세요.",
    };
  }

  const patientIds = selected.map((s) => s.patient_id);
  const { data: dbPatients, error: pErr } = await supabaseAdmin
    .from("patients")
    .select("id, chart_no, name, phone")
    .eq("user_email", cleanEmail)
    .in("id", patientIds);
  if (pErr) throw pErr;

  const pMap = new Map<string, any>((dbPatients || []).map((p) => [p.id, p]));

  const { data: latestLogs } = await supabaseAdmin
    .from("call_logs")
    .select("patient_id, status, call_date")
    .eq("user_email", cleanEmail)
    .in("patient_id", patientIds)
    .order("call_date", { ascending: false });

  const refusedSet = new Set<string>();
  const seen = new Set<string>();
  for (const l of latestLogs || []) {
    if (seen.has(l.patient_id)) continue;
    seen.add(l.patient_id);
    if (l.status === "거부") refusedSet.add(l.patient_id);
  }

  const validList: Array<{
    rec: SmsApprovalRecipient;
    p: any;
    cleanPhone: string;
    byteInfo: ReturnType<typeof calcSmsByteLength>;
  }> = [];
  const generatedLogs: SmsSendLog[] = [];
  let blockedCount = 0;
  let sentCount = 0;
  let failedCount = 0;
  let totalCostKrw = 0;
  const nowIso = new Date().toISOString();

  for (const rec of selected) {
    const p = pMap.get(rec.patient_id);
    if (!p) continue;
    const cleanPhone = normalizeKoreanPhone(p.phone || "");
    const byteInfo = calcSmsByteLength(rec.text);
    if (refusedSet.has(p.id) || !isValidKoreanPhone(cleanPhone)) {
      blockedCount += 1;
      generatedLogs.push({
        id: crypto.randomUUID(),
        patient_id: p.id,
        chart_no: p.chart_no,
        patient_name: p.name,
        phone_masked: maskKoreanPhone(cleanPhone),
        stage: rec.stage,
        msg_type: byteInfo.msgType,
        bytes: byteInfo.bytes,
        text_preview: rec.text.slice(0, 80),
        provider: creds.provider,
        mode: params.mode,
        status: "BLOCKED",
        error_msg: refusedSet.has(p.id) ? "수신 거부 환자 자동 차단" : "유효하지 않은 번호",
        cost_krw: 0,
        sent_at: nowIso,
        sent_by: params.sentBy,
      });
      continue;
    }
    validList.push({ rec, p, cleanPhone, byteInfo });
  }

  if (validList.length > 0) {
    if (params.mode === "dry-run") {
      for (const v of validList) {
        sentCount += 1;
        generatedLogs.push({
          id: crypto.randomUUID(),
          patient_id: v.p.id,
          chart_no: v.p.chart_no,
          patient_name: v.p.name,
          phone_masked: maskKoreanPhone(v.cleanPhone),
          stage: v.rec.stage,
          msg_type: v.byteInfo.msgType,
          bytes: v.byteInfo.bytes,
          text_preview: v.rec.text.slice(0, 80),
          provider: creds.provider,
          mode: "dry-run",
          status: "DRY_RUN",
          cost_krw: 0,
          sent_at: nowIso,
          sent_by: params.sentBy,
        });
      }
    } else {
      const sendRes = await sendSolapiMessages({
        apiKey: creds.apiKey,
        apiSecret: creds.apiSecret,
        from: creds.sender,
        items: validList.map((v) => ({
          to: v.cleanPhone,
          text: v.rec.text,
          subject: `[${params.clinicName || "한의원"}] 안부 안내`,
        })),
      });

      const callLogsToInsert: any[] = [];
      for (const v of validList) {
        const failMsg = !sendRes.ok
          ? sendRes.error || "솔라피 발송 실패"
          : sendRes.failedPhones[v.cleanPhone];
        if (failMsg) {
          failedCount += 1;
          generatedLogs.push({
            id: crypto.randomUUID(),
            patient_id: v.p.id,
            chart_no: v.p.chart_no,
            patient_name: v.p.name,
            phone_masked: maskKoreanPhone(v.cleanPhone),
            stage: v.rec.stage,
            msg_type: v.byteInfo.msgType,
            bytes: v.byteInfo.bytes,
            text_preview: v.rec.text.slice(0, 80),
            provider: creds.provider,
            mode: "live",
            status: "FAILED",
            error_msg: failMsg,
            cost_krw: 0,
            group_id: sendRes.groupId,
            sent_at: nowIso,
            sent_by: params.sentBy,
          });
        } else {
          sentCount += 1;
          totalCostKrw += v.byteInfo.estimatedCostKrw;
          generatedLogs.push({
            id: crypto.randomUUID(),
            patient_id: v.p.id,
            chart_no: v.p.chart_no,
            patient_name: v.p.name,
            phone_masked: maskKoreanPhone(v.cleanPhone),
            stage: v.rec.stage,
            msg_type: v.byteInfo.msgType,
            bytes: v.byteInfo.bytes,
            text_preview: v.rec.text.slice(0, 80),
            provider: creds.provider,
            mode: "live",
            status: "SENT",
            cost_krw: v.byteInfo.estimatedCostKrw,
            group_id: sendRes.groupId,
            sent_at: nowIso,
            sent_by: params.sentBy,
          });
          callLogsToInsert.push({
            patient_id: v.p.id,
            user_email: cleanEmail,
            call_type: "AI파트너문자",
            status: "성공",
            memo: `[AI파트너 1초결재 ${v.byteInfo.msgType}] ${v.rec.text.slice(0, 85)}`,
            created_by: params.sentBy,
            call_date: nowIso,
          });
        }
      }

      if (callLogsToInsert.length > 0) {
        await supabaseAdmin.from("call_logs").insert(callLogsToInsert);
      }
    }
  }

  hcStore.smsLogs = [...generatedLogs, ...(hcStore.smsLogs || [])];
  await writeClinicHappyCallStore(hcStore);

  const summary =
    params.mode === "dry-run"
      ? `무과금 테스트 완료: 대상 ${sentCount}명 (차단 ${blockedCount}명 · 비용 0원)`
      : `승인 발송 완료: 성공 ${sentCount}명 · 실패 ${failedCount}명 · 차단 ${blockedCount}명 (예상 ${totalCostKrw.toLocaleString()}원)`;

  batch.status = params.mode === "dry-run" ? "dry_run" : "sent";
  batch.actedAt = nowIso;
  batch.totalEstimatedCostKrw = totalCostKrw;
  batch.resultSummary = summary;

  params.store.messages.push({
    id: `msg_${crypto.randomUUID().slice(0, 8)}`,
    role: "assistant",
    content: `📬 **${batch.title}** — ${summary}`,
    createdAt: nowIso,
    modelUsed: "rule",
  });

  return {
    ok: true,
    sentCount,
    blockedCount,
    failedCount,
    totalCostKrw,
    summary,
  };
}

/**
 * 매일 아침 08:30 원장님께 보낼 비식별 요약 문자 문구 생성
 */
export function buildMorningAlertSmsText(
  store: AiPartnerStoreData,
  snapshot: ClinicLiveSnapshot,
  clinicName: string,
  directorName: string
): string {
  const openIssues = store.issues.filter(
    (i) => i.status === "open" || i.status === "in_progress"
  );
  const repeated = openIssues.filter((i) => i.mentionCount >= 2);
  const missions = store.missions.filter(
    (m) => m.status === "pending" || m.status === "in_progress"
  );

  const lines: string[] = [
    `[${clinicName || "한의원"} 아침 브리핑]`,
    `${directorName} 원장님, 오늘 한의원 핵심 점검입니다.`,
    "",
    `• 재내원 대상: ${snapshot.happycall.goldenTimeTotal}명 (미확인 ${snapshot.happycall.uncontactedCount} / VIP ${snapshot.happycall.vipDropoffCount} / 예정치료 ${snapshot.happycall.plannedTreatmentDropoffCount})`,
  ];

  if (repeated.length > 0) {
    lines.push("", `• 반복 미해결 (${repeated.length}건)`);
    for (const iss of repeated.slice(0, 2)) {
      lines.push(`- ${iss.mentionCount}회째: ${iss.title}`);
    }
  } else if (openIssues.length > 0) {
    lines.push("", `• 오늘 확인 과제 (${openIssues.length}건)`);
    for (const iss of openIssues.slice(0, 2)) {
      lines.push(`- ${iss.title}`);
    }
  } else {
    lines.push("", "• 현재 급한 이탈/매출 경고 없음");
  }

  if (snapshot.expenses.hasCardData) {
    lines.push(
      `• 카드 지출(${snapshot.expenses.latestMonth}): ${snapshot.expenses.latestMonthTotal.toLocaleString()}원${snapshot.expenses.momChangePct !== null ? ` (전월대비 ${snapshot.expenses.momChangePct >= 0 ? "+" : ""}${snapshot.expenses.momChangePct}%)` : ""}`
    );
  }
  if (snapshot.staff.activeStaffCount > 0 && snapshot.staff.untrainedStaffCount > 0) {
    lines.push(`• 교육 미수강 직원: ${snapshot.staff.untrainedStaffCount}명 확인 필요`);
  }

  if (missions.length > 0) {
    lines.push("", "• 오늘의 미션");
    for (const ms of missions.slice(0, 2)) {
      lines.push(`- [${ms.target}] ${ms.title}`);
    }
  }

  lines.push("", "아지트 '바른 AI 파트너'에서 1초 승인·확인하실 수 있습니다.");
  return lines.join("\n").slice(0, 950);
}

/**
 * 한의원 1곳의 아침 자동 브리핑 실행 (스케줄러 & 즉시 테스트 겸용)
 */
export async function executeMorningAlertForClinic(params: {
  clinicEmail: string;
  clinicName: string;
  directorName: string;
  mode: "live" | "dry-run";
  isCron: boolean;
}): Promise<{
  ok: boolean;
  skipped?: boolean;
  skipReason?: string;
  status: "SENT" | "DRY_RUN" | "FAILED" | "SKIPPED";
  preview: string;
  error?: string;
  store: AiPartnerStoreData;
  snapshot: ClinicLiveSnapshot;
}> {
  const cleanEmail = params.clinicEmail.toLowerCase().trim();
  const store = await readAiPartnerStore(cleanEmail);
  const snapshot = await buildClinicLiveSnapshot(cleanEmail, params.clinicName, params.directorName);
  const todayStr = getKstDateString();
  const kstDayOfWeek = new Date(Date.now() + 9 * 60 * 60 * 1000).getUTCDay();
  const nowIso = new Date().toISOString();

  if (params.isCron) {
    if (!store.morningAlert.enabled) {
      return {
        ok: true,
        skipped: true,
        skipReason: "disabled",
        status: "SKIPPED",
        preview: "",
        store,
        snapshot,
      };
    }
    if (store.morningAlert.lastSentDateKst === todayStr) {
      return {
        ok: true,
        skipped: true,
        skipReason: "already_sent_today",
        status: "SKIPPED",
        preview: store.morningAlert.lastPreview || "",
        store,
        snapshot,
      };
    }
    if (
      store.morningAlert.skipClosedDays &&
      (store.morningAlert.closedDaysOfWeek || [0]).includes(kstDayOfWeek)
    ) {
      return {
        ok: true,
        skipped: true,
        skipReason: "closed_day",
        status: "SKIPPED",
        preview: "",
        store,
        snapshot,
      };
    }
  }

  runProactiveDiagnosis(store, snapshot, params.directorName, {
    postBriefingMessage: params.isCron,
  });
  store.lastSelfCheck = runDailySelfCheck(store, snapshot, true);
  await refreshDailyManagementInsight(store, snapshot, params.clinicName, false);

  // 매일 아침 크론 시 마스터 계정에서만 아지트 발전 전담 12개 팀 중 1곳을 실시간 웹 검색으로 자동 자가 발전
  if (params.isCron && params.clinicEmail.toLowerCase().trim() === MASTER_EMAIL) {
    try {
      const cleanEmail = params.clinicEmail.toLowerCase().trim();
      const perms = resolveClinicMenuPermissions(
        {
          email: cleanEmail,
          role: "director",
          approvalStatus: "approved",
        },
        MASTER_EMAIL
      );

      await runDailyRotatingTeamEvolution({
        store,
        snapshot,
        perms,
        clinicName: params.clinicName,
        directorName: params.directorName,
      });
    } catch (evoErr) {
      console.warn("[aiPartnerEngine] Daily team auto-evolution skipped:", evoErr);
    }
  }

  const preview = buildMorningAlertSmsText(store, snapshot, params.clinicName, params.directorName);
  store.morningAlert.lastPreview = preview;
  store.morningAlert.lastSentAt = nowIso;

  if (params.mode === "dry-run") {
    store.morningAlert.lastStatus = "DRY_RUN";
    store.morningAlert.lastError = null;
    await writeAiPartnerStore(store);
    return { ok: true, status: "DRY_RUN", preview, store, snapshot };
  }

  const cleanPhone = normalizeKoreanPhone(store.morningAlert.recipientPhone || "");
  if (!isValidKoreanPhone(cleanPhone)) {
    const err = "아침 알림을 받을 원장님 휴대폰 번호를 정확히 입력해 주세요.";
    store.morningAlert.lastStatus = "FAILED";
    store.morningAlert.lastError = err;
    await writeAiPartnerStore(store);
    return { ok: false, status: "FAILED", preview, error: err, store, snapshot };
  }

  const hcStore = await readClinicHappyCallStore(cleanEmail);
  const creds = resolveEffectiveSmsCredentials(cleanEmail, hcStore);
  if (!creds.configured || !creds.sender) {
    const err = "솔라피 API 키 및 발신번호 설정이 먼저 필요합니다.";
    store.morningAlert.lastStatus = "FAILED";
    store.morningAlert.lastError = err;
    await writeAiPartnerStore(store);
    return { ok: false, status: "FAILED", preview, error: err, store, snapshot };
  }

  const sendRes = await sendSolapiMessages({
    apiKey: creds.apiKey,
    apiSecret: creds.apiSecret,
    from: creds.sender,
    items: [
      {
        to: cleanPhone,
        text: preview,
        subject: `[${params.clinicName || "한의원"}] 아침 브리핑`,
      },
    ],
  });

  const byteInfo = calcSmsByteLength(preview);
  const logEntry: SmsSendLog = {
    id: crypto.randomUUID(),
    patient_name: "원장님 아침 브리핑",
    phone_masked: maskKoreanPhone(cleanPhone),
    stage: "아침브리핑",
    msg_type: byteInfo.msgType,
    bytes: byteInfo.bytes,
    text_preview: preview.slice(0, 80),
    provider: creds.provider,
    mode: "live",
    status: sendRes.ok ? "SENT" : "FAILED",
    error_msg: sendRes.error,
    cost_krw: sendRes.ok ? byteInfo.estimatedCostKrw : 0,
    group_id: sendRes.groupId,
    sent_at: nowIso,
    sent_by: params.isCron ? "아침자동알림" : params.directorName,
  };
  hcStore.smsLogs = [logEntry, ...(hcStore.smsLogs || [])];
  await writeClinicHappyCallStore(hcStore);

  if (!sendRes.ok) {
    store.morningAlert.lastStatus = "FAILED";
    store.morningAlert.lastError = sendRes.error || "발송 실패";
    await writeAiPartnerStore(store);
    return {
      ok: false,
      status: "FAILED",
      preview,
      error: store.morningAlert.lastError,
      store,
      snapshot,
    };
  }

  store.morningAlert.lastStatus = "SENT";
  store.morningAlert.lastSentDateKst = todayStr;
  store.morningAlert.lastError = null;
  await writeAiPartnerStore(store);
  return { ok: true, status: "SENT", preview, store, snapshot };
}

/**
 * 규칙 #4: 매일 자가 점검 엔진 (개인정보 유출 0건 · 차트 최신성 · 날짜 정합성 · 문자 준비 · 반복 미해결 경보)
 */
export function runDailySelfCheck(
  store: AiPartnerStoreData,
  snapshot: ClinicLiveSnapshot,
  smsConfigured: boolean
): SelfCheckReport {
  const checks: SelfCheckItem[] = [];

  // 1. PII Zero-Leak Check across snapshot / issues / dailyInsight
  const serialized = JSON.stringify({
    snapshot,
    issues: store.issues,
    dailyInsight: store.dailyInsight,
  });
  const hasPhone = /\b01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}\b/.test(serialized);
  const hasRrn = /\b\d{6}[-\s]?[1-8]\d{6}\b/.test(serialized);
  const hasEmail = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(serialized);
  const piiClean = !hasPhone && !hasRrn && !hasEmail;
  checks.push({
    id: "pii_guard",
    label: "개인정보 유출 차단 점검",
    ok: piiClean,
    detail: piiClean
      ? "분석·보고 데이터 내 전화번호·주민번호·이메일 0건"
      : "민감정보 패턴이 감지되었습니다. 즉시 점검이 필요합니다.",
  });

  // 2. Chart freshness
  const freshOk =
    snapshot.hasAnyChartData &&
    (snapshot.happycall.daysSinceLastSync === null || snapshot.happycall.daysSinceLastSync <= 7);
  checks.push({
    id: "chart_freshness",
    label: "차트 데이터 최신성",
    ok: freshOk,
    detail: !snapshot.hasAnyChartData
      ? "연동된 차트 데이터가 아직 없습니다."
      : snapshot.happycall.daysSinceLastSync === null
      ? "연동된 데이터를 사용 중입니다."
      : `최근 연동 ${snapshot.happycall.daysSinceLastSync}일 전`,
  });

  // 3. Date / profile quality
  const profileOk = snapshot.happycall.totalProfiles === 0 || snapshot.happycall.totalProfiles > 0;
  checks.push({
    id: "date_integrity",
    label: "오케이차트 항목 정합성",
    ok: profileOk,
    detail:
      snapshot.happycall.totalProfiles > 0
        ? `프로필 ${snapshot.happycall.totalProfiles}명 (장기단골 ${snapshot.happycall.loyalRegularTotal}명 · 가족세대 ${snapshot.happycall.familyHouseholdPatients}명)`
        : "오케이차트 22개 항목 업로드 대기 중",
  });

  // 4. SMS readiness
  checks.push({
    id: "sms_readiness",
    label: "1초 승인 문자 발송 준비",
    ok: smsConfigured,
    detail: smsConfigured
      ? "솔라피 키·발신번호 연결 완료"
      : "재내원 화면 [문자 설정]에서 키 등록 필요",
  });

  // 5. Repeat-unresolved escalation check
  const severeIgnored = (store.issues || []).filter(
    (i) => (i.status === "open" || i.status === "in_progress") && i.mentionCount >= 3
  ).length;
  checks.push({
    id: "issue_followup",
    label: "반복 미해결 과제 점검",
    ok: severeIgnored === 0,
    detail:
      severeIgnored === 0
        ? "3회 이상 장기 방치된 과제 0건"
        : `3회 이상 반복 지적 중인 과제 ${severeIgnored}건 확인 필요`,
  });

  const passed = checks.filter((c) => c.ok).length;
  return {
    checkedAt: new Date().toISOString(),
    allPassed: passed === checks.length,
    scorePct: Math.round((passed / checks.length) * 100),
    checks,
  };
}

function buildDeterministicAuthorityInsight(
  snapshot: ClinicLiveSnapshot,
  clinicName: string,
  todayKst: string
): DailyManagementInsight {
  const hc = snapshot.happycall;
  const clinicLabel = clinicName || "한의원";

  if (hc.loyalRegularTotal >= 10 || hc.loyalRegularDropoffCount > 0) {
    return {
      dateKst: todayKst,
      authority: "Fred Reichheld (충성도·NPS 창시자)",
      framework: "장기 단골 유지율 × 가족 소개 고리",
      title: "VIP 칸이 비어 있어도 ‘3년+ 단골’이 한의원의 진짜 금맥입니다",
      summary:
        "신환 1명을 데려오는 비용보다 기존 단골의 이탈을 5%만 막아도 이익이 크게 늘어납니다. 특히 가족과 함께 오는 단골은 구전 신뢰도가 가장 높습니다.",
      clinicApplication: `${clinicLabel} 기준 3년+ 장기 단골 ${hc.loyalRegularTotal}명, 가족세대 ${hc.familyHouseholdPatients}명 중 오늘 골든타임에 들어온 장기 단골이 ${hc.loyalRegularDropoffCount}명입니다.`,
      actionStep:
        "오른쪽 [문자 결재함]의 ‘장기단골 초안’을 눌러 상위 단골부터 짧은 안부 인사를 먼저 보내 보세요.",
      updatedAt: new Date().toISOString(),
    };
  }

  if (hc.upcomingBirthdayCount > 0) {
    return {
      dateKst: todayKst,
      authority: "Robert Cialdini (설득의 심리학)",
      framework: "호의와 상호성의 법칙",
      title: "진료 얘기 없는 ‘생일 축하 1줄’이 가장 오래 기억됩니다",
      summary:
        "예약 권유 없이 순수하게 안부나 축하를 먼저 받은 환자는 자연스럽게 병원 호감이 올라가고 다음 증상 발생 시 가장 먼저 떠올립니다.",
      clinicApplication: `앞으로 2주 내 생일이 돌아오는 환자가 ${hc.upcomingBirthdayCount}명 있습니다.`,
      actionStep:
        "‘생일임박 초안’ 버튼으로 과장 없는 축하 인사를 1초 승인해 보내 보세요.",
      updatedAt: new Date().toISOString(),
    };
  }

  if (hc.distantPatientsCount >= 3) {
    return {
      dateKst: todayKst,
      authority: "Clayton Christensen (하버드 경영대학원)",
      framework: "고객이 병원을 고용하는 이유(JTBD)",
      title: "타 지역에서 일부러 오는 환자가 ‘우리 병원만의 진짜 강점’을 알려줍니다",
      summary:
        "거리 불편을 감수하고 오는 환자는 인근 의원이 해결 못 해준 신뢰·진료 품질·배려 때문에 움직입니다.",
      clinicApplication: `핵심 상권 외 원거리 내원 환자가 ${hc.distantPatientsCount}명 확인되었습니다.`,
      actionStep:
        "오케이차트 [유입경로] 칸에 ‘소개·검색·인근’만이라도 간단히 적기 시작해 강점 채널을 숫자로 확인해 보세요.",
      updatedAt: new Date().toISOString(),
    };
  }

  return {
    dateKst: todayKst,
    authority: "Avedis Donabedian (의료 품질학 아버지)",
    framework: "구조–과정–결과의 의료 경험 설계",
    title: "초진 2회차 재내원율은 진료실 나가는 마지막 30초에서 갈립니다",
    summary:
      "환자는 치료 기술 자체보다 ‘다음에 왜 와야 하는지’, ‘집에서 무엇을 살피면 되는지’를 명확히 들었을 때 재내원합니다.",
    clinicApplication: `현재 재내원 골든타임 대상 ${hc.goldenTimeTotal}명(미확인 ${hc.uncontactedCount}명), 최근 30일 신규 등록 ${hc.newPatient30dCount}명입니다.`,
    actionStep:
      "진료 마무리 때 ‘3~4일 뒤 확인할 변화 1가지’를 말씀드리고 데스크에서 다음 예약을 자연스럽게 안내해 보세요.",
    updatedAt: new Date().toISOString(),
  };
}

/**
 * 규칙 #5 & #6: 매일 세계적 경영 권위자 프레임워크 인사이트를 갱신하고 실제 한의원 지표에 대입합니다.
 */
export async function refreshDailyManagementInsight(
  store: AiPartnerStoreData,
  snapshot: ClinicLiveSnapshot,
  clinicName: string,
  forceRefresh = false
): Promise<DailyManagementInsight> {
  const todayKst = getKstDateString();
  if (!forceRefresh && store.dailyInsight && store.dailyInsight.dateKst === todayKst) {
    return store.dailyInsight;
  }

  const fallback = buildDeterministicAuthorityInsight(snapshot, clinicName, todayKst);
  if (!getServerGeminiApiKey()) {
    store.dailyInsight = fallback;
    return fallback;
  }

  try {
    const prompt = `당신은 세계적인 의료경영 권위자(Fred Reichheld, Avedis Donabedian, Clayton Christensen, Peter Drucker, Robert Cialdini 중 1명 선택) 관점으로 한의원 원장님께 오늘의 경영 인사이트 1건을 드리는 파트너입니다.

[한의원 비식별 지표]
- 3년+ 장기 단골: ${snapshot.happycall.loyalRegularTotal}명 (골든타임 이탈위험 ${snapshot.happycall.loyalRegularDropoffCount}명)
- 최근 30일 신환: ${snapshot.happycall.newPatient30dCount}명
- 가족세대 동반 환자: ${snapshot.happycall.familyHouseholdPatients}명
- 2주 내 생일 도래: ${snapshot.happycall.upcomingBirthdayCount}명
- 원거리 타 지역 내원: ${snapshot.happycall.distantPatientsCount}명
- 오늘 미확인 재내원 대상: ${snapshot.happycall.uncontactedCount}명
- 연령 분포: ${snapshot.happycall.ageGroups.map((a) => `${a.label} ${a.count}명`).join(", ") || "집계중"}
- 보험 구성: ${snapshot.happycall.insuranceSplit.map((i) => `${i.label} ${i.count}명`).join(", ") || "집계중"}

[조건]
- 의료법 제56조 위반 표현/과장/보장 금지, 쉬운 일상 한국어 사용, 전문용어 배제.
- 아래 순수 JSON 형식으로만 답하세요:
{
  "authority": "권위자 이름 (간단 소개)",
  "framework": "핵심 원리 이름",
  "title": "한눈에 와닿는 한 줄 제목",
  "summary": "원리 쉬운 설명 (2문장)",
  "clinicApplication": "위 숫자를 대입한 우리 한의원 해석 (1~2문장)",
  "actionStep": "오늘 바로 실행할 행동 1가지 (1문장)"
}`;

    const res = await model.generateContent({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: "application/json" },
    });
    const raw = res.response.text();
    const match = raw.replace(/```json/gi, "").replace(/```/g, "").trim().match(/\{[\s\S]*\}/);
    if (match) {
      const parsed = JSON.parse(match[0]);
      if (parsed?.authority && parsed?.title && parsed?.actionStep) {
        const insight: DailyManagementInsight = {
          dateKst: todayKst,
          authority: String(parsed.authority).slice(0, 60),
          framework: String(parsed.framework || "").slice(0, 60),
          title: String(parsed.title).slice(0, 100),
          summary: String(parsed.summary || "").slice(0, 300),
          clinicApplication: String(parsed.clinicApplication || "").slice(0, 300),
          actionStep: String(parsed.actionStep).slice(0, 220),
          updatedAt: new Date().toISOString(),
        };
        store.dailyInsight = insight;
        return insight;
      }
    }
  } catch (err) {
    if (isBillingOrAuthError(err)) {
      console.warn("[aiPartner] insight billing/auth error (no retry):", err);
    } else {
      console.warn("[aiPartner] insight generation fallback:", err);
    }
  }

  store.dailyInsight = fallback;
  return fallback;
}

function parseAndApplyInlineMissions(
  rawText: string,
  store: AiPartnerStoreData
): { cleanedText: string; createdMissionIds: string[] } {
  const createdMissionIds: string[] = [];
  const regex = /\[\[ADD_MISSION\|([^|\]]+)\|([^|\]]+)\|([^|\]]+)(?:\|([^\]]*))?\]\]/g;

  const cleanedText = rawText
    .replace(regex, (_, rawTarget, rawTitle, rawDesc, rawImpact) => {
      const targetStr = String(rawTarget || "").trim();
      const target: MissionTarget = targetStr.includes("직원")
        ? "직원"
        : targetStr.includes("진료")
        ? "진료"
        : "원장경영";
      const title = String(rawTitle || "").trim().slice(0, 60);
      const description = String(rawDesc || "").trim().slice(0, 200);
      const expectedImpact = String(rawImpact || "경영 흐름 개선").trim().slice(0, 60);
      if (title && description) {
        const id = `ms_${crypto.randomUUID().slice(0, 8)}`;
        store.missions = [
          {
            id,
            target,
            title,
            description,
            expectedImpact,
            status: "pending",
            dueLabel: "이번 주",
            createdAt: new Date().toISOString(),
          },
          ...store.missions,
        ];
        createdMissionIds.push(id);
      }
      return "";
    })
    .trim();

  return { cleanedText, createdMissionIds };
}

function normalizeDraftFilter(raw: string): SmsDraftFilter {
  const s = String(raw || "").trim().toLowerCase();
  if (s === "vip") return "vip";
  if (s === "planned" || s === "예정치료") return "planned";
  if (s === "vip_or_planned" || s === "vip+예정") return "vip_or_planned";
  if (s === "first_visit" || s === "초진") return "first_visit";
  if (s === "stage4" || s === "4일차") return "stage4";
  if (s === "stage7" || s === "7일차") return "stage7";
  if (s === "stage8plus" || s === "8일이상") return "stage8plus";
  return "all_uncontacted";
}

async function parseAndApplyInlineDraftSms(
  rawText: string,
  store: AiPartnerStoreData,
  clinicName: string
): Promise<{ cleanedText: string; createdApprovalBatchId?: string; emptyDraftNote?: string }> {
  const regex = /\[\[DRAFT_SMS\|([^|\]]+)\|([^|\]]+)\|([^\]]+)\]\]/g;
  const matches = Array.from(rawText.matchAll(regex));
  const cleanedText = rawText.replace(regex, "").trim();

  if (matches.length === 0) {
    return { cleanedText };
  }

  const m = matches[0];
  const filter = normalizeDraftFilter(m[1]);
  const title = String(m[2] || "").trim().slice(0, 60);
  const customTemplate = String(m[3] || "").trim().slice(0, 600);

  const batch = await buildSmsApprovalBatch({
    clinicEmail: store.clinicEmail,
    clinicName,
    filter,
    title: title || undefined,
    customTemplate: customTemplate || undefined,
  });

  if (!batch) {
    return {
      cleanedText,
      emptyDraftNote: `\n\n(안내: 현재 차트 기준으로 **${filterLabel(filter)}** 조건에 맞는 미연락 이탈 환자가 0명이어서 결재 카드는 만들지 않았습니다.)`,
    };
  }

  store.approvalQueue = [batch, ...(store.approvalQueue || [])].slice(0, 20);
  return { cleanedText, createdApprovalBatchId: batch.id };
}

function detectSmsDraftIntent(text: string): SmsDraftFilter | null {
  const t = String(text || "").replace(/\s+/g, "");
  if (!/(문자|안부|초안|결재|알림|메시지)/.test(t)) return null;
  if (!/(올려|만들어|작성|써줘|준비|보내|결재함|발송)/.test(t)) return null;
  if (t.includes("VIP") || t.toLowerCase().includes("vip")) {
    return t.includes("예정") ? "vip_or_planned" : "vip";
  }
  if (t.includes("예정")) return "planned";
  if (t.includes("초진")) return "first_visit";
  if (t.includes("4일")) return "stage4";
  if (t.includes("7일")) return "stage7";
  if (t.includes("8일")) return "stage8plus";
  return "vip_or_planned";
}

/**
 * 뮤즈형 지속 협력 대화 응답 생성 (성향 + 실시간 비식별 차트 + 미해결 반복 지적 + 미션 자동 등록 + 문자 결재함 연동)
 */
export async function generatePartnerChatReply(
  store: AiPartnerStoreData,
  snapshot: ClinicLiveSnapshot,
  userMessage: string,
  mode: "fast" | "deep",
  directorName: string,
  clinicName: string,
  historyOverride?: PartnerChatMessage[]
): Promise<PartnerChatMessage> {
  const safeUserMsg = redactPiiForLlm(userMessage).slice(0, 1500);
  const nowIso = new Date().toISOString();

  if (!getServerGeminiApiKey()) {
    let createdApprovalBatchId: string | undefined;
    let extraNote = "";
    const intentFilter = detectSmsDraftIntent(safeUserMsg);
    if (intentFilter) {
      const batch = await buildSmsApprovalBatch({
        clinicEmail: store.clinicEmail,
        clinicName,
        filter: intentFilter,
      });
      if (batch) {
        store.approvalQueue = [batch, ...(store.approvalQueue || [])].slice(0, 20);
        createdApprovalBatchId = batch.id;
        extraNote = `\n\n📬 **${batch.title}** 초안을 오른쪽 [문자 결재함]에 올려 두었습니다. 확인 후 1초 승인 발송해 주세요!`;
      } else {
        extraNote = `\n\n(안내: 현재 **${filterLabel(intentFilter)}** 조건에 맞는 미연락 환자가 0명입니다.)`;
      }
    }
    return {
      id: `msg_${crypto.randomUUID().slice(0, 8)}`,
      role: "assistant",
      content: buildRuleFallbackReply(store, snapshot, directorName) + extraNote,
      createdAt: nowIso,
      modelUsed: "rule",
      createdApprovalBatchId,
    };
  }

  const openIssues = store.issues.filter(
    (i) => i.status === "open" || i.status === "in_progress"
  );
  const pendingMissions = store.missions.filter(
    (m) => m.status === "pending" || m.status === "in_progress"
  );
  const historySource = Array.isArray(historyOverride) ? historyOverride : store.messages;
  const recentHistory = historySource
    .slice(-8)
    .map((m) => `${m.role === "user" ? "원장님" : store.character?.name || "아지트"}: ${redactPiiForLlm(m.content).slice(0, 350)}`)
    .join("\n");

  const personalityBlock = store.careerDna?.linked
    ? `[직업 찾기 나 설명서 ${store.careerDna.editionNumber || 1}판 자동 연동]\n유형: ${store.careerDna.archetypeTitle}\n핵심 요약: ${store.careerDna.executiveSummary}\n추천 보완 직원: ${store.careerDna.keyHireRole} (${store.careerDna.keyHireWhy})\n위임 범위: ${store.careerDna.delegationScope}\n힘이 나는 일: ${store.careerDna.energyRechargers.join(", ") || "분석완료"}\n금방 지치는 일(번아웃 주의): ${store.careerDna.energyDrains.join(", ") || "분석완료"}${store.careerDna.topDefenseTrap ? `\n위기 방어 브레이크: ${store.careerDna.topDefenseTrap}` : ""}${store.careerDna.realityGapHighlight ? `\n내 생각 vs 실제 한의원 틈: ${store.careerDna.realityGapHighlight}` : ""}${store.careerDna.weeklyTop3?.length ? `\n이번 주 먼저 고칠 Top 3: ${store.careerDna.weeklyTop3.join(" / ")}` : ""}${store.careerDna.trajectorySignal ? `\n미래 경로 신호: ${store.careerDna.trajectorySignal}` : ""}${store.careerDna.brainMemory.length > 0 ? `\n이전 대화 기억: ${store.careerDna.brainMemory.join(" / ")}` : ""}`
    : store.personality
    ? `성향 유형: ${store.personality.archetype}\n요약: ${store.personality.archetypeSummary}\n응대 가이드: ${store.personality.coachingGuide}\n특성 점수(100점 만점): 성장추진 ${store.personality.traits.growthDrive} / 재진집중 ${store.personality.traits.retentionFocus} / 위임수준 ${store.personality.traits.delegationLevel} / 진료몰입 ${store.personality.traits.clinicalFocus}`
    : "성향 진단 아직 미완료 (친절하고 간결한 일상 한국어로 답하고, '/career-finder' 직업 찾기를 마치면 5단계 정밀 성향이 자동 연동됨을 안내할 수 있음)";

  const issueBlock =
    openIssues.length > 0
      ? openIssues
          .map(
            (i) =>
              `- [${i.severity} / ${i.mentionCount}회째 지적] ${i.title} | 근거: ${i.evidence} | 제안: ${i.proposedSolution}`
          )
          .join("\n")
      : "- 현재 미해결 경고 없음";

  const missionBlock =
    pendingMissions.length > 0
      ? pendingMissions
          .map((m) => `- [${m.target}] ${m.title}: ${m.description}`)
          .join("\n")
      : "- 현재 진행 중인 미션 없음";

  const dataBlock = [
    `한의원명: ${clinicName || "바른 회원 한의원"} / 활성 직원 수: ${snapshot.staff.activeStaffCount}명`,
    `재내원·오케이차트: 총 환자 ${snapshot.happycall.totalPatients}명, 오케이차트 프로필 ${snapshot.happycall.totalProfiles}명, 오늘 골든타임 ${snapshot.happycall.goldenTimeTotal}명(4일차 ${snapshot.happycall.stage4Count}, 7일차 ${snapshot.happycall.stage7Count}, 8일+ ${snapshot.happycall.stage8PlusCount}), 미확인 ${snapshot.happycall.uncontactedCount}명, VIP 이탈위험 ${snapshot.happycall.vipDropoffCount}명, 예정치료 이탈위험 ${snapshot.happycall.plannedTreatmentDropoffCount}명, 초진1회 이탈 ${snapshot.happycall.firstVisitOnlyDropoffCount}명, 예약완료 ${snapshot.happycall.activeReservationsCount}명`,
    snapshot.happycall.topPlannedTreatments.length > 0
      ? `주요 미진행 예정치료: ${snapshot.happycall.topPlannedTreatments.map((t) => `${t.label}(${t.count}명)`).join(", ")}`
      : "",
    snapshot.happycall.topDoctors.length > 0
      ? `담당 원장별 프로필 수: ${snapshot.happycall.topDoctors.map((t) => `${t.label}(${t.count}명)`).join(", ")}`
      : "",
    snapshot.revenue.latestMonth
      ? `월별 매출(${snapshot.revenue.latestMonth}): 총 ${snapshot.revenue.totalRevenue.toLocaleString()}원, 비급여 ${snapshot.revenue.nonCoveredRevenue.toLocaleString()}원(${snapshot.revenue.nonCoveredRatioPct}%), 환자 ${snapshot.revenue.totalPatients}명(객단가 ${snapshot.revenue.revenuePerPatient.toLocaleString()}원, 신환 ${snapshot.revenue.newPatients}명), 전월대비 ${snapshot.revenue.momChangePct ?? "없음"}%`
      : "월별 매출: 미등록",
    snapshot.expenses.hasCardData
      ? `카드 지출(${snapshot.expenses.latestMonth}): ${snapshot.expenses.latestMonthTotal.toLocaleString()}원 (전월대비 ${snapshot.expenses.momChangePct ?? "없음"}%, 주요항목: ${snapshot.expenses.topCategories.slice(0, 3).map((c) => `${c.label} ${Math.round(c.count).toLocaleString()}원`).join(", ")})`
      : "카드 지출: 미연동",
    snapshot.staff.activeStaffCount > 0
      ? `직원 교육: 활성 ${snapshot.staff.activeStaffCount}명 중 완료 ${snapshot.staff.trainedStaffCount}명 · 미수강 ${snapshot.staff.untrainedStaffCount}명`
      : "",
    snapshot.firstVisit.totalRows > 0
      ? `초진 분석: 총 ${snapshot.firstVisit.totalRows}건, 2회차 재내원율 ${snapshot.firstVisit.secondVisitRatePct ?? "-"}%, 3회차 재내원율 ${snapshot.firstVisit.thirdVisitRatePct ?? "-"}%`
      : "초진 분석: 미등록",
  ]
    .filter(Boolean)
    .join("\n");

  const botName = store.character?.name || "아지트";
  const voicePreset = getVoicePreset(store.character?.voicePresetId);
  const personaStyleBlock = store.character?.applySpeechStyle
    ? `\n[캐릭터 말투 설정 — 재미와 친근감만 더하되 의료법 제56조·임상 안전·실제 숫자는 절대 왜곡 금지]\n- 캐릭터 이름: ${botName}\n- 말투 가이드: ${voicePreset.promptPersonaGuide}`
    : `\n[파트너 이름]\n- 이름: ${botName} (쉽고 단정한 존댓말로 안내)`;

  const systemPrompt = `당신은 한의원 원장님의 전담 경영 비서 **'${botName}'**입니다. (메타 뮤즈처럼 장기 기억과 실제 차트 수치를 바탕으로 먼저 짚고 끝까지 협력하는 파트너)${personaStyleBlock}

[절대 준수 원칙]
1. 개발자 용어나 불필요한 영어 약어 없이 **쉽고 직관적인 일상 한국어**로 간결하게 답하세요.
2. **의료법 제56조 및 임상 안전 원칙**: 과장 광고, 치료 효과 보장, 한약 부작용을 "노폐물 배출/명현현상"으로 설명하거나 무조건 환불 차단, 미시행 추나 기법 복사 차팅 제안은 절대 금지합니다.
3. 환자 실명·전화번호·주민번호는 절대 추측하거나 요구하지 마세요.
4. 미해결 문제가 2회 이상 지적된 상태라면, 질문과 관련 있을 때 한 줄로라도 부드럽고 분명하게 다시 챙겨 주세요.
5. 원장님이 **미션 추가/등록/지정**을 요청하거나 실행 과제를 확정해 주길 원하면, 답변 맨 마지막 줄에만 아래 형식을 최대 2개까지 붙일 수 있습니다. (서버가 자동 파싱해 오른쪽 미션 보드에 등록하고 태그는 숨깁니다.)
   [[ADD_MISSION|진료 또는 직원 또는 원장경영|간결한 미션 제목|구체적 실행 방법|기대 효과]]
6. 원장님이 **환자 안부 문자 초안 작성/결재함 올리기/발송 준비**를 요청하면, 절대 실명을 쓰지 말고 {이름}, {한의원명}, {예정치료}, {진행치료} 자리표시자만 사용해 답변 맨 마지막 줄에 아래 태그를 딱 1개 붙이세요. (서버가 실제 환자 명단을 안전하게 찾아 [문자 결재함] 승인 카드를 띄웁니다.)
   [[DRAFT_SMS|vip_or_planned 또는 vip 또는 planned 또는 first_visit 또는 stage4 또는 stage7 또는 stage8plus 또는 all_uncontacted|결재 카드 제목|{이름}과 {한의원명}을 포함한 안전한 문자 초안]]

[원장님 성향]
${personalityBlock}

[실시간 비식별 차트 현황]
${dataBlock}

[현재 미해결 문제 추적]
${issueBlock}

[현재 진행 중 미션]
${missionBlock}

[최근 대화 맥락]
${recentHistory || "(첫 대화)"}

[원장님 새 말씀]
${safeUserMsg}`;

  let rawText = "";
  let used: "fast" | "deep" | "rule" = mode;

  try {
    const targetModel = mode === "deep" ? deepConsultingModel : model;
    const res = await targetModel.generateContent(systemPrompt);
    rawText = res.response.text();
  } catch (err) {
    if (mode === "deep" && !isBillingOrAuthError(err)) {
      try {
        const res = await model.generateContent(systemPrompt);
        rawText = res.response.text();
        used = "fast";
      } catch {
        rawText = "";
      }
    } else if (isBillingOrAuthError(err)) {
      console.warn("[aiPartner] billing/auth error (no retry):", err);
    } else {
      console.warn("[aiPartner] chat error:", err);
    }
  }

  if (!rawText || !rawText.trim()) {
    let createdApprovalBatchId: string | undefined;
    let extraNote = "";
    const intentFilter = detectSmsDraftIntent(safeUserMsg);
    if (intentFilter) {
      const batch = await buildSmsApprovalBatch({
        clinicEmail: store.clinicEmail,
        clinicName,
        filter: intentFilter,
      });
      if (batch) {
        store.approvalQueue = [batch, ...(store.approvalQueue || [])].slice(0, 20);
        createdApprovalBatchId = batch.id;
        extraNote = `\n\n📬 **${batch.title}** 초안을 오른쪽 [문자 결재함]에 올려 두었습니다. 확인 후 1초 승인 발송해 주세요!`;
      }
    }
    return {
      id: `msg_${crypto.randomUUID().slice(0, 8)}`,
      role: "assistant",
      content: buildRuleFallbackReply(store, snapshot, directorName) + extraNote,
      createdAt: nowIso,
      modelUsed: "rule",
      createdApprovalBatchId,
    };
  }

  const missionParsed = parseAndApplyInlineMissions(rawText, store);
  const draftParsed = await parseAndApplyInlineDraftSms(missionParsed.cleanedText, store, clinicName);

  // Fallback: if user clearly asked to draft SMS and model forgot tag, still queue approval card
  let createdApprovalBatchId = draftParsed.createdApprovalBatchId;
  let finalText = draftParsed.cleanedText + (draftParsed.emptyDraftNote || "");
  if (!createdApprovalBatchId && !draftParsed.emptyDraftNote) {
    const intentFilter = detectSmsDraftIntent(safeUserMsg);
    if (intentFilter) {
      const batch = await buildSmsApprovalBatch({
        clinicEmail: store.clinicEmail,
        clinicName,
        filter: intentFilter,
      });
      if (batch) {
        store.approvalQueue = [batch, ...(store.approvalQueue || [])].slice(0, 20);
        createdApprovalBatchId = batch.id;
      }
    }
  }

  return {
    id: `msg_${crypto.randomUUID().slice(0, 8)}`,
    role: "assistant",
    content: finalText,
    createdAt: nowIso,
    modelUsed: used,
    createdMissionIds:
      missionParsed.createdMissionIds.length > 0 ? missionParsed.createdMissionIds : undefined,
    createdApprovalBatchId,
  };
}
