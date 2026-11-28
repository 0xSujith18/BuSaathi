import { getEnv } from "../../config/env";
import { prisma } from "../../config/prisma";
import { sendEmail } from "../../shared/utils/email";
import { BadRequestError, UnauthorizedError } from "../../shared/utils/errors";
import { signAccessToken } from "../../shared/utils/jwt";
import {
  generateOpaqueToken,
  hashPassword,
  hashToken,
  verifyPassword,
} from "../../shared/utils/password";
import { toPublicUser, usersService, type PublicUser } from "../users/users.service";
import type { ForgotPasswordDto, LoginDto, RegisterDto, ResetPasswordDto } from "./auth.validation";

export interface AuthResult {
  token: string;
  user: PublicUser;
}

export const authService = {
  async registerStudent(input: RegisterDto): Promise<AuthResult> {
    const email = input.email.trim().toLowerCase();
    const registerNumber = input.registerNumber.trim().toUpperCase();

    await usersService.ensureUniqueEmail(email);
    await usersService.ensureUniqueRegisterNumber(registerNumber);

    const passwordHash = await hashPassword(input.password);
    const created = await prisma.user.create({
      data: {
        name: input.name.trim(),
        email,
        passwordHash,
        role: "STUDENT",
        registerNumber,
        department: input.department,
        year: input.year,
        phone: input.phone.trim(),
        isActive: true,
      },
    });

    const user = toPublicUser(created);
    const token = signAccessToken({ sub: user.id, role: user.role, email: user.email });
    return { token, user };
  },

  async login(input: LoginDto): Promise<AuthResult> {
    const userRecord = await usersService.findByIdentifier(input.identifier);
    if (!userRecord || !userRecord.isActive) {
      throw new UnauthorizedError("Email, user ID or password is incorrect.");
    }

    const ok = await verifyPassword(input.password, userRecord.passwordHash);
    if (!ok) {
      throw new UnauthorizedError("Email, user ID or password is incorrect.");
    }

    const user = toPublicUser(userRecord);
    const token = signAccessToken({ sub: user.id, role: user.role, email: user.email });
    return { token, user };
  },

  async getMe(userId: string): Promise<PublicUser> {
    const userRecord = await usersService.findById(userId);
    if (!userRecord || !userRecord.isActive) {
      throw new UnauthorizedError("Session expired. Please sign in again.");
    }
    return toPublicUser(userRecord);
  },

  async forgotPassword(input: ForgotPasswordDto): Promise<void> {
    const userRecord = await usersService.findByEmail(input.email);
    if (!userRecord || !userRecord.isActive) {
      return;
    }

    const env = getEnv();
    const rawToken = generateOpaqueToken(32);
    const tokenHash = hashToken(rawToken, env.EFFECTIVE_RESET_SECRET);
    const expiresAt = new Date(Date.now() + env.PASSWORD_RESET_EXPIRES_MINUTES * 60_000);

    await prisma.passwordResetToken.create({
      data: {
        userId: userRecord.id,
        tokenHash,
        expiresAt,
      },
    });

    const origin = env.CLIENT_ORIGINS[0] ?? "http://localhost:5173";
    const resetUrl = `${origin}/reset-password?token=${encodeURIComponent(rawToken)}`;

    await sendEmail({
      to: userRecord.email,
      subject: "Reset your BusSaathi password",
      text: `Hello ${userRecord.name},\n\nUse this link within ${env.PASSWORD_RESET_EXPIRES_MINUTES} minutes to choose a new BusSaathi password:\n${resetUrl}\n\nIf you did not request a password reset, you can safely ignore this message.`,
    });
  },

  async resetPassword(input: ResetPasswordDto): Promise<void> {
    const env = getEnv();
    const tokenHash = hashToken(input.token.trim(), env.EFFECTIVE_RESET_SECRET);
    const now = new Date();

    const record = await prisma.passwordResetToken.findFirst({
      where: {
        tokenHash,
        usedAt: null,
        expiresAt: { gt: now },
      },
    });
    if (!record) {
      throw new BadRequestError("Password reset link is invalid or has expired.");
    }

    const userRecord = await usersService.findById(record.userId);
    if (!userRecord || !userRecord.isActive) {
      throw new BadRequestError("Password reset link is invalid or has expired.");
    }

    const passwordHash = await hashPassword(input.password);
    await prisma.$transaction([
      prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      }),
      prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: now },
      }),
    ]);
  },
};
