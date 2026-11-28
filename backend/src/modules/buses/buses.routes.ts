import { Router } from "express";
import { authenticate, requireRoles } from "../../shared/middleware/auth.middleware";
import { validate } from "../../shared/middleware/validate.middleware";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { idParamSchema } from "../../shared/utils/validation";
import { busesController } from "./buses.controller";
import { createBusSchema, listBusesQuerySchema, updateBusSchema } from "./buses.validation";

export const adminBusesRouter = Router();
adminBusesRouter.use(authenticate, requireRoles("ADMIN"));

adminBusesRouter.get(
  "/",
  validate({ query: listBusesQuerySchema }),
  asyncHandler(busesController.listBuses),
);
adminBusesRouter.get(
  "/:id",
  validate({ params: idParamSchema }),
  asyncHandler(busesController.getBus),
);
adminBusesRouter.post(
  "/",
  validate({ body: createBusSchema }),
  asyncHandler(busesController.createBus),
);
adminBusesRouter.patch(
  "/:id",
  validate({ params: idParamSchema, body: updateBusSchema }),
  asyncHandler(busesController.updateBus),
);
adminBusesRouter.delete(
  "/:id",
  validate({ params: idParamSchema }),
  asyncHandler(busesController.deleteBus),
);
