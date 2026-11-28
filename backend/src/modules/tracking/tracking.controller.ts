import type { Request, Response } from "express";
import { UnauthorizedError } from "../../shared/utils/errors";
import { trackingService } from "./tracking.service";

export const trackingController = {
  async submitLocation(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError();
    const result = await trackingService.submitLocationUpdate(
      req.user.id,
      req.params.tripId,
      req.body,
    );
    res.json(result);
  },

  async getStudentOverview(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError();
    const tracking = await trackingService.getStudentTracking(req.user.id);
    res.json(tracking);
  },

  async getStudentTrack(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError();
    const tracking = await trackingService.getStudentTracking(req.user.id);
    res.json(tracking);
  },

  async getStudentRoute(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError();
    const tracking = await trackingService.getStudentTracking(req.user.id);
    res.json({
      assigned: tracking.assigned,
      bus: tracking.bus,
      driver: tracking.driver,
      route: tracking.route,
      myStop: tracking.myStop,
    });
  },

  async getAdminTracking(req: Request, res: Response): Promise<void> {
    const vehicles = await trackingService.getAdminFleetTracking(req.query as never);
    res.json({ vehicles });
  },

  async getAdminBusTracking(req: Request, res: Response): Promise<void> {
    const vehicle = await trackingService.getAdminTrackedVehicle(req.params.busId);
    res.json({ vehicle });
  },
};
