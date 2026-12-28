import crypto from "crypto";
import { readPrivateJson, writePrivateJson } from "@/lib/privateJsonStore";
import {
  emailToSafeFolder,
  getKstDateString,
  redactPiiForLlm,
  supabaseAdmin,
} from "@/lib/serverSecurity";
import { evaluateHappyCallStage, getKstTodayDate } from "@/lib/holidayUtils";
import { getActiveReservationsCount, readClinicHappyCallStore } from "@/lib/happycallStore";
import { readWorkspaceFromStorage } from "@/lib/firstVisitServerAuth";
import { getNormalizedDonguibogamTotal } from "@/lib/aiFallback";
import {
  deepConsultingModel,
  getServerGeminiApiKey,
  isBillingOrAuthError,
  model,
} from "@/lib/gemini";
import type {
  AiPartnerStoreData,
  ClinicLiveSnapshot,
  ClinicMission,
  DirectorArchetype,
  DirectorPersonalityAnswers,
  DirectorPersonalityProfile,
  IssueCategory,
  IssueSeverity,
  LabelCountItem,
  MissionTarget,
  PartnerChatMessage,
  TrackedIssue,
} from "@/types/aiPartner";

function aiPartnerStoragePath(clinicEmail: string): string {
  return `ai-partner/clinics/${emailToSafeFolder(clinicEmail)}.json`;
}

function defaultStoreData(clinicEmail: string): AiPartnerStoreData {
  return {
    clinicEmail: clinicEmail.toLowerCase().trim(),
    personality: null,
    issues: [],
    missions: [],
    messages: [],
    lastProactiveScanAt: null,
    lastProactiveScanDateKst: null,
    lastSnapshot: null,
    updatedAt: new Date().toISOString(),
  };
}

