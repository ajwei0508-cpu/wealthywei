import { buildClinicLiveSnapshot, readAiPartnerStore } from "@/lib/aiPartnerEngine";
import {
  DirectorRealitySignals,
  emptyRealitySignals,
} from "@/lib/career-finder/engine/directorManualEngine";

/**
 * 실제 한의원 집계 지표만 비식별로 수집 (환자 실명·연락처·차트번호 PII 절대 미포함)
 */
export async function collectDirectorRealitySignals(
  ownerEmail: string,
  clinicName: string,
  directorName: string
): Promise<DirectorRealitySignals> {
  const fallback = emptyRealitySignals();
  try {
    const [snapshot, partnerStore] = await Promise.all([
      buildClinicLiveSnapshot(ownerEmail, clinicName, directorName).catch(() => null),
      readAiPartnerStore(ownerEmail).catch(() => null),
    ]);

    if (!snapshot && !partnerStore) return fallback;

    const hc = snapshot?.happycall;
    const rev = snapshot?.revenue;
    const staff = snapshot?.staff;
    const missions = partnerStore?.missions || [];
    const totalMissions = missions.length;
    const completedMissions = missions.filter((m) => m.status === "completed").length;
    const missionCompletionRate =
      totalMissions > 0 ? Math.round((completedMissions / totalMissions) * 100) : null;

    const issues = partnerStore?.issues || [];
    const repeatedIssueCount = issues.filter(
      (i) => (i.status === "open" || i.status === "in_progress") && (i.mentionCount || 0) >= 2
    ).length;
    const recentIssueTitles = issues
      .filter((i) => i.status === "open" || i.status === "in_progress")
      .slice(0, 5)
      .map((i) => i.title);

    const userMsgs = (partnerStore?.messages || []).filter((m) => m.role === "user");
    const delegationMentionCount = userMsgs.filter((m) =>
      /(직원|실장|채용|위임|맡기)/.test(m.content || "")
    ).length;

    const hasClinicData = Boolean(
      (hc && (hc.totalPatients > 0 || hc.lastSyncAt)) ||
        (rev && rev.totalRevenue !== null && rev.totalRevenue > 0) ||
        (staff && staff.activeStaffCount > 0) ||
        totalMissions > 0 ||
        userMsgs.length > 0
    );

    return {
      hasClinicData,
      totalPatients: hc?.totalPatients || 0,
      vipDropoffCount: hc?.vipDropoffCount || 0,
      plannedTreatmentDropoffCount: hc?.plannedTreatmentDropoffCount || 0,
      overdueCallCount: hc?.uncontactedCount || 0,
      daysSinceLastSync:
        typeof hc?.daysSinceLastSync === "number" ? hc.daysSinceLastSync : null,
      monthlyRevenue: rev && rev.totalRevenue > 0 ? rev.totalRevenue : null,
      nonCoveredRatio:
        rev && rev.totalRevenue > 0 && typeof rev.nonCoveredRatioPct === "number"
          ? Math.round(rev.nonCoveredRatioPct)
          : null,
      revenuePerPatient:
        rev && rev.totalRevenue > 0 && typeof rev.revenuePerPatient === "number"
          ? rev.revenuePerPatient
          : null,
      activeStaffCount: staff?.activeStaffCount || 0,
      untrainedStaffCount: staff?.untrainedStaffCount || 0,
      totalMissions,
      completedMissions,
      missionCompletionRate,
      repeatedIssueCount,
      aiChatUserTurns: userMsgs.length,
      delegationMentionCount,
      recentIssueTitles,
    };
  } catch (err) {
    console.warn("[career-finder] collectDirectorRealitySignals fallback:", err);
    return fallback;
  }
}
