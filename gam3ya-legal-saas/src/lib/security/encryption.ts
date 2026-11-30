import crypto from "crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12; // 96-bit NIST recommended IV for GCM

function getMasterKey(): Buffer {
  const hexKey = process.env.ENCRYPTION_MASTER_KEY;
  if (!hexKey || !/^[0-9a-fA-F]{64}$/.test(hexKey)) {
    throw new Error("SECURITY_CONFIG_ERROR: ENCRYPTION_MASTER_KEY must be a valid 64-character hex string (32 bytes).");
  }
  return Buffer.from(hexKey, "hex");
}

export interface EncryptedPayload {
  ciphertext: Buffer;
  ivBase64: string;
  authTagBase64: string;
}

export function encryptBuffer(plaintext: Buffer): EncryptedPayload {
  const key = getMasterKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    ciphertext,
    ivBase64: iv.toString("base64"),
    authTagBase64: authTag.toString("base64"),
  };
}

export function decryptBuffer(ciphertext: Buffer, ivBase64: string, authTagBase64: string): Buffer {
  const key = getMasterKey();
  const iv = Buffer.from(ivBase64, "base64");
  const authTag = Buffer.from(authTagBase64, "base64");

  if (iv.length !== IV_LENGTH || authTag.length !== 16) {
    throw new Error("DECRYPTION_ERROR: Invalid IV or authentication tag length.");
  }

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

export function generateSecureShareToken(): { rawToken: string; tokenHash: string } {
  const rawToken = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashToken(rawToken);
  return { rawToken, tokenHash };
}

export function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken, "utf8").digest("hex");
}
