import { RequestHandler } from "express";
import { ZodError, ZodSchema } from "zod";

import { ValidationError } from "../utils/errors";

const parseErrorMessages = (error: ZodError): string => {
  return error.errors
    .map((issue) => {
      const path = issue.path.length > 0 ? `${issue.path.join(".")}: ` : "";
      return `${path}${issue.message}`;
    })
    .join("; ");
};

export const validate =
  <T>(schema: ZodSchema<T>): RequestHandler =>
  (req, _res, next) => {
    try {
      req.body = schema.parse(req.body);
      next();
    } catch (error: unknown) {
      if (error instanceof ZodError) {
        next(new ValidationError(parseErrorMessages(error)));
        return;
      }
      next(error);
    }
  };

export const validateQuery =
  <T>(schema: ZodSchema<T>): RequestHandler =>
  (req, _res, next) => {
    try {
      req.query = schema.parse(req.query) as Record<string, string>;
      next();
    } catch (error: unknown) {
      if (error instanceof ZodError) {
        next(new ValidationError(parseErrorMessages(error)));
        return;
      }
      next(error);
    }
  };

export const validateParams =
  <T>(schema: ZodSchema<T>): RequestHandler =>
  (req, _res, next) => {
    try {
      req.params = schema.parse(req.params) as Record<string, string>;
      next();
    } catch (error: unknown) {
      if (error instanceof ZodError) {
        next(new ValidationError(parseErrorMessages(error)));
        return;
      }
      next(error);
    }
  };
