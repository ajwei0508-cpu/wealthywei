import crypto from "crypto";
import fs from "fs";
import path from "path";
import { emailToSafeFolder, supabaseAdmin } from "@/lib/serverSecurity";

const APP_PRIVATE_BUCKET = "app-data-private";
let bucketEnsured = false;

export async function ensureAppPrivateBucket(): Promise<void> {
  if (bucketEnsured) return;
  try {
    const { data: buckets } = await supabaseAdmin.storage.listBuckets();
    if (!buckets?.some((b) => b.name === APP_PRIVATE_BUCKET)) {
      await supabaseAdmin.storage.createBucket(APP_PRIVATE_BUCKET, {
        public: false,
      });
    }
    bucketEnsured = true;
  } catch (err) {
    console.error("[privateJsonStore] Failed to ensure bucket:", err);
    throw err;
  }
}

function readSeedFileSafe<T>(seedRelativePath?: string): T | null {
  if (!seedRelativePath) return null;
  try {
    const fullPath = path.join(/*turbopackIgnore: true*/ process.cwd(), seedRelativePath);
    if (!fs.existsSync(fullPath)) return null;
    const raw = fs.readFileSync(fullPath, "utf8");
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/**
 * Read JSON document from Supabase Private Storage (no local fs writes).
 * Falls back once to an existing read-only seed file in repo if object does not exist yet.
 */
export async function readPrivateJson<T>(
  storagePath: string,
  fallbackValue: T,
  seedRelativePath?: string
): Promise<T> {
  await ensureAppPrivateBucket();
  const { data, error } = await supabaseAdmin.storage
    .from(APP_PRIVATE_BUCKET)
    .download(storagePath);

  if (error || !data) {
    const seeded = readSeedFileSafe<T>(seedRelativePath);
    if (seeded !== null) {
      return seeded;
    }
    return fallbackValue;
  }

  try {
    const text = await data.text();
    return JSON.parse(text) as T;
  } catch {
    return fallbackValue;
  }
}

/**
 * Persist JSON document into Supabase Private Storage (Vercel serverless safe).
 */
export async function writePrivateJson<T>(
  storagePath: string,
  data: T
): Promise<void> {
  await ensureAppPrivateBucket();
  const payload = Buffer.from(JSON.stringify(data, null, 2), "utf8");
  const { error } = await supabaseAdmin.storage
    .from(APP_PRIVATE_BUCKET)
    .upload(storagePath, payload, {
      contentType: "application/json",
      upsert: true,
    });
  if (error) {
    throw error;
  }
}

export interface DirectorEncryptedEnvelope {
  __enc: "aes-256-gcm-v1";
  iv: string;
  tag: string;
  data: string;
}

/**
 * 원장님 이메일마다 서로 다른 AES-256-GCM 암호화 키 생성 (타 계정 복호화 수학적 불가)
 */
function deriveDirectorKey(clinicEmail: string): Buffer {
  const clean = String(clinicEmail || "").toLowerCase().trim();
  if (!clean || !clean.includes("@")) {
    throw new Error("유효한 원장님 계정 이메일이 필요합니다.");
  }
  const masterSecret =
    process.env.NEXTAUTH_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "barun-director-vault-2026";
  return crypto
    .createHash("sha256")
    .update(`${masterSecret}:director:${clean}`, "utf8")
    .digest();
}

export function encryptDirectorPayload(
  clinicEmail: string,
  data: unknown
): DirectorEncryptedEnvelope {
  const key = deriveDirectorKey(clinicEmail);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const plain = Buffer.from(JSON.stringify(data), "utf8");
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    __enc: "aes-256-gcm-v1",
    iv: iv.toString("base64url"),
    tag: tag.toString("base64url"),
    data: encrypted.toString("base64url"),
  };
}

export function decryptDirectorPayload<T>(
  clinicEmail: string,
  raw: unknown
): T | null {
  if (raw === null || raw === undefined) return null;
  if (
    typeof raw === "object" &&
    !Array.isArray(raw) &&
    (raw as Partial<DirectorEncryptedEnvelope>).__enc === "aes-256-gcm-v1"
  ) {
    const env = raw as DirectorEncryptedEnvelope;
    if (!env.iv || !env.tag || typeof env.data !== "string") return null;
    try {
      const key = deriveDirectorKey(clinicEmail);
      const decipher = crypto.createDecipheriv(
        "aes-256-gcm",
        key,
        Buffer.from(env.iv, "base64url")
      );
      decipher.setAuthTag(Buffer.from(env.tag, "base64url"));
      const decrypted = Buffer.concat([
        decipher.update(Buffer.from(env.data, "base64url")),
        decipher.final(),
      ]);
      return JSON.parse(decrypted.toString("utf8")) as T;
    } catch {
      // Wrong director key or tampered ciphertext — never leak data
      return null;
    }
  }
  // Legacy unencrypted JSON fallback (auto-migrates to encrypted envelope on next write)
  return raw as T;
}

export function assertDirectorStoragePath(clinicEmail: string, storagePath: string): void {
  const safeFolder = emailToSafeFolder(clinicEmail);
  const normalized = String(storagePath || "").replace(/\\/g, "/");
  if (!safeFolder || !normalized.includes(`/${safeFolder}`) || normalized.includes("..")) {
    throw new Error("원장님 본인 전용 비공개 경로가 아니므로 저장을 차단했습니다.");
  }
}

/**
 * 원장님별 개별 암호화(AES-256-GCM) 비공개 읽기 (경로+키 이중 격리)
 */
export async function readDirectorEncryptedJson<T>(
  clinicEmail: string,
  storagePath: string,
  fallbackValue: T
): Promise<T> {
  assertDirectorStoragePath(clinicEmail, storagePath);
  const raw = await readPrivateJson<unknown>(storagePath, null);
  if (raw === null) return fallbackValue;
  const decoded = decryptDirectorPayload<T>(clinicEmail, raw);
  return decoded === null ? fallbackValue : decoded;
}

/**
 * 원장님별 개별 암호화(AES-256-GCM) 비공개 저장 (타 계정 경로 저장 차단)
 */
export async function writeDirectorEncryptedJson<T>(
  clinicEmail: string,
  storagePath: string,
  data: T
): Promise<void> {
  assertDirectorStoragePath(clinicEmail, storagePath);
  const envelope = encryptDirectorPayload(clinicEmail, data);
  await writePrivateJson(storagePath, envelope);
}

/**
 * 원장님별 개별 AES-256-GCM 바이너리(PDF/PNG 이력서 등) 암호화·복호화
 * 포맷: [12바이트 IV][16바이트 AuthTag][암호문]
 */
export function encryptDirectorBuffer(clinicEmail: string, plainBuffer: Buffer): Buffer {
  const key = deriveDirectorKey(clinicEmail);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plainBuffer), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]);
}

