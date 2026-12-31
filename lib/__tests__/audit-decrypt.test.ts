import crypto from "crypto";
import { describe, expect, it } from "vitest";
import { decryptAuditLogResponse, type AppEncryptionResolver } from "@/lib/audit-decrypt";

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

const mockResolver: AppEncryptionResolver = (appId: string) => {
  if (appId !== "continuum-home") return null;
  return {
    hkdfSalt: HKDF_SALT_V2,
    hkdfInfo: HKDF_INFO_V2,
    keys: [
      { label: "prd", secret: "prd-secret-key" },
      { label: "prd-previous", secret: "prd-prev-key" },
      { label: "uat", secret: "uat-secret-key" },
      { label: "uat-previous", secret: "uat-prev-key" },
    ],
  };
};

describe("decryptAuditLogResponse", () => {
  it("decrypts v2 HKDF payloads using per-app keys and preserves environment", () => {
    const encrypted = encryptPayload("prd-secret-key", { amount: 420, category: "food" }, "v2");
    const output = decryptAuditLogResponse(
      {
        count: 1,
        results: [{ id: "1", sourceApp: "continuum-home", payload: { encrypted, environment: "production" } }],
      },
      mockResolver
    );

    expect(output.results[0].payload).toEqual({
      amount: 420,
      category: "food",
      environment: "production",
    });
  });

  it("decrypts v1 and legacy payloads in an array response", () => {
    const v1 = encryptPayload("prd-secret-key", { item: "v1-item" }, "v1");
    const legacy = encryptPayload("prd-secret-key", { item: "legacy-item" }, "legacy");

    const output = decryptAuditLogResponse(
      [
        { id: "1", sourceApp: "continuum-home", payload: { encrypted: v1 } },
        { id: "2", sourceApp: "continuum-home", payload: { encrypted: legacy } },
      ],
      mockResolver
    );

    expect(output[0].payload).toEqual({ item: "v1-item" });
    expect(output[1].payload).toEqual({ item: "legacy-item" });
  });

  it("prefers UAT keys when environment is uat and falls back to previous keys", () => {
    const uatPrev = encryptPayload("uat-prev-key", { envCheck: "uat-rotated" }, "v2");
    const output = decryptAuditLogResponse(
      {
        results: [{ id: "1", sourceApp: "continuum-home", payload: { encrypted: uatPrev, environment: "uat" } }],
      },
      mockResolver
    );

    expect(output.results[0].payload).toEqual({
      envCheck: "uat-rotated",
      environment: "uat",
    });
  });

  it("leaves entries untouched when no key matches, payload is malformed, or app has no keys", () => {
    const unknownKey = encryptPayload("other-key", { secret: true }, "v2");
    const malformed = { id: "2", sourceApp: "continuum-home", payload: { encrypted: "v2:bad" } };
    const plain = { id: "3", sourceApp: "continuum-home", payload: { alreadyPlain: true } };

    const output = decryptAuditLogResponse(
      {
        results: [{ id: "1", sourceApp: "continuum-home", payload: { encrypted: unknownKey } }, malformed, plain],
      },
      mockResolver
    );

    expect(output.results[0].payload).toEqual({ encrypted: unknownKey });
    expect(output.results[1]).toEqual(malformed);
    expect(output.results[2]).toEqual(plain);

    const noKeyOut = decryptAuditLogResponse(
      [{ id: "4", sourceApp: "other-app", payload: { encrypted: unknownKey } }],
      mockResolver
    );
    expect(noKeyOut[0].payload).toEqual({ encrypted: unknownKey });
  });

  it("returns non-array/non-results data as-is", () => {
    expect(decryptAuditLogResponse(null, mockResolver)).toBeNull();
    expect(decryptAuditLogResponse({ foo: "bar" }, mockResolver)).toEqual({ foo: "bar" });
  });
});
