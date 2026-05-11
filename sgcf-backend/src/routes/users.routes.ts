import { Router } from "express";
import type { Request } from "express";
import mongoose from "mongoose";
import { z } from "zod";

import { auditLog } from "../middleware/audit.middleware";
import { requireAuth } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/rbac.middleware";
import { validate, validateQuery } from "../middleware/validate.middleware";
import * as userService from "../services/user.service";
import { UserRole } from "../types";
import { asyncHandler } from "../utils/asyncHandler";
import { BadRequestError } from "../utils/errors";
import { sendCreated, sendPaginated, sendSuccess } from "../utils/response";

const listQuerySchema = z
  .object({
    role: z.enum(["admin", "manager", "employee", "client"]).optional(),
    isActive: z.enum(["true", "false"]).optional(),
    search: z.string().optional(),
    page: z.string().regex(/^\d+$/).optional().default("1"),
    limit: z.string().regex(/^\d+$/).optional().default("20")
  })
  .refine(
    (data) => {
      const lim = parseInt(data.limit, 10);
      return lim >= 1 && lim <= 100;
    },
    { message: "limit must be between 1 and 100" }
  );

const createBodySchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(8),
  role: z.enum(["admin", "manager", "employee", "client"]),
  clientId: z.string().optional()
});

const patchBodySchema = z.object({
  name: z.string().min(2).max(100).optional(),
  email: z.string().email().optional(),
  role: z.enum(["admin", "manager", "employee", "client"]).optional(),
  isActive: z.boolean().optional(),
  clientId: z.string().optional()
});

export const usersRouter = Router();

const getRouteParamId = (req: Request, key: string): string => {
  const value = req.params[key];
  return Array.isArray(value) ? value[0] : value;
};

usersRouter.use(requireAuth, requireRole("admin"));

usersRouter.get(
  "/",
  validateQuery(listQuerySchema),
  asyncHandler(async (req, res) => {
    const query = req.query as z.infer<typeof listQuerySchema>;
    const page = Math.max(1, parseInt(query.page, 10));
    const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10)));

    const filters: {
      role?: UserRole;
      isActive?: boolean;
      search?: string;
    } = {};

    if (query.role !== undefined) {
      filters.role = query.role;
    }

    if (query.isActive !== undefined) {
      filters.isActive = query.isActive === "true";
    }

    if (query.search !== undefined) {
      filters.search = query.search;
    }

    const { users, total } = await userService.listUsers(filters, page, limit);
    sendPaginated(res, users, page, limit, total);
  })
);

usersRouter.post(
  "/",
  validate(createBodySchema),
  auditLog("user.create", "user"),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof createBodySchema>;
    const user = await userService.createUser(body, req.user!.role);
    sendCreated(res, user);
  })
);

usersRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const user = await userService.getUserById(id);
    sendSuccess(res, user);
  })
);

usersRouter.patch(
  "/:id",
  validate(patchBodySchema),
  auditLog("user.update", "user"),
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const body = req.body as z.infer<typeof patchBodySchema>;
    const user = await userService.updateUser(id, body);
    sendSuccess(res, user);
  })
);

usersRouter.post(
  "/:id/deactivate",
  auditLog("user.update", "user"),
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const user = await userService.deactivateUser(id);
    sendSuccess(res, user);
  })
);

usersRouter.post(
  "/:id/reactivate",
  auditLog("user.update", "user"),
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const user = await userService.reactivateUser(id);
    sendSuccess(res, user);
  })
);
