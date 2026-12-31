import crypto from "node:crypto";

const PREFIX = "enc:v1:";

function masterKey(): Buffer {
  const raw =
    process.env.MONOLITH_MASTER_KEK?.trim() ||
    process.env.NEXTAUTH_SECRET?.trim() ||
    process.env.MONOLITH_API_KEY?.trim() ||
    "monolith-dev-local-kek";
  return crypto.createHash("sha256").update(`monolith-kek:${raw}`).digest();
}

export function wrapSecret(plaintext: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", masterKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function unwrapSecret(wrapped: string): string | null {
  if (!wrapped.startsWith(PREFIX)) return null;
  const parts = wrapped.slice(PREFIX.length).split(":");
  if (parts.length !== 3) return null;
  const [ivHex, tagHex, cipherHex] = parts;
  try {
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      masterKey(),
      Buffer.from(ivHex, "hex")
    );
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    const plain = Buffer.concat([
      decipher.update(Buffer.from(cipherHex, "hex")),
      decipher.final(),
    ]);
    return plain.toString("utf8");
  } catch {
    return null;
  }
}
