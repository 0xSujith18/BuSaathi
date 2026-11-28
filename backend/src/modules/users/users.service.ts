import type { User } from "@prisma/client";
import { prisma } from "../../config/prisma";
import { ConflictError } from "../../shared/utils/errors";

export type PublicUser = Pick<User, "id" | "name" | "email" | "role"> & {
  phone?: string;
  registerNumber?: string;
  department?: string;
  year?: number;
};

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    ...(user.phone !== null && user.phone !== undefined ? { phone: user.phone } : {}),
    ...(user.registerNumber !== null && user.registerNumber !== undefined
      ? { registerNumber: user.registerNumber }
      : {}),
    ...(user.department !== null && user.department !== undefined
      ? { department: user.department }
      : {}),
    ...(user.year !== null && user.year !== undefined ? { year: user.year } : {}),
  };
}

export const usersService = {
  findById(id: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { id } });
  },

  findByEmail(email: string): Promise<User | null> {
    const normalized = email.trim().toLowerCase();
    return prisma.user.findFirst({
      where: { email: { equals: normalized, mode: "insensitive" } },
    });
  },

  findByRegisterNumber(registerNumber: string): Promise<User | null> {
    const normalized = registerNumber.trim();
    return prisma.user.findFirst({
      where: { registerNumber: { equals: normalized, mode: "insensitive" } },
    });
  },

  findByIdentifier(identifier: string): Promise<User | null> {
    const trimmed = identifier.trim();
    return prisma.user.findFirst({
      where: {
        OR: [
          { email: { equals: trimmed.toLowerCase(), mode: "insensitive" } },
          { registerNumber: { equals: trimmed, mode: "insensitive" } },
        ],
      },
    });
  },

  async ensureUniqueEmail(email: string, excludeUserId?: string): Promise<void> {
    const existing = await this.findByEmail(email);
    if (existing && existing.id !== excludeUserId) {
      throw new ConflictError("An account with this email already exists.");
    }
  },

  async ensureUniqueRegisterNumber(registerNumber: string, excludeUserId?: string): Promise<void> {
    const existing = await this.findByRegisterNumber(registerNumber);
    if (existing && existing.id !== excludeUserId) {
      throw new ConflictError("An account with this register number already exists.");
    }
  },
};
