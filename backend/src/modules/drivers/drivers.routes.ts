import { Router } from "express";
import { authenticate, requireRoles } from "../../shared/middleware/auth.middleware";
import { validate } from "../../shared/middleware/validate.middleware";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { idParamSchema } from "../../shared/utils/validation";
import { driversController } from "./drivers.controller";
import {
  createDriverSchema,
  listDriversQuerySchema,
  updateDriverPreferencesSchema,
  updateDriverSchema,
} from "./drivers.validation";

export const adminDriversRouter = Router();
adminDriversRouter.use(authenticate, requireRoles("ADMIN"));

adminDriversRouter.get(
  "/",
  validate({ query: listDriversQuerySchema }),
  asyncHandler(driversController.listDrivers),
);
adminDriversRouter.get(
  "/:id",
  validate({ params: idParamSchema }),
  asyncHandler(driversController.getDriver),
);
adminDriversRouter.post(
  "/",
  validate({ body: createDriverSchema }),
  asyncHandler(driversController.createDriver),
);
adminDriversRouter.patch(
  "/:id",
  validate({ params: idParamSchema, body: updateDriverSchema }),
  asyncHandler(driversController.updateDriver),
);
adminDriversRouter.delete(
  "/:id",
  validate({ params: idParamSchema }),
  asyncHandler(driversController.deleteDriver),
);

export const driverSelfRouter = Router();
const driverOnly = [authenticate, requireRoles("DRIVER")];

driverSelfRouter.get("/assignment", ...driverOnly, asyncHandler(driversController.getAssignment));
driverSelfRouter.patch(
  "/preferences",
  ...driverOnly,
  validate({ body: updateDriverPreferencesSchema }),
  asyncHandler(driversController.updatePreferences),
);
