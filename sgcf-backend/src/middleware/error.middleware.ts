import { ErrorRequestHandler, NextFunction, Request, Response } from "express";
import { Error as MongooseError, mongo } from "mongoose";
import { JsonWebTokenError, TokenExpiredError } from "jsonwebtoken";

import { config } from "../config/env";
import { AppError, ConflictError, NotFoundError, ValidationError } from "../utils/errors";
import { logger } from "../utils/logger";

export const errorHandler: ErrorRequestHandler = (
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
) => {
  if (err instanceof AppError) {
    const logPayload = { statusCode: err.statusCode, message: err.message };
    if (err.statusCode >= 500) {
      logger.error("Operational error", logPayload);
    } else {
      logger.warn("Operational error", logPayload);
    }

    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      statusCode: err.statusCode
    });
    return;
  }

  if (err instanceof MongooseError.ValidationError) {
    const messages = Object.values(err.errors).map((e) => e.message);
    const message = messages.join("; ");
    const validationErr = new ValidationError(message);
    logger.warn("Mongoose validation error", { message });
    res.status(validationErr.statusCode).json({
      success: false,
      message: validationErr.message,
      statusCode: validationErr.statusCode
    });
    return;
  }

  if (err instanceof MongooseError.CastError) {
    logger.warn("Mongoose cast error", { message: err.message });
    res.status(400).json({
      success: false,
      message: "Invalid ID format",
      statusCode: 400
    });
    return;
  }

  if (err instanceof mongo.MongoServerError && err.code === 11000) {
    const field = Object.keys(err.keyPattern ?? {})[0] ?? "Field";
    const conflictErr = new ConflictError(`${field} already exists`);
    logger.warn("Duplicate key error", { field });
    res.status(conflictErr.statusCode).json({
      success: false,
      message: conflictErr.message,
      statusCode: conflictErr.statusCode
    });
    return;
  }

  if (err instanceof JsonWebTokenError || err instanceof TokenExpiredError) {
    logger.warn("JWT error", { message: err.message });
    res.status(401).json({
      success: false,
      message: "Invalid or expired token",
      statusCode: 401
    });
    return;
  }

  if (err instanceof Error) {
    if (config.isDev) {
      logger.error("Unhandled error", { message: err.message, stack: err.stack });
      res.status(500).json({
        success: false,
        message: err.message,
        statusCode: 500
      });
      return;
    }
  }

  logger.error("Unhandled unknown error", { error: err });
  res.status(500).json({
    success: false,
    message: "Internal server error",
    statusCode: 500
  });
};

export const notFoundHandler = (req: Request, _res: Response, next: NextFunction): void => {
  next(new NotFoundError(`Route ${req.method} ${req.originalUrl} not found`));
};
