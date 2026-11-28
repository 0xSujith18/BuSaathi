import type { Request, Response } from "express";
import { UnauthorizedError } from "../../shared/utils/errors";
import { driversService } from "./drivers.service";

export const driversController = {
  async listDrivers(req: Request, res: Response): Promise<void> {
    const result = await driversService.listDrivers(req.query as never);
    res.json(result);
  },

  async getDriver(req: Request, res: Response): Promise<void> {
    const driver = await driversService.getDriver(req.params.id);
    res.json({ driver });
  },

  async createDriver(req: Request, res: Response): Promise<void> {
    const driver = await driversService.createDriver(req.body);
    res.status(201).json({ driver });
  },

  async updateDriver(req: Request, res: Response): Promise<void> {
    const driver = await driversService.updateDriver(req.params.id, req.body);
    res.json({ driver });
  },

  async deleteDriver(req: Request, res: Response): Promise<void> {
    await driversService.deleteDriver(req.params.id);
    res.json({ deleted: true });
  },

  async getAssignment(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError();
    const assignment = await driversService.getDriverAssignment(req.user.id);
    res.json(assignment);
  },

  async updatePreferences(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError();
    const prefs = await driversService.updateDriverPreferences(
      req.user.id,
      req.body.preferredLanguage,
    );
    res.json(prefs);
  },
};
