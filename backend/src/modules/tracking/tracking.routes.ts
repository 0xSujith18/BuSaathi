import { Router } from "express";
import { authenticate, requireRoles } from "../../shared/middleware/auth.middleware";
import { validate } from "../../shared/middleware/validate.middleware";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { tripIdParamSchema } from "../trips/trips.validation";
import { trackingController } from "./tracking.controller";
import {
  adminTrackingQuerySchema,
  busIdParamSchema,
  locationUpdateSchema,
} from "./tracking.validation";

export const driverTrackingRouter = Router();
driverTrackingRouter.post(
  "/:tripId/location",
  authenticate,
  requireRoles("DRIVER"),
  validate({ params: tripIdParamSchema, body: locationUpdateSchema }),
  asyncHandler(trackingController.submitLocation),
);

export const studentTrackingRouter = Router();
const studentOnly = [authenticate, requireRoles("STUDENT")];

studentTrackingRouter.get(
  "/overview",
  ...studentOnly,
  asyncHandler(trackingController.getStudentOverview),
);
studentTrackingRouter.get(
  "/track",
  ...studentOnly,
  asyncHandler(trackingController.getStudentTrack),
);
studentTrackingRouter.get(
  "/route",
  ...studentOnly,
  asyncHandler(trackingController.getStudentRoute),
);

export const adminTrackingRouter = Router();
adminTrackingRouter.use(authenticate, requireRoles("ADMIN"));

adminTrackingRouter.get(
  "/",
  validate({ query: adminTrackingQuerySchema }),
  asyncHandler(trackingController.getAdminTracking),
);
adminTrackingRouter.get(
  "/:busId",
  validate({ params: busIdParamSchema }),
  asyncHandler(trackingController.getAdminBusTracking),
);
