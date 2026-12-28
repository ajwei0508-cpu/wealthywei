export interface MenuPermissionUserInput {
  email?: string | null;
  role?: string | null;
  approvalStatus?: string | null;
  approvedCategories?: string[] | null;
  approvedCategory?: string | null;
  isBlocked?: boolean | null;
}

export interface ClinicMenuPermissions {
  isMaster: boolean;
  isStaff: boolean;
  isApproved: boolean;
  isBlocked: boolean;
  // 기존 5대 카테고리별 승인 상태 (100% 동일 기준 유지)
  isConsultingApproved: boolean;
  isTreatmentApproved: boolean;
  isOpeningApproved: boolean;
  isPrescriptionApproved: boolean;
  isLiftingApproved: boolean;
  // 메뉴별 활성화(잠금 해제) 여부
  canUseAiPartner: boolean;
  canUseCards: boolean;
  canUseCareerFinder: boolean;
  canUseRequests: boolean;
  canUseNotices: boolean;
  canUseStaffSettings: boolean;
  canUseFirstVisit: boolean;
  canUseHappycall: boolean;
  canUseConsulting: boolean;
  canUseAiEmr: boolean;
  canUseMarketing: boolean;
  canUseOpening: boolean;
  canUseTreatment: boolean;
  canUsePrescription: boolean;
  canUseLifting: boolean;
  canUseMasterTools: boolean;
  // 표시용 승인 배지 목록
  approvedLabels: string[];
}

const DEFAULT_MASTER_EMAIL = "wei0508@naver.com";

export function resolveClinicMenuPermissions(
  user?: MenuPermissionUserInput | null,
  masterEmailOverride?: string
): ClinicMenuPermissions {
  const masterEmail = (
    masterEmailOverride ||
    process.env.NEXT_PUBLIC_MASTER_EMAIL ||
    DEFAULT_MASTER_EMAIL
  ).toLowerCase();

  const email = String(user?.email || "").toLowerCase();
  const isMaster = Boolean(email) && email === masterEmail;
  const userRole = user?.role || "director";
  const isStaff = userRole === "staff";
  const userStatus = user?.approvalStatus || "pending";
  const isBlocked = Boolean(user?.isBlocked) || userStatus === "blocked";
  const isApproved = !isBlocked && userStatus === "approved";

  const approvedCategories = Array.isArray(user?.approvedCategories)
    ? user!.approvedCategories
    : [];
  const userCategory = String(user?.approvedCategory || "");

  const hasAny = (targets: string[]) =>
    targets.some((t) => approvedCategories.includes(t) || userCategory === t);

  const isConsultingApproved =
    isApproved && hasAny(["consulting", "바른컨설팅"]);

  const isTreatmentApproved =
    isApproved &&
    hasAny([
      "treatment",
      "treatment_no_download",
      "consulting",
      "바른진료법",
      "바른컨설팅",
    ]);

  const isOpeningApproved =
    isApproved &&
    hasAny(["opening", "consulting", "바른개원법", "바른컨설팅"]);

  const isPrescriptionApproved =
    isApproved &&
    hasAny(["prescription", "consulting", "바른처방법", "바른컨설팅"]);

  const isLiftingApproved =
    isApproved &&
    hasAny(["lifting", "consulting", "바른리프팅", "바른컨설팅"]);

  const directorBaseAccess = !isStaff && (isMaster || isApproved);

  const approvedLabels: string[] = [];
  if (isMaster) {
    approvedLabels.push("마스터 전체");
  } else if (!isStaff && isApproved) {
    if (isConsultingApproved) approvedLabels.push("컨설팅");
    if (isOpeningApproved && !isConsultingApproved) approvedLabels.push("개원법");
    if (isTreatmentApproved && !isConsultingApproved) approvedLabels.push("진료법");
    if (isPrescriptionApproved && !isConsultingApproved) approvedLabels.push("처방법");
    if (isLiftingApproved && !isConsultingApproved) approvedLabels.push("리프팅");
    if (approvedLabels.length === 0) approvedLabels.push("기본 승인");
  }

  return {
    isMaster,
    isStaff,
    isApproved,
    isBlocked,
    isConsultingApproved,
    isTreatmentApproved,
    isOpeningApproved,
    isPrescriptionApproved,
    isLiftingApproved,
    canUseAiPartner: directorBaseAccess,
    canUseCards: directorBaseAccess,
    canUseCareerFinder: directorBaseAccess,
    canUseRequests: isMaster || isApproved,
    canUseNotices: isMaster || isApproved,
    canUseStaffSettings: directorBaseAccess,
    canUseFirstVisit: isStaff || isMaster || isConsultingApproved,
    canUseHappycall: isStaff || isMaster || isConsultingApproved,
    canUseConsulting: !isStaff && (isMaster || isConsultingApproved),
    canUseAiEmr: !isStaff && (isMaster || isConsultingApproved),
    canUseMarketing: !isStaff && (isMaster || isConsultingApproved),
    canUseOpening: !isStaff && (isMaster || isOpeningApproved),
    canUseTreatment: !isStaff && (isMaster || isTreatmentApproved),
    canUsePrescription: !isStaff && (isMaster || isPrescriptionApproved),
    canUseLifting: !isStaff && (isMaster || isLiftingApproved),
    canUseMasterTools: isMaster,
    approvedLabels,
  };
}

