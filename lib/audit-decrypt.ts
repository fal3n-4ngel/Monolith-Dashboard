import crypto from "crypto";
import { getUnwrappedAppEncryption } from "@/lib/dashboard-clients";

const IV_HEX_LEN = 24;
const TAG_HEX_LEN = 32;

interface KeyPair {
  v1Key: Buffer;
  v2Key: Buffer;
}

const keyCache = new Map<string, KeyPair>();

function deriveKeyPair(secret: string, hkdfSalt: string, hkdfInfo: string): KeyPair {
  const cacheKey = `${hkdfSalt}|${hkdfInfo}|${secret}`;
  const cached = keyCache.get(cacheKey);
  if (cached) return cached;
  const pair: KeyPair = {
    v1Key: crypto.createHash("sha256").update(secret).digest(),
    v2Key: Buffer.from(crypto.hkdfSync("sha512", secret, hkdfSalt, hkdfInfo, 32)),
  };
  keyCache.set(cacheKey, pair);
  return pair;
}

function getAppKeyPairs(sourceApp: string, envName: string): KeyPair[] {
  if (!sourceApp) return [];
  const cfg = getUnwrappedAppEncryption(sourceApp);
  if (!cfg) return [];

  const envLower = envName.toLowerCase();
  const sorted = [...cfg.keys].sort((a, b) => {
    const aMatch = envLower && a.label.toLowerCase().includes(envLower) ? 0 : 1;
    const bMatch = envLower && b.label.toLowerCase().includes(envLower) ? 0 : 1;
    return aMatch - bMatch;
  });

  return sorted.map((k) => deriveKeyPair(k.secret, cfg.hkdfSalt, cfg.hkdfInfo));
}

function tryDecryptPayload(encryptedText: string, candidates: KeyPair[]): Record<string, unknown> | null {
  let version: "v2" | "v1" | "legacy" = "legacy";
  let body = encryptedText;
  if (encryptedText.startsWith("v2:")) {
    version = "v2";
    body = encryptedText.slice(3);
  } else if (encryptedText.startsWith("v1:")) {
    version = "v1";
    body = encryptedText.slice(3);
  }

  const parts = body.split(":");
  if (parts.length !== 3) return null;
  const [ivHex, tagHex, cipherHex] = parts;
  if (ivHex.length !== IV_HEX_LEN || tagHex.length !== TAG_HEX_LEN || !cipherHex) {
    return null;
  }

  const iv = Buffer.from(ivHex, "hex");
  const tag = Buffer.from(tagHex, "hex");

  for (const pair of candidates) {
    const key = version === "v2" ? pair.v2Key : pair.v1Key;
    try {
      const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
      decipher.setAuthTag(tag);
      let plain = decipher.update(cipherHex, "hex", "utf8");
      plain += decipher.final("utf8");
      const parsed = JSON.parse(plain);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // Try next key candidate
    }
  }
  return null;
}

export type AppEncryptionResolver = typeof getUnwrappedAppEncryption;

function decryptEntry(entry: unknown, resolver: AppEncryptionResolver): unknown {
  if (!entry || typeof entry !== "object") return entry;
  const record = entry as Record<string, unknown>;
  const payload = record.payload;
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return entry;

  const payloadObj = payload as Record<string, unknown>;
  if (typeof payloadObj.encrypted !== "string") return entry;

  const sourceApp = typeof record.sourceApp === "string" ? record.sourceApp : "";
  const envName = typeof payloadObj.environment === "string" ? payloadObj.environment : "";
  const cfg = sourceApp ? resolver(sourceApp) : null;
  if (!cfg) return entry;

  const envLower = envName.toLowerCase();
  const sorted = [...cfg.keys].sort((a, b) => {
    const aMatch = envLower && a.label.toLowerCase().includes(envLower) ? 0 : 1;
    const bMatch = envLower && b.label.toLowerCase().includes(envLower) ? 0 : 1;
    return aMatch - bMatch;
  });
  const candidates = sorted.map((k) => deriveKeyPair(k.secret, cfg.hkdfSalt, cfg.hkdfInfo));
  if (candidates.length === 0) return entry;

  const decrypted = tryDecryptPayload(payloadObj.encrypted, candidates);
  if (!decrypted) return entry;

  return {
    ...record,
    payload: {
      ...(envName ? { environment: envName } : {}),
      ...decrypted,
    },
  };
}

export function decryptAuditLogResponse<T>(
  data: T,
  resolver: AppEncryptionResolver = getUnwrappedAppEncryption
): T {
  if (Array.isArray(data)) {
    return data.map((e) => decryptEntry(e, resolver)) as unknown as T;
  }
  if (!data || typeof data !== "object") return data;
  const obj = data as Record<string, unknown>;
  if (!Array.isArray(obj.results)) return data;
  return {
    ...obj,
    results: obj.results.map((e) => decryptEntry(e, resolver)),
  } as T;
}
