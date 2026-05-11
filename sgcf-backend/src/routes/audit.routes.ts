import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";

import { AuditLog } from "../models/AuditLog";
import { requireAuth } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/rbac.middleware";
import { validateQuery } from "../middleware/validate.middleware";
import type { AuditAction } from "../types";
import { asyncHandler } from "../utils/asyncHandler";
import { BadRequestError } from "../utils/errors";
import { sendPaginated, sendSuccess } from "../utils/response";

const AUDIT_ACTIONS: AuditAction[] = [
  "user.create",
  "user.update",
  "user.delete",
  "user.login",
  "user.logout",
  "client.create",
  "client.update",
  "client.delete",
  "company.create",
  "company.update",
  "company.delete",
  "type.create",
  "type.update",
  "type.delete",
  "invoice.create",
  "invoice.send",
  "invoice.cancel",
  "payment.record",
  "document.upload",
  "document.download",
  "document.delete",
  "ai.generate",
  "ai.compile",
  "pricing.override"
];

const listQuerySchema = z
  .object({
    userId: z.string().optional(),
    action: z.string().optional(),
    resourceType: z.string().optional(),
    resourceId: z.string().optional(),
    dateFrom: z.string().optional(),
    dateTo: z.string().optional(),
    search: z.string().optional(),
    page: z.string().regex(/^\d+$/).optional().default("1"),
    limit: z.string().regex(/^\d+$/).optional().default("50")
  })
  .refine(
    (data) => {
      const lim = parseInt(data.limit, 10);
      return lim >= 1 && lim <= 200;
    },
    { message: "limit must be between 1 and 200" }
  );

export const auditRouter = Router();

auditRouter.get(
  "/actions",
  requireAuth,
  requireRole("admin"),
  asyncHandler(async (_req, res) => {
    sendSuccess(res, { actions: AUDIT_ACTIONS });
  })
);

auditRouter.get(
  "/stats",
  requireAuth,
  requireRole("admin"),
  asyncHandler(async (_req, res) => {
    const [
      totalActions,
      actionAgg,
      topUsersAgg,
      actionsLast24h,
      actionsLast7d,
      actionsLast30d
    ] = await Promise.all([
      AuditLog.countDocuments(),
      AuditLog.aggregate<{ _id: string; count: number }>([
        { $group: { _id: "$action", count: { $sum: 1 } } }
      ]),
      AuditLog.aggregate<{ userId: string; userEmail: string; count: number }>([
        { $match: { userId: { $exists: true, $ne: null } } },
        {
          $group: {
            _id: "$userId",
            count: { $sum: 1 },
            userEmail: { $first: "$userEmail" }
          }
        },
        { $sort: { count: -1 } },
        { $limit: 10 },
        {
          $project: {
            userId: { $toString: "$_id" },
            userEmail: 1,
            count: 1,
            _id: 0
          }
        }
      ]),
      AuditLog.countDocuments({
        createdAt: { $gte: new Date(Date.now() - 86400000) }
      }),
      AuditLog.countDocuments({
        createdAt: { $gte: new Date(Date.now() - 7 * 86400000) }
      }),
      AuditLog.countDocuments({
        createdAt: { $gte: new Date(Date.now() - 30 * 86400000) }
      })
    ]);

    const actionBreakdown: Record<string, number> = {};
    for (const row of actionAgg) {
      actionBreakdown[row._id] = row.count;
    }

    sendSuccess(res, {
      totalActions,
      actionBreakdown,
      topUsers: topUsersAgg,
      actionsLast24h,
      actionsLast7d,
      actionsLast30d
    });
  })
);

auditRouter.get(
  "/",
  requireAuth,
  requireRole("admin"),
  validateQuery(listQuerySchema),
  asyncHandler(async (req, res) => {
    const q = req.query as z.infer<typeof listQuerySchema>;
    const page = Math.max(1, parseInt(q.page, 10));
    const limit = Math.min(200, Math.max(1, parseInt(q.limit, 10)));

    const filter: Record<string, unknown> = {};

    if (q.userId !== undefined && q.userId !== "") {
      if (!mongoose.isValidObjectId(q.userId)) {
        throw new BadRequestError("Invalid userId");
      }
      filter.userId = new mongoose.Types.ObjectId(q.userId);
    }
    if (q.action !== undefined && q.action !== "") {
      filter.action = q.action;
    }
    if (q.resourceType !== undefined && q.resourceType !== "") {
      filter.resourceType = q.resourceType;
    }
    if (q.resourceId !== undefined && q.resourceId !== "") {
      filter.resourceId = q.resourceId;
    }

    const createdAtRange: Record<string, Date> = {};
    if (q.dateFrom !== undefined && q.dateFrom !== "") {
      const d = new Date(q.dateFrom);
      if (Number.isNaN(d.getTime())) {
        throw new BadRequestError("Invalid dateFrom");
      }
      createdAtRange.$gte = d;
    }
    if (q.dateTo !== undefined && q.dateTo !== "") {
      const d = new Date(q.dateTo);
      if (Number.isNaN(d.getTime())) {
        throw new BadRequestError("Invalid dateTo");
      }
      createdAtRange.$lte = d;
    }
    if (Object.keys(createdAtRange).length > 0) {
      filter.createdAt = createdAtRange;
    }

    if (q.search !== undefined && q.search !== "") {
      const rx = new RegExp(q.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [{ action: rx }, { userEmail: rx }];
    }

    const skip = (page - 1) * limit;

    const [rows, total] = await Promise.all([
      AuditLog.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      AuditLog.countDocuments(filter)
    ]);

    sendPaginated(res, rows, page, limit, total);
  })
);