export interface RouteAccessResult {
  allowed: boolean;
  requiredLabel?: string;
}

/**
 * URL 직접 입력 시에도 승인되지 않은 과정 페이지 접근을 철저히 차단
 * - 마스터: 전체 허용
 * - 직원: DashboardLayout의 기존 직원 허용 경로 규칙 그대로 유지
 * - 원장님: 승인된 카테고리에 해당하는 경로만 허용
 */
export function checkDirectorRouteAccess(
  pathname: string,
  perms: ClinicMenuPermissions
): RouteAccessResult {
  if (perms.isMaster || perms.isStaff) return { allowed: true };

  if (pathname.startsWith("/master") || pathname.startsWith("/admin")) {
    return { allowed: false, requiredLabel: "마스터 전용" };
  }
  if (pathname.startsWith("/first-visit")) {
    return perms.canUseFirstVisit
      ? { allowed: true }
      : { allowed: false, requiredLabel: "바른컨설팅 승인 (초진 시스템)" };
  }
  if (pathname.startsWith("/happycall")) {
    return perms.canUseHappycall
      ? { allowed: true }
      : { allowed: false, requiredLabel: "바른컨설팅 승인 (재내원 시스템)" };
  }
  if (pathname.startsWith("/emr")) {
    return perms.canUseAiEmr
      ? { allowed: true }
      : { allowed: false, requiredLabel: "바른컨설팅 승인 (AI 경영 분석)" };
  }
  if (
    pathname.startsWith("/director") ||
    pathname.startsWith("/herbal") ||
    pathname.startsWith("/jinmaek") ||
    pathname.startsWith("/employee") ||
    pathname.startsWith("/training-board")
  ) {
    return perms.canUseConsulting
      ? { allowed: true }
      : { allowed: false, requiredLabel: "바른컨설팅 승인" };
  }
  if (pathname.startsWith("/treatment")) {
    return perms.canUseTreatment
      ? { allowed: true }
      : { allowed: false, requiredLabel: "바른진료법 승인" };
  }
  if (pathname.startsWith("/prescription")) {
    return perms.canUsePrescription
      ? { allowed: true }
      : { allowed: false, requiredLabel: "바른처방법 승인" };
  }
  if (pathname.startsWith("/lifting")) {
    return perms.canUseLifting
      ? { allowed: true }
      : { allowed: false, requiredLabel: "바른 리프팅 승인" };
  }

  return { allowed: true };
}

