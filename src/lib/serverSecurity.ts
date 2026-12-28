import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { createClient } from "@supabase/supabase-js";
import { authOptions } from "@/lib/authOptions";

export const MASTER_EMAIL = (
  process.env.MASTER_EMAIL ||
  process.env.NEXT_PUBLIC_MASTER_EMAIL ||
  "wei0508@naver.com"
)
  .toLowerCase()
  .trim();

export const PRIVATE_NO_STORE_HEADERS: Record<string, string> = {
  "Cache-Control": "private, no-store, max-age=0",
  Pragma: "no-cache",
};

export function privateJsonResponse(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, { status, headers: PRIVATE_NO_STORE_HEADERS });
}

export const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export interface ClinicAuthOptions {
  allowStaff?: boolean;
  requireApproved?: boolean;
  requireMaster?: boolean;
}

export interface ClinicAuthSuccess {
  ok: true;
  session: any;
  role: string;
  isMaster: boolean;
  isStaff: boolean;
  loggedInEmail: string;
  clinicEmail: string;
  staffPhone: string | null;
  clinicName: string;
  realName: string;
}

export interface ClinicAuthFailure {
  ok: false;
  status: number;
  error: string;
  response: NextResponse;
}

export type ClinicAuthResult = ClinicAuthSuccess | ClinicAuthFailure;

function fail(status: number, error: string): ClinicAuthFailure {
  return {
    ok: false,
    status,
    error,
    response: NextResponse.json({ error }, { status }),
  };
}

/**
 * Central API authorization guard:
 * - Enforces authentication (401)
 * - Enforces real-time staff block/deletion revocation (403)
 * - Enforces director approval status (403) — prevents self-invite bypass
 * - Enforces master-only access when requested (403)
 * - Always resolves tenant-isolated clinicEmail
 */
export async function requireClinicAuth(
  opts: ClinicAuthOptions = {}
): Promise<ClinicAuthResult> {
  const { allowStaff = true, requireApproved = true, requireMaster = false } = opts;

  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return fail(401, "로그인이 필요합니다.");
  }

  const loggedInEmail = session.user.email.toLowerCase().trim();
  const role = String((session.user as any)?.role || "director");
  const isStaff = role === "staff";
  const isMaster = !isStaff && loggedInEmail === MASTER_EMAIL;

  if (requireMaster && !isMaster) {
    return fail(403, "마스터 관리자 전용 기능입니다.");
  }

  if (isStaff) {
    if (!allowStaff) {
      return fail(403, "원장님 계정 전용 기능입니다. 직원 계정은 접근할 수 없습니다.");
    }

    const sessionPhone = String((session.user as any)?.phone || "").replace(/[^0-9]/g, "");
    const emailPhoneMatch = loggedInEmail.match(/^staff_(\d+)@/);
    const lookupPhone = sessionPhone || (emailPhoneMatch ? emailPhoneMatch[1] : "");

    if (!lookupPhone) {
      return fail(403, "유효하지 않은 직원 계정입니다.");
    }

    const { data: staffRow, error: staffErr } = await supabaseAdmin
      .from("staff_accounts")
      .select("parent_email, phone, name, clinic_name, is_blocked")
      .eq("phone", lookupPhone)
      .single();

    if (staffErr || !staffRow) {
      return fail(403, "삭제되었거나 존재하지 않는 직원 계정입니다.");
    }
    if (staffRow.is_blocked) {
      return fail(403, "보안 정책에 의해 접속이 차단된 직원 계정입니다.");
    }

    const clinicEmail = String(
      staffRow.parent_email || (session.user as any)?.parent_email || ""
    )
      .toLowerCase()
      .trim();

    if (!clinicEmail) {
      return fail(403, "소속 한의원 원장 계정을 확인할 수 없습니다.");
    }

    if (requireApproved && clinicEmail !== MASTER_EMAIL) {
      const { data: parentPerm } = await supabaseAdmin
        .from("user_permissions")
        .select("approval_status")
        .eq("user_email", clinicEmail)
        .single();

      if (parentPerm?.approval_status !== "approved") {
        return fail(403, "소속 한의원이 승인 대기 또는 제한 상태입니다.");
      }
    }

    return {
      ok: true,
      session,
      role,
      isMaster: false,
      isStaff: true,
      loggedInEmail,
      clinicEmail,
      staffPhone: staffRow.phone || lookupPhone,
      clinicName: staffRow.clinic_name || String((session.user as any)?.clinicName || ""),
      realName: staffRow.name || String((session.user as any)?.realName || session.user.name || "직원"),
    };
  }

  // Director / Master
  if (requireApproved && !isMaster) {
    const { data: perm } = await supabaseAdmin
      .from("user_permissions")
      .select("approval_status, clinic_name, real_name")
      .eq("user_email", loggedInEmail)
      .single();

    if (!perm || perm.approval_status !== "approved") {
      return fail(403, "관리자 승인 후 이용 가능한 기능입니다.");
    }

    return {
      ok: true,
      session,
      role,
      isMaster: false,
      isStaff: false,
      loggedInEmail,
      clinicEmail: loggedInEmail,
      staffPhone: null,
      clinicName: perm.clinic_name || String((session.user as any)?.clinicName || ""),
      realName: perm.real_name || String((session.user as any)?.realName || session.user.name || "원장님"),
    };
  }

  return {
    ok: true,
    session,
    role,
    isMaster,
    isStaff: false,
    loggedInEmail,
    clinicEmail: loggedInEmail,
    staffPhone: null,
    clinicName: String((session.user as any)?.clinicName || (isMaster ? "바른한의원" : "")),
    realName: String((session.user as any)?.realName || session.user.name || (isMaster ? "최고 관리자" : "원장님")),
  };
}

