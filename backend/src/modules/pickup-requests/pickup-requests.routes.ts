import { Router } from "express";
import { authenticate, requireRoles } from "../../shared/middleware/auth.middleware";
import { validate } from "../../shared/middleware/validate.middleware";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { pickupRequestsController } from "./pickup-requests.controller";
import {
  createPickupRequestSchema,
  driverPickupQuerySchema,
  pickupRequestIdParamSchema,
} from "./pickup-requests.validation";

export const studentPickupRouter = Router();
studentPickupRouter.use(authenticate, requireRoles("STUDENT"));

studentPickupRouter.post(
  "/",
  validate({ body: createPickupRequestSchema }),
  asyncHandler(pickupRequestsController.create),
);
studentPickupRouter.get("/", asyncHandler(pickupRequestsController.listForStudent));
studentPickupRouter.get(
  "/:id",
  validate({ params: pickupRequestIdParamSchema }),
  asyncHandler(pickupRequestsController.getForStudent),
);
studentPickupRouter.patch(
  "/:id/cancel",
  validate({ params: pickupRequestIdParamSchema }),
  asyncHandler(pickupRequestsController.cancelForStudent),
);

export const driverPickupRouter = Router();
driverPickupRouter.use(authenticate, requireRoles("DRIVER"));

driverPickupRouter.get(
  "/",
  validate({ query: driverPickupQuerySchema }),
  asyncHandler(pickupRequestsController.listForDriver),
);
driverPickupRouter.patch(
  "/:id/acknowledge",
  validate({ params: pickupRequestIdParamSchema }),
  asyncHandler(pickupRequestsController.acknowledge),
);
driverPickupRouter.patch(
  "/:id/accept",
  validate({ params: pickupRequestIdParamSchema }),
  asyncHandler(pickupRequestsController.accept),
);
driverPickupRouter.patch(
  "/:id/reject",
  validate({ params: pickupRequestIdParamSchema }),
  asyncHandler(pickupRequestsController.reject),
);
driverPickupRouter.patch(
  "/:id/complete",
  validate({ params: pickupRequestIdParamSchema }),
  asyncHandler(pickupRequestsController.complete),
);
