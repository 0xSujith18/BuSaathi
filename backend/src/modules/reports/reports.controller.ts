import type { Request, Response } from "express";
import { parseDateRange } from "../../shared/utils/validation";
import { reportsService } from "./reports.service";

export const reportsController = {
  async dashboard(_req: Request, res: Response): Promise<void> {
    const metrics = await reportsService.getDashboardMetrics();
    res.json(metrics);
  },

  async overview(req: Request, res: Response): Promise<void> {
    const report = await reportsService.getOverviewReport(
      parseDateRange(req.query.from, req.query.to),
    );
    res.json(report);
  },

  async trips(req: Request, res: Response): Promise<void> {
    const report = await reportsService.getTripsReport(
      parseDateRange(req.query.from, req.query.to),
    );
    res.json(report);
  },

  async buses(req: Request, res: Response): Promise<void> {
    const report = await reportsService.getBusesReport(
      parseDateRange(req.query.from, req.query.to),
    );
    res.json(report);
  },

  async students(_req: Request, res: Response): Promise<void> {
    const report = await reportsService.getStudentsReport();
    res.json(report);
  },
};
