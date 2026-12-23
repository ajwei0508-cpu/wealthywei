import crypto from "crypto";

const SCRYPT_PREFIX = "scrypt$";
const SALT_BYTES = 16;
const KEY_LENGTH = 64;

/**
 * Timing-safe string comparison to prevent timing side-channel attacks.
 */
export function timingSafeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(String(a), "utf8");
  const bufB = Buffer.from(String(b), "utf8");
  if (bufA.length !== bufB.length) {
    // Compare against dummy buffer to keep timing roughly constant
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Hash a plaintext password using Node built-in scrypt (no external deps).
 * Format: scrypt$<saltHex>$<derivedKeyHex>
 */
export function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(SALT_BYTES);
  const derived = crypto.scryptSync(String(plain), salt, KEY_LENGTH);
  return `${SCRYPT_PREFIX}${salt.toString("hex")}$${derived.toString("hex")}`;
}

/**
 * Verify a password against stored hash (supports seamless upgrade from legacy plaintext).
 */
export function verifyPassword(
  plain: string,
  stored: string
): { valid: boolean; needsRehash: boolean } {
  const candidate = String(plain ?? "");
  const saved = String(stored ?? "");
  if (!candidate || !saved) {
    return { valid: false, needsRehash: false };
  }

  if (saved.startsWith(SCRYPT_PREFIX)) {
    const parts = saved.slice(SCRYPT_PREFIX.length).split("$");
    if (parts.length !== 2) {
      return { valid: false, needsRehash: false };
    }
    const [saltHex, keyHex] = parts;
    if (!saltHex || !keyHex) {
      return { valid: false, needsRehash: false };
    }
    try {
      const salt = Buffer.from(saltHex, "hex");
      const expectedKey = Buffer.from(keyHex, "hex");
      const derivedKey = crypto.scryptSync(candidate, salt, expectedKey.length);
      const valid =
        derivedKey.length === expectedKey.length &&
        crypto.timingSafeEqual(derivedKey, expectedKey);
      return { valid, needsRehash: false };
    } catch {
      return { valid: false, needsRehash: false };
    }
  }

  // Legacy plaintext compatibility: upgrade immediately upon successful login
  const valid = timingSafeEqualString(candidate, saved);
  return { valid, needsRehash: valid };
}
