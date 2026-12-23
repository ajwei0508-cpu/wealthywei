import fs from "fs";
import path from "path";
import { supabaseAdmin } from "@/lib/serverSecurity";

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
