import { Router } from "express";
import { authenticate, requireRoles } from "../../shared/middleware/auth.middleware";
import { validate } from "../../shared/middleware/validate.middleware";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { idParamSchema } from "../../shared/utils/validation";
import { routesController } from "./routes.controller";
import {
  createRouteSchema,
  routeIdParamSchema,
  stopInputSchema,
  updateRouteSchema,
  updateStopSchema,
} from "./routes.validation";

export const publicRoutesRouter = Router();
publicRoutesRouter.use(authenticate);
publicRoutesRouter.get("/", asyncHandler(routesController.listRoutes));
publicRoutesRouter.get(
  "/:id",
  validate({ params: idParamSchema }),
  asyncHandler(routesController.getRoute),
);

export const adminRoutesRouter = Router();
const adminOnly = [authenticate, requireRoles("ADMIN")];

adminRoutesRouter.post(
  "/routes",
  ...adminOnly,
  validate({ body: createRouteSchema }),
  asyncHandler(routesController.createRoute),
);
adminRoutesRouter.patch(
  "/routes/:id",
  ...adminOnly,
  validate({ params: idParamSchema, body: updateRouteSchema }),
  asyncHandler(routesController.updateRoute),
);
adminRoutesRouter.delete(
  "/routes/:id",
  ...adminOnly,
  validate({ params: idParamSchema }),
  asyncHandler(routesController.deleteRoute),
);
adminRoutesRouter.post(
  "/routes/:routeId/stops",
  ...adminOnly,
  validate({ params: routeIdParamSchema, body: stopInputSchema }),
  asyncHandler(routesController.addStop),
);
adminRoutesRouter.patch(
  "/stops/:id",
  ...adminOnly,
  validate({ params: idParamSchema, body: updateStopSchema }),
  asyncHandler(routesController.updateStop),
);
adminRoutesRouter.delete(
  "/stops/:id",
  ...adminOnly,
  validate({ params: idParamSchema }),
  asyncHandler(routesController.deleteStop),
);
