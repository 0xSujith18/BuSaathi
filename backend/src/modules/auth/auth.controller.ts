import type { Request, Response } from "express";
import { UnauthorizedError } from "../../shared/utils/errors";
import { authService } from "./auth.service";
import type { ForgotPasswordDto, LoginDto, RegisterDto, ResetPasswordDto } from "./auth.validation";

export const authController = {
  async register(req: Request, res: Response): Promise<void> {
    const result = await authService.registerStudent(req.body as RegisterDto);
    res.status(201).json(result);
  },

  async login(req: Request, res: Response): Promise<void> {
    const result = await authService.login(req.body as LoginDto);
    res.status(200).json(result);
  },

  async me(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError("Session expired. Please sign in again.");
    }
    const user = await authService.getMe(req.user.id);
    res.status(200).json({ user });
  },

  async forgotPassword(req: Request, res: Response): Promise<void> {
    await authService.forgotPassword(req.body as ForgotPasswordDto);
    res.status(200).json({
      message: "If an account exists for that email, a reset link is on its way.",
    });
  },

  async resetPassword(req: Request, res: Response): Promise<void> {
    await authService.resetPassword(req.body as ResetPasswordDto);
    res.status(200).json({
      message: "Your password has been updated. You can now sign in.",
    });
  },
};
