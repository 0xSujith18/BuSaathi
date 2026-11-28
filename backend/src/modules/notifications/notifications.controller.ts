import type { Request, Response } from "express";
import { UnauthorizedError } from "../../shared/utils/errors";
import { notificationsService } from "./notifications.service";

export const notificationsController = {
  async list(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError();
    const { page, limit } = req.query as unknown as { page: number; limit: number };
    const result = await notificationsService.listForUser(req.user.id, page, limit);
    res.json(result);
  },

  async unreadCount(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError();
    const unreadCount = await notificationsService.getUnreadCount(req.user.id);
    res.json({ unreadCount });
  },

  async markRead(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError();
    const notification = await notificationsService.markRead(req.user.id, req.params.id);
    res.json({ notification });
  },

  async markAllRead(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError();
    const updatedCount = await notificationsService.markAllRead(req.user.id);
    res.json({ updatedCount });
  },
};
