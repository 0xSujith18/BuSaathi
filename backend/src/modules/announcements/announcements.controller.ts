import type { Request, Response } from "express";
import { UnauthorizedError } from "../../shared/utils/errors";
import { announcementsService } from "./announcements.service";

export const announcementsController = {
  async listForDriver(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError();
    const tripId = typeof req.query.tripId === "string" ? req.query.tripId : undefined;
    const announcements = await announcementsService.listDriverAnnouncements(req.user.id, tripId);
    res.json({ announcements });
  },

  async updateStatus(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError();
    const announcement = await announcementsService.markAnnouncementStatus(
      req.user.id,
      req.params.id,
      req.body.status,
    );
    res.json({ announcement });
  },
};
