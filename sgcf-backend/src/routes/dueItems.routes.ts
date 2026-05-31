import { Router } from "express";
import type { Request } from "express";
import mongoose from "mongoose";
import { z } from "zod";

import { requireAuth } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/rbac.middleware";
import { validate, validateQuery } from "../middleware/validate.middleware";
import * as dueItemService from "../services/dueItem.service";
import { DueItemStatus } from "../types";
import { asyncHandler } from "../utils/asyncHandler";
import { BadRequestError } from "../utils/errors";
import { sendPaginated, sendSuccess } from "../utils/response";

const getRouteParamId = (req: Request, key: string): string => {
  const value = req.params[key];
  return Array.isArray(value) ? value[0] : value;
};

const listDueItemsQuerySchema = z
  .object({
    companyId: z.string().optional(),
    clientId: z.string().optional(),
    status: z.string().optional(),
    type: z.enum(["declaration", "balance"]).optional(),
    year: z.string().regex(/^\d{4}$/).optional(),
    month: z.string().regex(/^([1-9]|1[0-2])$/).optional(),
    dateFrom: z.string().optional(),
    dateTo: z.string().optional(),
    search: z.string().optional(),
    sortBy: z.enum(["dueDate", "amount", "status"]).optional(),
    sortOrder: z.enum(["asc", "desc"]).optional(),
    page: z.string().regex(/^\d+$/).optional().default("1"),
    limit: z.string().regex(/^\d+$/).optional().default("20")
  })
  .refine(
    (data) => {
      const lim = parseInt(data.limit, 10);
      return lim >= 1 && lim <= 500;
    },
    { message: "limit must be between 1 and 500" }
  );

const dueItemSummaryQuerySchema = z.object({
  clientId: z.string().optional(),
  companyId: z.string().optional()
});

const bulkReadyBodySchema = z.object({
  ids: z.array(z.string()).min(1).max(100)
});

export const dueItemsRouter = Router();

dueItemsRouter.get(
  "/summary",
  requireAuth,
  validateQuery(dueItemSummaryQuerySchema),
  asyncHandler(async (req, res) => {
    const q = req.query as z.infer<typeof dueItemSummaryQuerySchema>;
    const summary = await dueItemService.getDueItemSummary(req.user!, q.clientId, q.companyId);
    sendSuccess(res, summary);
  })
);

dueItemsRouter.get(
  "/",
  requireAuth,
  validateQuery(listDueItemsQuerySchema),
  asyncHandler(async (req, res) => {
    const q = req.query as z.infer<typeof listDueItemsQuerySchema>;
    const page = Math.max(1, parseInt(q.page, 10));
    const limit = Math.min(500, Math.max(1, parseInt(q.limit, 10)));

    let statusFilter: DueItemStatus | DueItemStatus[] | undefined;
    if (q.status !== undefined) {
      const parts = q.status.split(",").map((s) => s.trim());
      const valid: DueItemStatus[] = [];
      for (const p of parts) {
        if (["pending", "ready", "invoiced", "paid", "overdue"].includes(p)) {
          valid.push(p as DueItemStatus);
        }
      }
      if (valid.length === 1) {
        statusFilter = valid[0];
      } else if (valid.length > 1) {
        statusFilter = valid;
      }
    }

    let dateFrom: Date | undefined;
    let dateTo: Date | undefined;
    if (q.dateFrom !== undefined) {
      const d = new Date(q.dateFrom);
      if (Number.isNaN(d.getTime())) {
        throw new BadRequestError("Invalid dateFrom");
      }
      dateFrom = d;
    }
    if (q.dateTo !== undefined) {
      const d = new Date(q.dateTo);
      if (Number.isNaN(d.getTime())) {
        throw new BadRequestError("Invalid dateTo");
      }
      dateTo = d;
    }

    const { items, total } = await dueItemService.listDueItems(
      req.user!,
      {
        companyId: q.companyId,
        clientId: q.clientId,
        status: statusFilter,
        type: q.type,
        year: q.year !== undefined ? parseInt(q.year, 10) : undefined,
        month: q.month !== undefined ? parseInt(q.month, 10) : undefined,
        dateFrom,
        dateTo,
        search: q.search,
        sortBy: q.sortBy,
        sortOrder: q.sortOrder
      },
      page,
      limit
    );

    sendPaginated(res, items, page, limit, total);
  })
);

dueItemsRouter.post(
  "/bulk-ready",
  requireAuth,
  requireRole("admin", "manager", "employee"),
  validate(bulkReadyBodySchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof bulkReadyBodySchema>;
    const result = await dueItemService.bulkMarkReady(body.ids, req.user!);
    sendSuccess(res, result);
  })
);

dueItemsRouter.get(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const item = await dueItemService.getDueItemById(id, req.user!);
    sendSuccess(res, item);
  })
);

dueItemsRouter.patch(
  "/:id/ready",
  requireAuth,
  requireRole("admin", "manager", "employee"),
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const updated = await dueItemService.markReady(id, req.user!);
    sendSuccess(res, updated);
  })
);
