import crypto from "node:crypto";
import bcrypt from "bcrypt";

const BCRYPT_ROUNDS = process.env.NODE_ENV === "test" ? 4 : 12;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}

export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("hex");
}

export function hashToken(rawToken: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(rawToken).digest("hex");
}
