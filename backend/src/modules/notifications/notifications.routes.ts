import { Router } from "express";
import { authenticate, requireRoles } from "../../shared/middleware/auth.middleware";
import { validate } from "../../shared/middleware/validate.middleware";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { idParamSchema, paginationQuerySchema } from "../../shared/utils/validation";
import { notificationsController } from "./notifications.controller";

export const studentNotificationsRouter = Router();
studentNotificationsRouter.use(authenticate, requireRoles("STUDENT"));

studentNotificationsRouter.get(
  "/",
  validate({ query: paginationQuerySchema }),
  asyncHandler(notificationsController.list),
);
studentNotificationsRouter.get("/unread-count", asyncHandler(notificationsController.unreadCount));
studentNotificationsRouter.patch("/read-all", asyncHandler(notificationsController.markAllRead));
studentNotificationsRouter.patch(
  "/:id/read",
  validate({ params: idParamSchema }),
  asyncHandler(notificationsController.markRead),
);