export function decryptDirectorBuffer(clinicEmail: string, cipherBuffer: Buffer): Buffer | null {
  if (!cipherBuffer || cipherBuffer.length <= 28) return null;
  try {
    const key = deriveDirectorKey(clinicEmail);
    const iv = cipherBuffer.subarray(0, 12);
    const tag = cipherBuffer.subarray(12, 28);
    const encrypted = cipherBuffer.subarray(28);
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(encrypted), decipher.final()]);
  } catch {
    return null;
  }
}

export async function writeDirectorEncryptedBinary(
  clinicEmail: string,
  storagePath: string,
  plainBuffer: Buffer
): Promise<void> {
  assertDirectorStoragePath(clinicEmail, storagePath);
  await ensureAppPrivateBucket();
  const encrypted = encryptDirectorBuffer(clinicEmail, plainBuffer);
  const { error } = await supabaseAdmin.storage
    .from(APP_PRIVATE_BUCKET)
    .upload(storagePath, encrypted, {
      contentType: "application/octet-stream",
      upsert: true,
    });
  if (error) throw error;
}

export async function readDirectorEncryptedBinary(
  clinicEmail: string,
  storagePath: string
): Promise<Buffer | null> {
  assertDirectorStoragePath(clinicEmail, storagePath);
  await ensureAppPrivateBucket();
  const { data, error } = await supabaseAdmin.storage
    .from(APP_PRIVATE_BUCKET)
    .download(storagePath);
  if (error || !data) return null;
  const buf = Buffer.from(await data.arrayBuffer());
  return decryptDirectorBuffer(clinicEmail, buf);
}

export async function deleteDirectorEncryptedFiles(
  clinicEmail: string,
  storagePaths: string[]
): Promise<void> {
  const valid = storagePaths.filter(Boolean);
  if (valid.length === 0) return;
  for (const p of valid) assertDirectorStoragePath(clinicEmail, p);
  await ensureAppPrivateBucket();
  await supabaseAdmin.storage.from(APP_PRIVATE_BUCKET).remove(valid);
}
