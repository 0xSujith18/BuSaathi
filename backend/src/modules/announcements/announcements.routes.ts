import { Router } from "express";
import { authenticate, requireRoles } from "../../shared/middleware/auth.middleware";
import { validate } from "../../shared/middleware/validate.middleware";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { announcementsController } from "./announcements.controller";
import {
  announcementIdParamSchema,
  listAnnouncementsQuerySchema,
  updateAnnouncementStatusSchema,
} from "./announcements.validation";

export const driverAnnouncementsRouter = Router();
driverAnnouncementsRouter.use(authenticate, requireRoles("DRIVER"));

driverAnnouncementsRouter.get(
  "/",
  validate({ query: listAnnouncementsQuerySchema }),
  asyncHandler(announcementsController.listForDriver),
);
driverAnnouncementsRouter.patch(
  "/:id/status",
  validate({ params: announcementIdParamSchema, body: updateAnnouncementStatusSchema }),
  asyncHandler(announcementsController.updateStatus),
);
