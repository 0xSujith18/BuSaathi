import type { Role } from "@prisma/client";
import type { NextFunction, Request, RequestHandler, Response } from "express";
import { prisma } from "../../config/prisma";
import { toPublicUser } from "../../modules/users/users.service";
import { ForbiddenError, UnauthorizedError } from "../utils/errors";
import { verifyAccessToken } from "../utils/jwt";

export const authenticate: RequestHandler = async (
  req: Request,
  _res: Response,
  next: NextFunction,
) => {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith("Bearer ")) {
      throw new UnauthorizedError("Session expired. Please sign in again.");
    }

    const token = header.slice("Bearer ".length).trim();
    if (!token) {
      throw new UnauthorizedError("Session expired. Please sign in again.");
    }

    const payload = verifyAccessToken(token);
    const userRecord = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!userRecord || !userRecord.isActive) {
      throw new UnauthorizedError("Session expired. Please sign in again.");
    }

    req.user = toPublicUser(userRecord);
    next();
  } catch (err) {
    next(err);
  }
};

export function requireRoles(...roles: Role[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      next(new UnauthorizedError("Authentication required."));
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(new ForbiddenError("You do not have permission to access this resource."));
      return;
    }
    next();
  };
}
