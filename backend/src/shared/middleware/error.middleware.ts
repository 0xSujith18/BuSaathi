import { Prisma } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { logger } from "../../config/logger";
import { AppError } from "../utils/errors";

export const notFoundHandler = (req: Request, res: Response): void => {
  res.status(404).json({
    error: {
      message: `Route not found: ${req.method} ${req.originalUrl}`,
    },
  });
};

export const errorHandler = (
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        message: err.message,
        ...(err.details?.length ? { details: err.details } : {}),
      },
    });
    return;
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      path: issue.path.join(".") || "body",
      message: issue.message,
    }));
    res.status(400).json({
      error: {
        message: details[0]?.message ?? "Validation failed.",
        details,
      },
    });
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      const target = Array.isArray(err.meta?.target) ? err.meta.target.join(", ") : "field";
      res.status(409).json({
        error: {
          message: `A record with this ${target} already exists.`,
        },
      });
      return;
    }
    if (err.code === "P2025") {
      res.status(404).json({
        error: {
          message: "Requested record was not found.",
        },
      });
      return;
    }
    if (err.code === "P2003") {
      res.status(409).json({
        error: {
          message: "Operation violates a related record reference.",
        },
      });
      return;
    }
  }

  const message = err instanceof Error ? err.message : "Unexpected internal server error";
  logger.error("Unhandled error", {
    message,
    stack: process.env.NODE_ENV !== "production" && err instanceof Error ? err.stack : undefined,
  });

  res.status(500).json({
    error: {
      message:
        process.env.NODE_ENV === "production"
          ? "Internal server error."
          : message || "Internal server error.",
    },
  });
};
