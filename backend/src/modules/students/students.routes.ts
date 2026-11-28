import { Router } from "express";
import { authenticate, requireRoles } from "../../shared/middleware/auth.middleware";
import { validate } from "../../shared/middleware/validate.middleware";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { idParamSchema } from "../../shared/utils/validation";
import { studentsController } from "./students.controller";
import {
  assignStudentSchema,
  createStudentSchema,
  listStudentsQuerySchema,
  updateStudentSchema,
} from "./students.validation";

export const adminStudentsRouter = Router();
adminStudentsRouter.use(authenticate, requireRoles("ADMIN"));

adminStudentsRouter.get(
  "/",
  validate({ query: listStudentsQuerySchema }),
  asyncHandler(studentsController.listStudents),
);
adminStudentsRouter.get(
  "/:id",
  validate({ params: idParamSchema }),
  asyncHandler(studentsController.getStudent),
);
adminStudentsRouter.post(
  "/",
  validate({ body: createStudentSchema }),
  asyncHandler(studentsController.createStudent),
);
adminStudentsRouter.patch(
  "/:id",
  validate({ params: idParamSchema, body: updateStudentSchema }),
  asyncHandler(studentsController.updateStudent),
);
adminStudentsRouter.patch(
  "/:id/assignment",
  validate({ params: idParamSchema, body: assignStudentSchema }),
  asyncHandler(studentsController.assignStudent),
);
adminStudentsRouter.delete(
  "/:id",
  validate({ params: idParamSchema }),
  asyncHandler(studentsController.deleteStudent),
);
