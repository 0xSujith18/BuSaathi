import type { Request, Response } from "express";
import { routesService } from "./routes.service";

export const routesController = {
  async listRoutes(req: Request, res: Response): Promise<void> {
    const onlyActive = req.user?.role === "ADMIN" ? undefined : true;
    const routes = await routesService.listRoutes(onlyActive);
    res.json({ routes });
  },

  async getRoute(req: Request, res: Response): Promise<void> {
    const route = await routesService.getRoute(req.params.id);
    res.json({ route });
  },

  async createRoute(req: Request, res: Response): Promise<void> {
    const route = await routesService.createRoute(req.body);
    res.status(201).json({ route });
  },

  async updateRoute(req: Request, res: Response): Promise<void> {
    const route = await routesService.updateRoute(req.params.id, req.body);
    res.json({ route });
  },

  async deleteRoute(req: Request, res: Response): Promise<void> {
    await routesService.deleteRoute(req.params.id);
    res.json({ deleted: true });
  },

  async addStop(req: Request, res: Response): Promise<void> {
    const stop = await routesService.addStop(req.params.routeId, req.body);
    res.status(201).json({ stop });
  },

  async updateStop(req: Request, res: Response): Promise<void> {
    const stop = await routesService.updateStop(req.params.id, req.body);
    res.json({ stop });
  },

  async deleteStop(req: Request, res: Response): Promise<void> {
    await routesService.deleteStop(req.params.id);
    res.json({ deleted: true });
  },
};
