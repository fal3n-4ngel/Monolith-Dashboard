import crypto from "crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { decryptAuditLogResponse } from "@/lib/audit-decrypt";

const HKDF_SALT_V2 = "continuum-home-salt-v2";
const HKDF_INFO_V2 = "continuum-home-at-rest-aes256gcm-v2";

function encryptPayload(
  secret: string,
  payload: Record<string, unknown>,
  version: "v2" | "v1" | "legacy" = "v2"
): string {
  const key =
    version === "v2"
      ? Buffer.from(crypto.hkdfSync("sha512", secret, HKDF_SALT_V2, HKDF_INFO_V2, 32))
      : crypto.createHash("sha256").update(secret).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  let cipherHex = cipher.update(JSON.stringify(payload), "utf8", "hex");
  cipherHex += cipher.final("hex");
  const tagHex = cipher.getAuthTag().toString("hex");
  const body = `${iv.toString("hex")}:${tagHex}:${cipherHex}`;
  return version === "legacy" ? body : `${version}:${body}`;
}

describe("decryptAuditLogResponse", () => {
  const savedEnv = { ...process.env };

  beforeEach(() => {
    process.env.CONTINUUM_ENCRYPTION_KEY = "prd-secret-key";
    process.env.CONTINUUM_ENCRYPTION_KEY_PREVIOUS = "prd-prev-key";
    process.env.CONTINUUM_UAT_ENCRYPTION_KEY = "uat-secret-key";
    process.env.CONTINUUM_UAT_ENCRYPTION_KEY_PREVIOUS = "uat-prev-key";
  });

  afterEach(() => {
    process.env = { ...savedEnv };
  });

  it("decrypts v2 HKDF payloads in a results wrapper and preserves environment", () => {
    const encrypted = encryptPayload("prd-secret-key", { amount: 420, category: "food" }, "v2");
    const output = decryptAuditLogResponse({
      count: 1,
      results: [{ id: "1", payload: { encrypted, environment: "production" } }],
    });

    expect(output.results[0].payload).toEqual({
      amount: 420,
      category: "food",
      environment: "production",
    });
  });

  it("decrypts v1 and legacy payloads in an array response", () => {
    const v1 = encryptPayload("prd-secret-key", { item: "v1-item" }, "v1");
    const legacy = encryptPayload("prd-secret-key", { item: "legacy-item" }, "legacy");

    const output = decryptAuditLogResponse([
      { id: "1", payload: { encrypted: v1 } },
      { id: "2", payload: { encrypted: legacy } },
    ]);

    expect(output[0].payload).toEqual({ item: "v1-item" });
    expect(output[1].payload).toEqual({ item: "legacy-item" });
  });

  it("prefers UAT keys when environment is uat and falls back to previous keys", () => {
    const uatPrev = encryptPayload("uat-prev-key", { envCheck: "uat-rotated" }, "v2");
    const output = decryptAuditLogResponse({
      results: [{ id: "1", payload: { encrypted: uatPrev, environment: "uat" } }],
    });

    expect(output.results[0].payload).toEqual({
      envCheck: "uat-rotated",
      environment: "uat",
    });
  });

  it("leaves entries untouched when no key matches, payload is malformed, or no keys are configured", () => {
    const unknownKey = encryptPayload("other-key", { secret: true }, "v2");
    const malformed = { id: "2", payload: { encrypted: "v2:bad" } };
    const plain = { id: "3", payload: { alreadyPlain: true } };

    const output = decryptAuditLogResponse({
      results: [{ id: "1", payload: { encrypted: unknownKey } }, malformed, plain],
    });

    expect(output.results[0].payload).toEqual({ encrypted: unknownKey });
    expect(output.results[1]).toEqual(malformed);
    expect(output.results[2]).toEqual(plain);

    delete process.env.CONTINUUM_ENCRYPTION_KEY;
    delete process.env.CONTINUUM_ENCRYPTION_KEY_PREVIOUS;
    delete process.env.CONTINUUM_UAT_ENCRYPTION_KEY;
    delete process.env.CONTINUUM_UAT_ENCRYPTION_KEY_PREVIOUS;

    const noKeyOut = decryptAuditLogResponse([{ id: "4", payload: { encrypted: unknownKey } }]);
    expect(noKeyOut[0].payload).toEqual({ encrypted: unknownKey });
  });

  it("returns non-array/non-results data as-is", () => {
    expect(decryptAuditLogResponse(null)).toBeNull();
    expect(decryptAuditLogResponse({ foo: "bar" })).toEqual({ foo: "bar" });
  });
});
