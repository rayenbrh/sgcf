import { Router } from "express";
import type { Request } from "express";
import mongoose from "mongoose";
import { z } from "zod";

import { auditLog } from "../middleware/audit.middleware";
import { requireAuth } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/rbac.middleware";
import { validate, validateQuery } from "../middleware/validate.middleware";
import * as clientService from "../services/client.service";
import { asyncHandler } from "../utils/asyncHandler";
import { BadRequestError } from "../utils/errors";
import { sendCreated, sendNoContent, sendPaginated, sendSuccess } from "../utils/response";

const getRouteParamId = (req: Request, key: string): string => {
  const value = req.params[key];
  return Array.isArray(value) ? value[0] : value;
};

const listClientsQuerySchema = z
  .object({
    search: z.string().optional(),
    isActive: z.enum(["true", "false"]).optional(),
    city: z.string().optional(),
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

const createClientBodySchema = z.object({
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  email: z.string().email(),
  phone: z.string().max(30).optional(),
  address: z.string().max(255).optional(),
  city: z.string().max(100).optional(),
  postalCode: z.string().max(20).optional(),
  notes: z.string().max(1000).optional(),
  userId: z.string().optional()
});

const patchClientBodySchema = z.object({
  firstName: z.string().trim().min(1).max(100).optional(),
  lastName: z.string().trim().min(1).max(100).optional(),
  email: z.string().email().optional(),
  phone: z.string().max(30).optional(),
  address: z.string().max(255).optional(),
  city: z.string().max(100).optional(),
  postalCode: z.string().max(20).optional(),
  notes: z.string().max(1000).optional(),
  userId: z.union([z.string(), z.null()]).optional()
});

export const clientsRouter = Router();

clientsRouter.get(
  "/",
  requireAuth,
  validateQuery(listClientsQuerySchema),
  asyncHandler(async (req, res) => {
    const query = req.query as z.infer<typeof listClientsQuerySchema>;
    const page = Math.max(1, parseInt(query.page, 10));
    const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10)));

    const filters: { search?: string; isActive?: boolean; city?: string } = {};

    if (query.search !== undefined) {
      filters.search = query.search;
    }

    if (query.isActive !== undefined) {
      filters.isActive = query.isActive === "true";
    }

    if (query.city !== undefined) {
      filters.city = query.city;
    }

    const { clients, total } = await clientService.listClients(req.user!, filters, page, limit);
    sendPaginated(res, clients, page, limit, total);
  })
);

clientsRouter.post(
  "/",
  requireAuth,
  requireRole("admin", "manager"),
  validate(createClientBodySchema),
  auditLog("client.create", "client"),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof createClientBodySchema>;
    const client = await clientService.createClient(body, req.user!.userId);
    sendCreated(res, client);
  })
);

clientsRouter.get(
  "/:id/stats",
  requireAuth,
  requireRole("admin", "manager", "employee"),
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const stats = await clientService.getClientStats(id);
    sendSuccess(res, stats);
  })
);

clientsRouter.get(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const client = await clientService.getClientById(id, req.user!);
    sendSuccess(res, client);
  })
);

clientsRouter.patch(
  "/:id",
  requireAuth,
  requireRole("admin", "manager"),
  validate(patchClientBodySchema),
  auditLog("client.update", "client"),
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const body = req.body as z.infer<typeof patchClientBodySchema>;
    const updated = await clientService.updateClient(id, body, req.user!.userId);
    sendSuccess(res, updated);
  })
);

clientsRouter.delete(
  "/:id",
  requireAuth,
  requireRole("admin"),
  auditLog("client.delete", "client"),
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    await clientService.deleteClient(id);
    sendNoContent(res);
  })
);

clientsRouter.post(
  "/:id/archive",
  requireAuth,
  requireRole("admin", "manager"),
  auditLog("client.update", "client"),
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const archived = await clientService.archiveClient(id, req.user!.userId);
    sendSuccess(res, archived);
  })
);
