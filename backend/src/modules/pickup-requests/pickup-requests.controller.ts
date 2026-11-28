import type { Request, Response } from "express";
import { UnauthorizedError } from "../../shared/utils/errors";
import { pickupRequestsService } from "./pickup-requests.service";

export const pickupRequestsController = {
  async create(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError();
    const request = await pickupRequestsService.createPickupRequest(req.user.id, req.body);
    res.status(201).json({ request });
  },

  async listForStudent(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError();
    const requests = await pickupRequestsService.listStudentRequests(req.user.id);
    res.json({ requests });
  },

  async getForStudent(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError();
    const request = await pickupRequestsService.getStudentRequestById(req.user.id, req.params.id);
    res.json({ request });
  },

  async cancelForStudent(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError();
    const request = await pickupRequestsService.cancelStudentRequest(req.user.id, req.params.id);
    res.json({ request });
  },

  async listForDriver(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError();
    const tripId = typeof req.query.tripId === "string" ? req.query.tripId : undefined;
    const requests = await pickupRequestsService.listDriverRequests(req.user.id, tripId);
    res.json({ requests });
  },

  async acknowledge(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError();
    const request = await pickupRequestsService.transitionDriverRequest(
      req.user.id,
      req.params.id,
      "ACKNOWLEDGED",
    );
    res.json({ request });
  },

  async accept(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError();
    const request = await pickupRequestsService.transitionDriverRequest(
      req.user.id,
      req.params.id,
      "ACCEPTED",
    );
    res.json({ request });
  },

  async reject(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError();
    const request = await pickupRequestsService.transitionDriverRequest(
      req.user.id,
      req.params.id,
      "REJECTED",
    );
    res.json({ request });
  },

  async complete(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError();
    const request = await pickupRequestsService.transitionDriverRequest(
      req.user.id,
      req.params.id,
      "COMPLETED",
    );
    res.json({ request });
  },
};
