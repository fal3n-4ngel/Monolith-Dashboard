import crypto from "crypto";

const HKDF_SALT_V2 = "continuum-home-salt-v2";
const HKDF_INFO_V2 = "continuum-home-at-rest-aes256gcm-v2";
const IV_HEX_LEN = 24;
const TAG_HEX_LEN = 32;

interface KeyPair {
  v1Key: Buffer;
  v2Key: Buffer;
}

const keyCache = new Map<string, KeyPair>();

function deriveKeyPair(secret: string): KeyPair {
  const cached = keyCache.get(secret);
  if (cached) return cached;
  const pair: KeyPair = {
    v1Key: crypto.createHash("sha256").update(secret).digest(),
    v2Key: Buffer.from(crypto.hkdfSync("sha512", secret, HKDF_SALT_V2, HKDF_INFO_V2, 32)),
  };
  keyCache.set(secret, pair);
  return pair;
}

function getKeyPairs(envName: string): KeyPair[] {
  const prdSecrets = [
    process.env.CONTINUUM_ENCRYPTION_KEY,
    process.env.CONTINUUM_ENCRYPTION_KEY_PREVIOUS,
  ];
  const uatSecrets = [
    process.env.CONTINUUM_UAT_ENCRYPTION_KEY,
    process.env.CONTINUUM_UAT_ENCRYPTION_KEY_PREVIOUS,
  ];
  const ordered =
    envName.toLowerCase() === "uat"
      ? [...uatSecrets, ...prdSecrets]
      : [...prdSecrets, ...uatSecrets];

  const pairs: KeyPair[] = [];
  for (const s of ordered) {
    const trimmed = s?.trim();
    if (trimmed) pairs.push(deriveKeyPair(trimmed));
  }
  return pairs;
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

function decryptEntry(entry: unknown): unknown {
  if (!entry || typeof entry !== "object") return entry;
  const record = entry as Record<string, unknown>;
  const payload = record.payload;
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return entry;

  const payloadObj = payload as Record<string, unknown>;
  if (typeof payloadObj.encrypted !== "string") return entry;

  const envName = typeof payloadObj.environment === "string" ? payloadObj.environment : "";
  const candidates = getKeyPairs(envName);
  if (candidates.length === 0) return entry;

  const decrypted = tryDecryptPayload(payloadObj.encrypted, candidates);
  if (!decrypted) return entry;

  return {
    ...record,
    payload: {
      ...decrypted,
      ...(envName && decrypted.environment === undefined ? { environment: envName } : {}),
    },
  };
}

export function decryptAuditLogResponse<T>(data: T): T {
  if (Array.isArray(data)) {
    return data.map(decryptEntry) as unknown as T;
  }
  if (data && typeof data === "object") {
    const obj = data as Record<string, unknown>;
    if (Array.isArray(obj.results)) {
      return {
        ...obj,
        results: obj.results.map(decryptEntry),
      } as unknown as T;
    }
  }
  return data;
}
