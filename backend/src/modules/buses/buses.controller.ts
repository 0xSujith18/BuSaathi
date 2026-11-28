import type { Request, Response } from "express";
import { busesService } from "./buses.service";

export const busesController = {
  async listBuses(req: Request, res: Response): Promise<void> {
    const result = await busesService.listBuses(req.query as never);
    res.json(result);
  },

  async getBus(req: Request, res: Response): Promise<void> {
    const bus = await busesService.getBus(req.params.id);
    res.json({ bus });
  },

  async createBus(req: Request, res: Response): Promise<void> {
    const bus = await busesService.createBus(req.body);
    res.status(201).json({ bus });
  },

  async updateBus(req: Request, res: Response): Promise<void> {
    const bus = await busesService.updateBus(req.params.id, req.body);
    res.json({ bus });
  },

  async deleteBus(req: Request, res: Response): Promise<void> {
    await busesService.deleteBus(req.params.id);
    res.json({ deleted: true });
  },
};
