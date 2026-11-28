import type { Role } from "@prisma/client";
import jwt, { type SignOptions } from "jsonwebtoken";
import { getEnv } from "../../config/env";
import { UnauthorizedError } from "./errors";

export interface AuthTokenPayload {
  sub: string;
  role: Role;
  email: string;
}

export function signAccessToken(payload: AuthTokenPayload): string {
  const env = getEnv();
  const options: SignOptions = {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions["expiresIn"],
  };
  return jwt.sign(payload, env.JWT_SECRET, options);
}

export function verifyAccessToken(token: string): AuthTokenPayload {
  const env = getEnv();
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as jwt.JwtPayload;
    if (
      typeof decoded !== "object" ||
      !decoded ||
      typeof decoded.sub !== "string" ||
      typeof decoded.role !== "string" ||
      typeof decoded.email !== "string"
    ) {
      throw new UnauthorizedError("Session expired. Please sign in again.");
    }
    return {
      sub: decoded.sub,
      role: decoded.role as Role,
      email: decoded.email,
    };
  } catch {
    throw new UnauthorizedError("Session expired. Please sign in again.");
  }
}
