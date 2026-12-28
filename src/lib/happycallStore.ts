import crypto from "crypto";
import { createClient } from "@supabase/supabase-js";
import {
  BarunDeskStatus,
  SmsConfigPublic,
  SmsSendLog,
  StoredPatientProfile,
  SyncLogEntry,
} from "@/types/happycall";
import {
  mergeStoredPatientProfile,
  sanitizeStoredPatientProfile,
} from "@/lib/okchartSchema";

export const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export const MASTER_CLINIC_EMAIL = (
  process.env.NEXT_PUBLIC_MASTER_EMAIL ||
  process.env.MASTER_EMAIL ||
  "wei0508@naver.com"
)
  .toLowerCase()
  .trim();

const PRIVATE_BUCKET = "happycall-private";
let bucketEnsured = false;

export async function ensureHappycallPrivateBucket() {
  if (bucketEnsured) return;
  const { data: buckets } = await supabaseAdmin.storage.listBuckets();
  if (!buckets?.some((b) => b.name === PRIVATE_BUCKET)) {
    await supabaseAdmin.storage.createBucket(PRIVATE_BUCKET, { public: false });
  }
  bucketEnsured = true;
}

function getEncryptionKey(): Buffer {
  const secret =
    process.env.NEXTAUTH_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "barun-happycall-fallback-key-2026";
  return crypto.createHash("sha256").update(secret).digest();
}

