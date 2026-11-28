import { Router } from "express";
import { authenticate, requireRoles } from "../../shared/middleware/auth.middleware";
import { validate } from "../../shared/middleware/validate.middleware";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { reportsController } from "./reports.controller";
import { dateRangeQuerySchema } from "./reports.validation";

export const adminReportsRouter = Router();
const adminOnly = [authenticate, requireRoles("ADMIN")];

adminReportsRouter.get("/dashboard", ...adminOnly, asyncHandler(reportsController.dashboard));
adminReportsRouter.get(
  "/reports/overview",
  ...adminOnly,
  validate({ query: dateRangeQuerySchema }),
  asyncHandler(reportsController.overview),
);
adminReportsRouter.get(
  "/reports/trips",
  ...adminOnly,
  validate({ query: dateRangeQuerySchema }),
  asyncHandler(reportsController.trips),
);
adminReportsRouter.get(
  "/reports/buses",
  ...adminOnly,
  validate({ query: dateRangeQuerySchema }),
  asyncHandler(reportsController.buses),
);
adminReportsRouter.get("/reports/students", ...adminOnly, asyncHandler(reportsController.students));