export async function readAiPartnerStore(clinicEmail: string): Promise<AiPartnerStoreData> {
  const cleanEmail = clinicEmail.toLowerCase().trim();
  const base = defaultStoreData(cleanEmail);
  const raw = await readPrivateJson<Partial<AiPartnerStoreData>>(
    aiPartnerStoragePath(cleanEmail),
    base
  );
  return {
    clinicEmail: cleanEmail,
    personality: raw?.personality?.completed ? raw.personality : null,
    issues: Array.isArray(raw?.issues) ? raw.issues : [],
    missions: Array.isArray(raw?.missions) ? raw.missions : [],
    messages: Array.isArray(raw?.messages) ? raw.messages : [],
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
    issues: (store.issues || []).slice(0, 40),
    missions: (store.missions || []).slice(0, 50),
    updatedAt: new Date().toISOString(),
  };
  await writePrivateJson(aiPartnerStoragePath(store.clinicEmail), trimmed);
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
    },
    firstVisit: {
      totalRows: 0,
      secondVisitRatePct: null,
      thirdVisitRatePct: null,
      topRoutes: [],
    },
    staff: {
      activeStaffCount: 0,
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

    for (const prof of Object.values(profiles)) {
      if (prof?.doctor) {
        doctorMap.set(prof.doctor, (doctorMap.get(prof.doctor) || 0) + 1);
      }
      if (prof?.visit_route) {
        routeMap.set(prof.visit_route, (routeMap.get(prof.visit_route) || 0) + 1);
      }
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

  // Source 4: Staff count
  try {
    const { data: staffRows } = await supabaseAdmin
      .from("staff_accounts")
      .select("phone, is_blocked")
      .eq("parent_email", cleanEmail);
    if (Array.isArray(staffRows)) {
      snapshot.staff.activeStaffCount = staffRows.filter((s) => !s.is_blocked).length;
    }
  } catch (err) {
    console.warn("[aiPartner] staff snapshot skipped:", err);
  }

  snapshot.hasAnyChartData =
    snapshot.dataSources.happycall ||
    snapshot.dataSources.okchartProfiles ||
    snapshot.dataSources.clinicMetrics ||
    snapshot.dataSources.firstVisit;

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
        "데스크 마감 5분 전 엑셀을 올리거나 바른 데스크 폴더 자동 감시를 켜 두면 매일 최신 상태로 진단됩니다.",
      actionLink: "/happycall",
      actionLabel: "업데이트하러 가기",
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
        "진료 마감 5분 전에 오케이차트 22개 항목 엑셀을 추출해 아지트 재내원 화면(또는 바른 데스크 폴더)에 올려 주세요.",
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

  if (p) {
    lines.push(
      `${directorName} 원장님, 안녕하세요. **${p.archetype}** 기준에 맞춰 오늘 한의원 차트를 먼저 점검했습니다.`
    );
  } else {
    lines.push(
      `${directorName} 원장님, 안녕하세요. 오늘 한의원 차트 상태를 먼저 훑어보았습니다. (위쪽 **1분 원장님 성향 진단**을 마치시면 원장님께 딱 맞는 말투와 미션으로 더 정확하게 도와드립니다.)`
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

/**
 * 뮤즈형 지속 협력 대화 응답 생성 (성향 + 실시간 비식별 차트 + 미해결 반복 지적 + 미션 자동 등록)
 */
export async function generatePartnerChatReply(
  store: AiPartnerStoreData,
  snapshot: ClinicLiveSnapshot,
  userMessage: string,
  mode: "fast" | "deep",
  directorName: string,
  clinicName: string
): Promise<PartnerChatMessage> {
  const safeUserMsg = redactPiiForLlm(userMessage).slice(0, 1500);
  const nowIso = new Date().toISOString();

  if (!getServerGeminiApiKey()) {
    return {
      id: `msg_${crypto.randomUUID().slice(0, 8)}`,
      role: "assistant",
      content: buildRuleFallbackReply(store, snapshot, directorName),
      createdAt: nowIso,
      modelUsed: "rule",
    };
  }

  const openIssues = store.issues.filter(
    (i) => i.status === "open" || i.status === "in_progress"
  );
  const pendingMissions = store.missions.filter(
    (m) => m.status === "pending" || m.status === "in_progress"
  );
  const recentHistory = store.messages
    .slice(-8)
    .map((m) => `${m.role === "user" ? "원장님" : "바른 AI 파트너"}: ${redactPiiForLlm(m.content).slice(0, 350)}`)
    .join("\n");

  const personalityBlock = store.personality
    ? `성향 유형: ${store.personality.archetype}\n요약: ${store.personality.archetypeSummary}\n응대 가이드: ${store.personality.coachingGuide}\n특성 점수(100점 만점): 성장추진 ${store.personality.traits.growthDrive} / 재진집중 ${store.personality.traits.retentionFocus} / 위임수준 ${store.personality.traits.delegationLevel} / 진료몰입 ${store.personality.traits.clinicalFocus}`
    : "성향 진단 아직 미완료 (친절하고 간결한 일상 한국어로 답하고, 한 번쯤 상단 1분 성향 진단을 권유할 수 있음)";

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
      ? `월별 매출(${snapshot.revenue.latestMonth}): 총 ${snapshot.revenue.totalRevenue.toLocaleString()}원, 비급여 ${snapshot.revenue.nonCoveredRevenue.toLocaleString()}원(${snapshot.revenue.nonCoveredRatioPct}%), 환자 ${snapshot.revenue.totalPatients}명(신환 ${snapshot.revenue.newPatients}명), 전월대비 ${snapshot.revenue.momChangePct ?? "없음"}%`
      : "월별 매출: 미등록",
    snapshot.firstVisit.totalRows > 0
      ? `초진 분석: 총 ${snapshot.firstVisit.totalRows}건, 2회차 재내원율 ${snapshot.firstVisit.secondVisitRatePct ?? "-"}%, 3회차 재내원율 ${snapshot.firstVisit.thirdVisitRatePct ?? "-"}%`
      : "초진 분석: 미등록",
  ]
    .filter(Boolean)
    .join("\n");

  const systemPrompt = `당신은 한의원 원장님의 전담 경영 비서 **'바른 AI 파트너'**입니다. (메타 뮤즈처럼 장기 기억과 실제 차트 수치를 바탕으로 먼저 짚고 끝까지 협력하는 파트너)

[절대 준수 원칙]
1. 개발자 용어나 불필요한 영어 약어 없이 **쉽고 직관적인 일상 한국어**로 간결하게 답하세요.
2. **의료법 제56조 및 임상 안전 원칙**: 과장 광고, 치료 효과 보장, 한약 부작용을 "노폐물 배출/명현현상"으로 설명하거나 무조건 환불 차단, 미시행 추나 기법 복사 차팅 제안은 절대 금지합니다.
3. 환자 실명·전화번호·주민번호는 절대 추측하거나 요구하지 마세요.
4. 미해결 문제가 2회 이상 지적된 상태라면, 질문과 관련 있을 때 한 줄로라도 부드럽고 분명하게 다시 챙겨 주세요.
5. 원장님이 **미션 추가/등록/지정**을 요청하거나 실행 과제를 확정해 주길 원하면, 답변 맨 마지막 줄에만 아래 형식을 최대 2개까지 붙일 수 있습니다. (서버가 자동 파싱해 오른쪽 미션 보드에 등록하고 태그는 숨깁니다.)
   [[ADD_MISSION|진료 또는 직원 또는 원장경영|간결한 미션 제목|구체적 실행 방법|기대 효과]]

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
    return {
      id: `msg_${crypto.randomUUID().slice(0, 8)}`,
      role: "assistant",
      content: buildRuleFallbackReply(store, snapshot, directorName),
      createdAt: nowIso,
      modelUsed: "rule",
    };
  }

  const { cleanedText, createdMissionIds } = parseAndApplyInlineMissions(rawText, store);
  return {
    id: `msg_${crypto.randomUUID().slice(0, 8)}`,
    role: "assistant",
    content: cleanedText,
    createdAt: nowIso,
    modelUsed: used,
    createdMissionIds: createdMissionIds.length > 0 ? createdMissionIds : undefined,
  };
}
