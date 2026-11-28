import { Router } from "express";
import { authenticate, requireRoles } from "../../shared/middleware/auth.middleware";
import { validate } from "../../shared/middleware/validate.middleware";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { paginationQuerySchema } from "../../shared/utils/validation";
import { tripsController } from "./trips.controller";
import {
  adminTripsQuerySchema,
  startTripSchema,
  tripIdParamSchema,
  updateTripStopStateSchema,
} from "./trips.validation";

export const driverTripsRouter = Router();
driverTripsRouter.use(authenticate, requireRoles("DRIVER"));

driverTripsRouter.post(
  "/start",
  validate({ body: startTripSchema }),
  asyncHandler(tripsController.startTrip),
);
driverTripsRouter.get("/active", asyncHandler(tripsController.getActiveTrip));
driverTripsRouter.get(
  "/history",
  validate({ query: paginationQuerySchema }),
  asyncHandler(tripsController.getTripHistory),
);
driverTripsRouter.post(
  "/:tripId/stop",
  validate({ params: tripIdParamSchema, body: updateTripStopStateSchema }),
  asyncHandler(tripsController.updateStopState),
);
driverTripsRouter.post(
  "/:tripId/complete",
  validate({ params: tripIdParamSchema }),
  asyncHandler(tripsController.completeTrip),
);

export const adminTripsRouter = Router();
adminTripsRouter.use(authenticate, requireRoles("ADMIN"));

adminTripsRouter.get(
  "/",
  validate({ query: adminTripsQuerySchema }),
  asyncHandler(tripsController.listAdminTrips),
);
