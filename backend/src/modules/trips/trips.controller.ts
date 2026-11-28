import type { TripStatus } from "@prisma/client";
import type { Request, Response } from "express";
import { UnauthorizedError } from "../../shared/utils/errors";
import { parseDateRange } from "../../shared/utils/validation";
import { tripsService } from "./trips.service";

export const tripsController = {
  async startTrip(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError();
    const trip = await tripsService.startTrip(req.user.id, req.body.direction);
    res.status(201).json({ trip });
  },

  async getActiveTrip(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError();
    const trip = await tripsService.getDriverActiveTrip(req.user.id);
    res.json({ trip });
  },

  async getTripHistory(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError();
    const { page, limit } = req.query as unknown as { page: number; limit: number };
    const result = await tripsService.listDriverHistory(req.user.id, page, limit);
    res.json(result);
  },

  async updateStopState(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError();
    const trip = await tripsService.updateTripStopState(req.user.id, req.params.tripId, req.body);
    res.json({ trip });
  },

  async completeTrip(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError();
    const trip = await tripsService.completeTrip(req.user.id, req.params.tripId);
    res.json({ trip });
  },

  async listAdminTrips(req: Request, res: Response): Promise<void> {
    const q = req.query as unknown as {
      status?: TripStatus;
      busId?: string;
      from?: string;
      to?: string;
      page: number;
      limit: number;
    };
    const { from, to } = parseDateRange(q.from, q.to);
    const result = await tripsService.listAdminTrips({
      status: q.status,
      busId: q.busId,
      from,
      to,
      page: q.page,
      limit: q.limit,
    });
    res.json(result);
  },
};
