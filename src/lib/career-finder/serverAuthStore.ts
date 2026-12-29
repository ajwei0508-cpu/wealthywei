import crypto from "crypto";
import { getServerSession } from "next-auth";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { authOptions } from "@/lib/authOptions";

export const CAREER_FINDER_PRIVATE_BUCKET = "career-finder-private";
const MAX_HISTORY_ITEMS = 50;

function deriveDirectorVaultKey(ownerEmail: string): Buffer {
  const baseSecret =
    process.env.NEXTAUTH_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "barun-career-finder-fallback-key-2026";
  return crypto
    .createHash("sha256")
    .update(`${baseSecret}:career-finder:${ownerEmail.toLowerCase().trim()}`)
    .digest();
}

export function encryptDirectorVaultJson(ownerEmail: string, data: unknown): string {
  const key = deriveDirectorVaultKey(ownerEmail);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([cipher.update(JSON.stringify(data), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return JSON.stringify({
    __enc: "aes-256-gcm-v1",
    iv: iv.toString("base64url"),
    tag: tag.toString("base64url"),
    data: enc.toString("base64url"),
  });
}

export function decryptDirectorVaultJson(ownerEmail: string, rawText: string): any {
  const parsed = JSON.parse(rawText);
  if (parsed && typeof parsed === "object" && parsed.__enc === "aes-256-gcm-v1") {
    const key = deriveDirectorVaultKey(ownerEmail);
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      key,
      Buffer.from(String(parsed.iv || ""), "base64url")
    );
    decipher.setAuthTag(Buffer.from(String(parsed.tag || ""), "base64url"));
    const dec = Buffer.concat([
      decipher.update(Buffer.from(String(parsed.data || ""), "base64url")),
      decipher.final(),
    ]);
    return JSON.parse(dec.toString("utf8"));
  }
  // Transparent backward compatibility for legacy plaintext JSON
  return parsed;
}

const MASTER_EMAIL = (
  process.env.NEXT_PUBLIC_MASTER_EMAIL ||
  process.env.MASTER_EMAIL ||
  "wei0508@naver.com"
)
  .toLowerCase()
  .trim();

let cachedAdmin: SupabaseClient | null = null;
function getSupabaseAdmin(): SupabaseClient {
  if (!cachedAdmin) {
    cachedAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );
  }
  return cachedAdmin;
}

let bucketReadyPromise: Promise<void> | null = null;

export async function ensureCareerFinderPrivateBucket(): Promise<void> {
  if (!bucketReadyPromise) {
    bucketReadyPromise = (async () => {
      const supabaseAdmin = getSupabaseAdmin();
      const { data: buckets, error } = await supabaseAdmin.storage.listBuckets();
      if (error) {
        throw error;
      }
      if (!buckets?.some((b) => b.name === CAREER_FINDER_PRIVATE_BUCKET)) {
        const { error: createErr } = await supabaseAdmin.storage.createBucket(
          CAREER_FINDER_PRIVATE_BUCKET,
          { public: false }
        );
        if (createErr && !String(createErr.message || "").toLowerCase().includes("already exists")) {
          throw createErr;
        }
      }
    })().catch((err) => {
      bucketReadyPromise = null;
      throw err;
    });
  }
  return bucketReadyPromise;
}

/**
 * 로그인된 원장님 이메일만으로 고유한 비공개 저장 경로 생성.
 * 타 계정과 절대 경로가 겹치지 않으며, 클라이언트 파라미터를 받지 않습니다.
 */
export function directorEmailToPrivatePath(email: string): string {
  const clean = email.toLowerCase().trim();
  if (!clean || !clean.includes("@")) {
    throw new Error("유효한 로그인 이메일 정보가 필요합니다.");
  }
  const encoded = Buffer.from(clean, "utf-8").toString("base64url");
  return `directors/${encoded}.json`;
}

export interface CareerFinderAuthResult {
  ok: boolean;
  status: number;
  error?: string;
  ownerEmail: string;
  directorName: string;
  clinicName: string;
  isMaster: boolean;
}

/**
 * 원장님 본인 전용 접근 검증 (타인 열람·공유·viewAs 완전 불가, 직원 계정 차단).
 * 저장 키는 오직 서버 세션의 loggedInEmail 하나만 사용합니다.
 */
export async function verifyCareerFinderAccess(): Promise<CareerFinderAuthResult> {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return {
      ok: false,
      status: 401,
      error: "로그인이 필요해요. 아지트에 먼저 로그인해 주세요.",
      ownerEmail: "",
      directorName: "",
      clinicName: "",
      isMaster: false,
    };
  }

  const ownerEmail = session.user.email.toLowerCase().trim();
  const role = String((session.user as any)?.role || "director");

  // 직원 계정은 원장님 개인 성향·직업 찾기 메뉴 접근 완전 차단
  if (role === "staff") {
    return {
      ok: false,
      status: 403,
      error: "직업 찾기 메뉴는 원장님 본인 전용 개인 공간이에요. 직원 계정으로는 이용할 수 없어요.",
      ownerEmail: "",
      directorName: "",
      clinicName: "",
      isMaster: false,
    };
  }

  const isMaster = ownerEmail === MASTER_EMAIL || role === "master";
  const supabaseAdmin = getSupabaseAdmin();

  if (isMaster) {
    let directorName = (session.user as any)?.realName || session.user.name || "원장님";
    let clinicName = (session.user as any)?.clinicName || "바른한의원";
    try {
      const { data: perm } = await supabaseAdmin
        .from("user_permissions")
        .select("real_name, clinic_name")
        .eq("user_email", ownerEmail)
        .single();
      if (perm?.real_name) directorName = perm.real_name;
      if (perm?.clinic_name) clinicName = perm.clinic_name;
    } catch {
      // ignore optional profile fetch error for master
    }
    return {
      ok: true,
      status: 200,
      ownerEmail,
      directorName,
      clinicName,
      isMaster: true,
    };
  }

  // 일반 원장님: DB에서 승인 상태 직접 검증
  const { data: perm, error } = await supabaseAdmin
    .from("user_permissions")
    .select("approval_status, real_name, clinic_name")
    .eq("user_email", ownerEmail)
    .single();

  if (error || !perm || perm.approval_status !== "approved") {
    return {
      ok: false,
      status: 403,
      error: "승인된 원장님 계정만 직업 찾기 개인 공간을 이용하실 수 있어요.",
      ownerEmail: "",
      directorName: "",
      clinicName: "",
      isMaster: false,
    };
  }

  return {
    ok: true,
    status: 200,
    ownerEmail,
    directorName: perm.real_name || session.user.name || "원장님",
    clinicName: perm.clinic_name || "내 한의원",
    isMaster: false,
  };
}