export async function requireMaster(): Promise<ClinicAuthResult> {
  return requireClinicAuth({
    allowStaff: false,
    requireApproved: false,
    requireMaster: true,
  });
}

/**
 * Sanitize a single storage path segment to prevent Path Traversal (../, \, null bytes).
 */
export function sanitizeStorageSegment(input: string): string {
  const raw = String(input ?? "").trim();
  if (!raw || raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("\0")) {
    return "";
  }
  const cleaned = raw.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/^\.+/, "");
  return cleaned.slice(0, 80);
}

/**
 * Mask common Korean PII patterns before sending text to external LLMs.
 */
export function redactPiiForLlm(text: string): string {
  if (!text) return "";
  return String(text)
    // Korean Resident Registration Number (RRN)
    .replace(/\b\d{6}[-\s]?[1-8]\d{6}\b/g, "[주민번호마스킹]")
    // Korean mobile/landline phone numbers
    .replace(/\b01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}\b/g, "[연락처마스킹]")
    .replace(/\b0\d{1,2}[-\s.]?\d{3,4}[-\s.]?\d{4}\b/g, "[연락처마스킹]")
    // Email addresses
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[이메일마스킹]");
}

/**
 * Validate external URL against SSRF risks and strict hostname allowlist.
 */
export function validateSafeExternalUrl(
  rawUrl: string,
  allowedHostSuffixes: string[]
): URL | null {
  try {
    const parsed = new URL(String(rawUrl || "").trim());
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }

    const host = parsed.hostname.toLowerCase();
    // Block localhost, loopback, metadata, private IPv4/IPv6 ranges
    if (
      host === "localhost" ||
      host === "0.0.0.0" ||
      host.endsWith(".local") ||
      host.includes(":") ||
      /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[0-1])\.)/.test(host)
    ) {
      return null;
    }

    const allowed = allowedHostSuffixes.some((suffix) => {
      const s = suffix.toLowerCase().replace(/^\.+/, "");
      return host === s || host.endsWith(`.${s}`);
    });
    if (!allowed) return null;

    return parsed;
  } catch {
    return null;
  }
}

/**
 * Return current date string in Korea Standard Time (KST, UTC+9): YYYY-MM-DD
 */
export function getKstDateString(date: Date = new Date()): string {
  const kst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  return kst.toISOString().split("T")[0];
}

/**
 * Return a Date object anchored at 00:00:00 representing today's KST calendar date,
 * safe regardless of whether the server runs in UTC (Vercel) or KST (local).
 */
export function getKstTodayDate(date: Date = new Date()): Date {
  const [y, m, d] = getKstDateString(date).split("-").map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

/**
 * Encode an email address safely for use as a storage folder name.
 */
export function emailToSafeFolder(email: string): string {
  return Buffer.from(email.toLowerCase().trim(), "utf8").toString("base64url");
}