export function encryptSecret(plain: string): string {
  if (!plain) return "";
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${enc.toString("base64url")}`;
}

export function decryptSecret(token: string): string {
  if (!token) return "";
  try {
    const [ivB64, tagB64, encB64] = token.split(".");
    if (!ivB64 || !tagB64 || !encB64) return "";
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      getEncryptionKey(),
      Buffer.from(ivB64, "base64url")
    );
    decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
    const dec = Buffer.concat([
      decipher.update(Buffer.from(encB64, "base64url")),
      decipher.final(),
    ]);
    return dec.toString("utf8");
  } catch {
    return "";
  }
}

export function maskApiKey(key: string): string {
  if (!key) return "";
  if (key.length <= 8) return `${key.slice(0, 2)}****`;
  return `${key.slice(0, 6)}••••${key.slice(-4)}`;
}

export interface StoredReservationEntry {
  chart_no?: string;
  name?: string;
  phone?: string;
  reserved_date: string;
}

export interface ClinicHappyCallStoreData {
  clinicEmail: string;
  sms: {
    provider: "solapi" | "popbill";
    apiKey: string;
    apiSecretEnc: string;
    sender: string;
    pfId: string;
    dryRunDefault: boolean;
    avgVisitFee: number;
    nightGuardEnabled: boolean;
    reservationUrl: string;
    updatedAt: string | null;
  };
  sync: {
    tokenHash: string;
    tokenPrefix: string;
    tokenPlainEnc: string;
    createdAt: string | null;
    lastSyncAt: string | null;
    lastFileName: string | null;
    lastRecordCount: number;
    lastSource: string | null;
    recentSyncLogs: SyncLogEntry[];
  };
  reservations: {
    updatedAt: string | null;
    entries: StoredReservationEntry[];
  };
  patientProfiles?: Record<string, StoredPatientProfile>;
  smsLogs: SmsSendLog[];
}

function defaultStoreData(clinicEmail: string): ClinicHappyCallStoreData {
  return {
    clinicEmail,
    sms: {
      provider: "solapi",
      apiKey: "",
      apiSecretEnc: "",
      sender: "",
      pfId: "",
      dryRunDefault: true,
      avgVisitFee: 35000,
      nightGuardEnabled: true,
      reservationUrl: "",
      updatedAt: null,
    },
    sync: {
      tokenHash: "",
      tokenPrefix: "",
      tokenPlainEnc: "",
      createdAt: null,
      lastSyncAt: null,
      lastFileName: null,
      lastRecordCount: 0,
      lastSource: null,
      recentSyncLogs: [],
    },
    reservations: {
      updatedAt: null,
      entries: [],
    },
    patientProfiles: {},
    smsLogs: [],
  };
}

function clinicStorePath(clinicEmail: string): string {
  const encoded = Buffer.from(clinicEmail.toLowerCase().trim(), "utf8").toString("base64url");
  return `clinics/${encoded}.json`;
}

function tokenIndexPath(tokenHash: string): string {
  return `tokens/${tokenHash}.json`;
}

function tokenMetaPath(clinicEmail: string): string {
  const encoded = Buffer.from(clinicEmail.toLowerCase().trim(), "utf8").toString("base64url");
  return `sync-meta/${encoded}.json`;
}

function safeHashEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"));
  } catch {
    return false;
  }
}

export function hashSyncToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken.trim()).digest("hex");
}

export async function readClinicHappyCallStore(
  clinicEmail: string
): Promise<ClinicHappyCallStoreData> {
  const cleanEmail = clinicEmail.toLowerCase().trim();
  await ensureHappycallPrivateBucket();
  const filePath = clinicStorePath(cleanEmail);
  const { data, error } = await supabaseAdmin.storage.from(PRIVATE_BUCKET).download(filePath);
  if (error || !data) {
    return defaultStoreData(cleanEmail);
  }
  try {
    const parsed = JSON.parse(await data.text());
    const base = defaultStoreData(cleanEmail);
    return {
      clinicEmail: cleanEmail,
      sms: { ...base.sms, ...(parsed.sms || {}) },
      sync: { ...base.sync, ...(parsed.sync || {}) },
      reservations: { ...base.reservations, ...(parsed.reservations || {}) },
      patientProfiles:
        parsed.patientProfiles &&
        typeof parsed.patientProfiles === "object" &&
        !Array.isArray(parsed.patientProfiles)
          ? parsed.patientProfiles
          : {},
      smsLogs: Array.isArray(parsed.smsLogs) ? parsed.smsLogs : [],
    };
  } catch {
    return defaultStoreData(cleanEmail);
  }
}

export async function writeClinicHappyCallStore(
  store: ClinicHappyCallStoreData
): Promise<void> {
  await ensureHappycallPrivateBucket();
  const filePath = clinicStorePath(store.clinicEmail);
  // Keep latest 500 SMS logs, 30 sync logs, and at most 15,000 patient profiles to keep JSON fast
  let profilesMap = store.patientProfiles || {};
  const profileKeys = Object.keys(profilesMap);
  if (profileKeys.length > 15000) {
    const sorted = Object.entries(profilesMap).sort((a, b) =>
      String(b[1]?.updated_at || "").localeCompare(String(a[1]?.updated_at || ""))
    );
    profilesMap = Object.fromEntries(sorted.slice(0, 15000));
  }
  const trimmed: ClinicHappyCallStoreData = {
    ...store,
    patientProfiles: profilesMap,
    smsLogs: (store.smsLogs || []).slice(0, 500),
    sync: {
      ...store.sync,
      recentSyncLogs: (store.sync.recentSyncLogs || []).slice(0, 30),
    },
  };
  const payload = Buffer.from(JSON.stringify(trimmed, null, 2), "utf8");
  const { error } = await supabaseAdmin.storage
    .from(PRIVATE_BUCKET)
    .upload(filePath, payload, {
      contentType: "application/json",
      upsert: true,
    });
  if (error) throw error;
}

/**
 * 클리닉의 실제 SMS 자격증명 해석
 * - 일반 원장님: 본인 저장 키만 사용 (절대 마스터 키 공유 금지)
 * - 마스터 클리닉(wei0508@naver.com): 본인 저장 키가 없을 때 .env.local 마스터 솔라피 키 자동 연동
 */
export function resolveEffectiveSmsCredentials(
  clinicEmail: string,
  store: ClinicHappyCallStoreData
): {
  configured: boolean;
  source: "clinic" | "env-master" | "none";
  provider: "solapi" | "popbill";
  apiKey: string;
  apiSecret: string;
  sender: string;
  pfId: string;
  publicConfig: SmsConfigPublic;
} {
  const cleanEmail = clinicEmail.toLowerCase().trim();
  const clinicKey = store.sms.apiKey.trim();
  const clinicSecret = decryptSecret(store.sms.apiSecretEnc);

  if (clinicKey && clinicSecret) {
    return {
      configured: true,
      source: "clinic",
      provider: store.sms.provider || "solapi",
      apiKey: clinicKey,
      apiSecret: clinicSecret,
      sender: store.sms.sender || "",
      pfId: store.sms.pfId || "",
      publicConfig: {
        configured: true,
        source: "clinic",
        provider: store.sms.provider || "solapi",
        apiKeyMasked: maskApiKey(clinicKey),
        hasApiSecret: true,
        sender: store.sms.sender || "",
        pfId: store.sms.pfId || "",
        dryRunDefault: store.sms.dryRunDefault,
        avgVisitFee: store.sms.avgVisitFee || 35000,
        nightGuardEnabled: store.sms.nightGuardEnabled !== false,
        reservationUrl: store.sms.reservationUrl || "",
        updatedAt: store.sms.updatedAt,
      },
    };
  }

  // Master clinic fallback to .env.local
  const isMasterClinic = cleanEmail === MASTER_CLINIC_EMAIL;
  const envKey = (process.env.SOLAPI_API_KEY || "").trim();
  const envSecret = (process.env.SOLAPI_API_SECRET || "").trim();
  const envSender = (process.env.SOLAPI_SENDER || "01056311275").trim();
  const envPfId = (process.env.SOLAPI_PFID || "").trim();

  if (isMasterClinic && envKey && envSecret) {
    return {
      configured: true,
      source: "env-master",
      provider: "solapi",
      apiKey: envKey,
      apiSecret: envSecret,
      sender: store.sms.sender || envSender,
      pfId: store.sms.pfId || envPfId,
      publicConfig: {
        configured: true,
        source: "env-master",
        provider: "solapi",
        apiKeyMasked: maskApiKey(envKey),
        hasApiSecret: true,
        sender: store.sms.sender || envSender,
        pfId: store.sms.pfId || envPfId,
        dryRunDefault: store.sms.dryRunDefault,
        avgVisitFee: store.sms.avgVisitFee || 35000,
        nightGuardEnabled: store.sms.nightGuardEnabled !== false,
        reservationUrl: store.sms.reservationUrl || "",
        updatedAt: store.sms.updatedAt,
      },
    };
  }

  return {
    configured: false,
    source: "none",
    provider: store.sms.provider || "solapi",
    apiKey: "",
    apiSecret: "",
    sender: store.sms.sender || "",
    pfId: store.sms.pfId || "",
    publicConfig: {
      configured: false,
      source: "none",
      provider: store.sms.provider || "solapi",
      apiKeyMasked: "",
      hasApiSecret: false,
      sender: store.sms.sender || "",
      pfId: store.sms.pfId || "",
      dryRunDefault: store.sms.dryRunDefault,
      avgVisitFee: store.sms.avgVisitFee || 35000,
      nightGuardEnabled: store.sms.nightGuardEnabled !== false,
      reservationUrl: store.sms.reservationUrl || "",
      updatedAt: store.sms.updatedAt,
    },
  };
}

export async function issueBarunDeskToken(clinicEmail: string): Promise<{
  rawToken: string;
  status: BarunDeskStatus;
}> {
  const cleanEmail = clinicEmail.toLowerCase().trim();
  const store = await readClinicHappyCallStore(cleanEmail);

  // Revoke old token index if exists
  if (store.sync.tokenHash) {
    await supabaseAdmin.storage
      .from(PRIVATE_BUCKET)
      .remove([tokenIndexPath(store.sync.tokenHash)])
      .catch(() => {});
  }

  const rawToken = `azit_pc_${crypto.randomBytes(24).toString("hex")}`;
  const tokenHash = hashSyncToken(rawToken);
  const nowIso = new Date().toISOString();

  store.sync.tokenHash = tokenHash;
  store.sync.tokenPrefix = `${rawToken.slice(0, 15)}••••${rawToken.slice(-4)}`;
  store.sync.tokenPlainEnc = encryptSecret(rawToken);
  store.sync.createdAt = nowIso;

  await writeClinicHappyCallStore(store);

  const indexPayload = Buffer.from(
    JSON.stringify({ clinicEmail: cleanEmail, createdAt: nowIso }),
    "utf8"
  );
  const metaPayload = Buffer.from(
    JSON.stringify({ clinicEmail: cleanEmail, tokenHash, updatedAt: nowIso }),
    "utf8"
  );
  const [idxRes, metaRes] = await Promise.all([
    supabaseAdmin.storage
      .from(PRIVATE_BUCKET)
      .upload(tokenIndexPath(tokenHash), indexPayload, {
        contentType: "application/json",
        upsert: true,
      }),
    supabaseAdmin.storage
      .from(PRIVATE_BUCKET)
      .upload(tokenMetaPath(cleanEmail), metaPayload, {
        contentType: "application/json",
        upsert: true,
      }),
  ]);
  if (idxRes.error) throw idxRes.error;
  if (metaRes.error) throw metaRes.error;

  return {
    rawToken,
    status: toPublicBarunDeskStatus(store, true),
  };
}

export async function revokeBarunDeskToken(clinicEmail: string): Promise<void> {
  const cleanEmail = clinicEmail.toLowerCase().trim();
  const store = await readClinicHappyCallStore(cleanEmail);
  const toRemove = [tokenMetaPath(cleanEmail)];
  if (store.sync.tokenHash) {
    toRemove.push(tokenIndexPath(store.sync.tokenHash));
  }
  await supabaseAdmin.storage
    .from(PRIVATE_BUCKET)
    .remove(toRemove)
    .catch(() => {});
  store.sync.tokenHash = "";
  store.sync.tokenPrefix = "";
  store.sync.tokenPlainEnc = "";
  store.sync.createdAt = null;
  await writeClinicHappyCallStore(store);
}

export async function verifyBarunDeskToken(rawToken: string): Promise<{
  ok: boolean;
  clinicEmail?: string;
}> {
  if (
    !rawToken ||
    (!rawToken.startsWith("azit_pc_") && !rawToken.startsWith("barun_desk_"))
  ) {
    return { ok: false };
  }
  await ensureHappycallPrivateBucket();
  const tokenHash = hashSyncToken(rawToken);
  const { data, error } = await supabaseAdmin.storage
    .from(PRIVATE_BUCKET)
    .download(tokenIndexPath(tokenHash));
  if (error || !data) return { ok: false };

  try {
    const parsed = JSON.parse(await data.text());
    const clinicEmail = String(parsed?.clinicEmail || "").toLowerCase().trim();
    if (!clinicEmail) return { ok: false };

    // Fast path (<200 B): verify against tiny sync-meta file to avoid downloading multi-MB store every 15s
    const { data: metaData, error: metaErr } = await supabaseAdmin.storage
      .from(PRIVATE_BUCKET)
      .download(tokenMetaPath(clinicEmail));
    if (!metaErr && metaData) {
      const meta = JSON.parse(await metaData.text());
      if (safeHashEqual(String(meta?.tokenHash || ""), tokenHash)) {
        return { ok: true, clinicEmail };
      }
      return { ok: false };
    }

    // Legacy fallback once: verify against main store & auto-seed tiny sync-meta
    const store = await readClinicHappyCallStore(clinicEmail);
    if (!safeHashEqual(String(store.sync.tokenHash || ""), tokenHash)) {
      return { ok: false };
    }
    const seedPayload = Buffer.from(
      JSON.stringify({ clinicEmail, tokenHash, updatedAt: new Date().toISOString() }),
      "utf8"
    );
    await supabaseAdmin.storage
      .from(PRIVATE_BUCKET)
      .upload(tokenMetaPath(clinicEmail), seedPayload, {
        contentType: "application/json",
        upsert: true,
      })
      .catch(() => {});
    return { ok: true, clinicEmail };
  } catch {
    return { ok: false };
  }
}

export function mergePatientProfilesIntoStore(
  store: ClinicHappyCallStoreData,
  incomingProfiles: StoredPatientProfile[]
): number {
  if (!Array.isArray(incomingProfiles) || incomingProfiles.length === 0) {
    return 0;
  }
  if (!store.patientProfiles || typeof store.patientProfiles !== "object") {
    store.patientProfiles = {};
  }
  let mergedCount = 0;
  for (const raw of incomingProfiles) {
    const clean = sanitizeStoredPatientProfile(raw);
    if (!clean || !clean.chart_no) continue;
    store.patientProfiles[clean.chart_no] = mergeStoredPatientProfile(
      store.patientProfiles[clean.chart_no],
      clean
    );
    mergedCount += 1;
  }
  return mergedCount;
}

export function getActiveReservationsCount(store: ClinicHappyCallStoreData): number {
  const todayStr = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().split("T")[0];
  return (store.reservations?.entries || []).filter(
    (r) => r.reserved_date && r.reserved_date >= todayStr
  ).length;
}

export function toPublicBarunDeskStatus(
  store: ClinicHappyCallStoreData,
  includePlainToken = false
): BarunDeskStatus {
  const plain = includePlainToken ? decryptSecret(store.sync.tokenPlainEnc) : undefined;
  return {
    hasToken: Boolean(store.sync.tokenHash),
    tokenPrefix: store.sync.tokenPrefix || "",
    tokenPlain: plain || undefined,
    createdAt: store.sync.createdAt,
    lastSyncAt: store.sync.lastSyncAt,
    lastFileName: store.sync.lastFileName,
    lastRecordCount: store.sync.lastRecordCount || 0,
    lastSource: store.sync.lastSource,
    activeReservationsCount: getActiveReservationsCount(store),
    recentSyncLogs: store.sync.recentSyncLogs || [],
  };
}