export interface CareerFinderHistoryEntry {
  id: string;
  savedAt: string;
  editionNumber?: number;
  archetypeTitle: string;
  topCareerTitle: string;
  weightedTotal: number;
  engineMode: string;
  profile: any;
  report: any;
  realitySnapshot?: any;
  monthlyCheckin?: any;
  brainMessages: any[];
  brainMemory: string[];
}

export interface CareerFinderPrivateStore {
  version: 1;
  ownerEmail: string;
  updatedAt: string;
  draft: any | null;
  history: CareerFinderHistoryEntry[];
}

function createEmptyStore(ownerEmail: string): CareerFinderPrivateStore {
  return {
    version: 1,
    ownerEmail,
    updatedAt: "",
    draft: null,
    history: [],
  };
}

function normalizeHistoryEntry(raw: any): CareerFinderHistoryEntry | null {
  if (!raw || typeof raw !== "object" || !raw.report || typeof raw.report !== "object") {
    return null;
  }
  const topRec = raw.report?.chairVerdict?.recommendations?.[0];
  const savedAt =
    typeof raw.savedAt === "string" && raw.savedAt
      ? raw.savedAt
      : raw.report?.meta?.analyzedAt || new Date().toISOString();
  const id =
    typeof raw.id === "string" && raw.id.trim()
      ? raw.id.trim()
      : `rep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const editionNumRaw = Number(raw.editionNumber ?? raw.report?.directorManual?.editionNumber);
  const editionNumber =
    Number.isFinite(editionNumRaw) && editionNumRaw >= 1
      ? Math.floor(editionNumRaw)
      : undefined;

  return {
    id,
    savedAt,
    editionNumber,
    archetypeTitle:
      typeof raw.archetypeTitle === "string" && raw.archetypeTitle
        ? raw.archetypeTitle
        : raw.report?.chairVerdict?.clinicStrategy?.directorArchetype ||
          raw.report?.chairVerdict?.personalitySummary?.archetypeTitle ||
          "맞춤 직업 리포트",
    topCareerTitle:
      typeof raw.topCareerTitle === "string" && raw.topCareerTitle
        ? raw.topCareerTitle
        : topRec?.title || "추천 직업",
    weightedTotal: Number.isFinite(Number(raw.weightedTotal))
      ? Number(raw.weightedTotal)
      : Number(topRec?.weightedTotal ?? 0),
    engineMode:
      typeof raw.engineMode === "string" && raw.engineMode
        ? raw.engineMode
        : raw.report?.meta?.engineMode || "local",
    profile: raw.profile && typeof raw.profile === "object" ? raw.profile : null,
    report: raw.report,
    realitySnapshot:
      raw.realitySnapshot && typeof raw.realitySnapshot === "object"
        ? raw.realitySnapshot
        : undefined,
    monthlyCheckin:
      raw.monthlyCheckin && typeof raw.monthlyCheckin === "object"
        ? raw.monthlyCheckin
        : undefined,
    brainMessages: Array.isArray(raw.brainMessages) ? raw.brainMessages.slice(-40) : [],
    brainMemory: Array.isArray(raw.brainMemory)
      ? raw.brainMemory.map((x: any) => String(x)).slice(-20)
      : [],
  };
}

function entryFingerprint(entry: CareerFinderHistoryEntry): string {
  return `${entry.savedAt || ""}::${entry.topCareerTitle || ""}::${entry.archetypeTitle || ""}`;
}

// Per-owner serialized lock to avoid concurrent upload race conditions within the same runtime
const ownerQueues = new Map<string, Promise<any>>();
function withOwnerLock<T>(ownerEmail: string, fn: () => Promise<T>): Promise<T> {
  const prev = ownerQueues.get(ownerEmail) || Promise.resolve();
  const next = prev.then(fn, fn);
  const tracked = next.finally(() => {
    if (ownerQueues.get(ownerEmail) === tracked) {
      ownerQueues.delete(ownerEmail);
    }
  });
  ownerQueues.set(ownerEmail, tracked);
  return next;
}

export async function readDirectorPrivateStore(
  ownerEmail: string
): Promise<CareerFinderPrivateStore> {
  await ensureCareerFinderPrivateBucket();
  const supabaseAdmin = getSupabaseAdmin();
  const storagePath = directorEmailToPrivatePath(ownerEmail);
  const { data, error } = await supabaseAdmin.storage
    .from(CAREER_FINDER_PRIVATE_BUCKET)
    .download(storagePath);

  if (error || !data) {
    return createEmptyStore(ownerEmail);
  }

  try {
    const text = await data.text();
    const parsed = decryptDirectorVaultJson(ownerEmail, text);
    const rawHistory = Array.isArray(parsed?.history)
      ? parsed.history
          .map(normalizeHistoryEntry)
          .filter((x: CareerFinderHistoryEntry | null): x is CareerFinderHistoryEntry => Boolean(x))
          .slice(0, MAX_HISTORY_ITEMS)
      : [];

    // Auto-assign editionNumber for legacy entries oldest -> newest
    const total = rawHistory.length;
    const history = rawHistory.map((item: CareerFinderHistoryEntry, idx: number) => ({
      ...item,
      editionNumber: item.editionNumber || Math.max(1, total - idx),
    }));

    return {
      version: 1,
      ownerEmail,
      updatedAt: typeof parsed?.updatedAt === "string" ? parsed.updatedAt : "",
      draft: parsed?.draft && typeof parsed.draft === "object" ? parsed.draft : null,
      history,
    };
  } catch {
    return createEmptyStore(ownerEmail);
  }
}

async function writeDirectorPrivateStore(store: CareerFinderPrivateStore): Promise<void> {
  await ensureCareerFinderPrivateBucket();
  const supabaseAdmin = getSupabaseAdmin();
  const storagePath = directorEmailToPrivatePath(store.ownerEmail);
  const encryptedText = encryptDirectorVaultJson(store.ownerEmail, {
    ...store,
    version: 1,
    ownerEmail: store.ownerEmail,
    updatedAt: new Date().toISOString(),
  });
  const payload = Buffer.from(encryptedText, "utf-8");

  const { error } = await supabaseAdmin.storage
    .from(CAREER_FINDER_PRIVATE_BUCKET)
    .upload(storagePath, payload, {
      upsert: true,
      contentType: "application/json",
    });

  if (error) {
    throw error;
  }
}

export async function upsertDirectorHistory(
  ownerEmail: string,
  entries: any | any[]
): Promise<CareerFinderHistoryEntry[]> {
  return withOwnerLock(ownerEmail, async () => {
    const store = await readDirectorPrivateStore(ownerEmail);
    const incomingList = (Array.isArray(entries) ? entries : [entries])
      .map(normalizeHistoryEntry)
      .filter((x): x is CareerFinderHistoryEntry => Boolean(x));

    if (incomingList.length === 0) return store.history;

    const merged = [...store.history];
    for (const incoming of incomingList) {
      const fp = entryFingerprint(incoming);
      const existingIdx = merged.findIndex(
        (item) => item.id === incoming.id || entryFingerprint(item) === fp
      );
      if (existingIdx !== -1) {
        const existing = merged[existingIdx];
        merged[existingIdx] = {
          ...existing,
          ...incoming,
          brainMessages:
            incoming.brainMessages.length > 0 ? incoming.brainMessages : existing.brainMessages,
          brainMemory:
            incoming.brainMemory.length > 0 ? incoming.brainMemory : existing.brainMemory,
        };
      } else {
        merged.unshift(incoming);
      }
    }

    merged.sort((a, b) => String(b.savedAt || "").localeCompare(String(a.savedAt || "")));
    store.history = merged.slice(0, MAX_HISTORY_ITEMS);
    await writeDirectorPrivateStore(store);
    return store.history;
  });
}

export async function updateDirectorEntryBrain(
  ownerEmail: string,
  entryId: string,
  payload: { brainMessages?: any[]; brainMemory?: string[] }
): Promise<CareerFinderHistoryEntry | null> {
  return withOwnerLock(ownerEmail, async () => {
    const store = await readDirectorPrivateStore(ownerEmail);
    const idx = store.history.findIndex((item) => item.id === entryId);
    if (idx === -1) return null;

    if (Array.isArray(payload.brainMessages)) {
      store.history[idx].brainMessages = payload.brainMessages.slice(-40);
    }
    if (Array.isArray(payload.brainMemory)) {
      store.history[idx].brainMemory = payload.brainMemory.map((x) => String(x)).slice(-20);
    }
    await writeDirectorPrivateStore(store);
    return store.history[idx];
  });
}

export async function deleteDirectorHistoryEntry(
  ownerEmail: string,
  entryId: string
): Promise<CareerFinderHistoryEntry[]> {
  return withOwnerLock(ownerEmail, async () => {
    const store = await readDirectorPrivateStore(ownerEmail);
    store.history = store.history.filter((item) => item.id !== entryId);
    await writeDirectorPrivateStore(store);
    return store.history;
  });
}

export async function clearDirectorHistory(
  ownerEmail: string
): Promise<CareerFinderHistoryEntry[]> {
  return withOwnerLock(ownerEmail, async () => {
    const store = await readDirectorPrivateStore(ownerEmail);
    store.history = [];
    await writeDirectorPrivateStore(store);
    return store.history;
  });
}

export async function saveDirectorDraft(ownerEmail: string, draft: any | null): Promise<any | null> {
  return withOwnerLock(ownerEmail, async () => {
    const store = await readDirectorPrivateStore(ownerEmail);
    store.draft = draft && typeof draft === "object" ? draft : null;
    await writeDirectorPrivateStore(store);
    return store.draft;
  });
}

export function getServerAiKeyBundle() {
  const openai = (process.env.OPENAI_API_KEY || "").trim();
  const gemini = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "").trim();
  const anthropic = (process.env.ANTHROPIC_API_KEY || "").trim();

  const serverConfigured = {
    openai: Boolean(openai),
    gemini: Boolean(gemini),
    anthropic: Boolean(anthropic),
  };

  const defaultServerProvider = serverConfigured.gemini
    ? "gemini"
    : serverConfigured.openai
      ? "openai"
      : serverConfigured.anthropic
        ? "anthropic"
        : null;

  const mask = (k: string) => (k ? `${k.slice(0, 4)}••••••` : null);

  return {
    resolvedKeys: { openai, gemini, anthropic } as Record<string, string>,
    serverConfigured,
    defaultServerProvider,
    maskedHints: {
      openai: mask(openai),
      gemini: mask(gemini),
      anthropic: mask(anthropic),
    },
  };
}

export function privateJsonHeaders(extra: Record<string, string> = {}): Record<string, string> {
  return {
    "Cache-Control": "no-store, private",
    "X-Robots-Tag": "noindex, nofollow",
    ...extra,
  };
}
