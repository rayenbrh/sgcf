import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";

import { Notification, NOTIFICATION_TYPES } from "../models/Notification";
import { requireAuth } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/rbac.middleware";
import { validateQuery } from "../middleware/validate.middleware";
import { asyncHandler } from "../utils/asyncHandler";
import { ForbiddenError, NotFoundError } from "../utils/errors";
import { sendNoContent, sendPaginated, sendSuccess } from "../utils/response";

const listQuerySchema = z
  .object({
    unreadOnly: z.enum(["true", "false"]).optional(),
    type: z
      .string()
      .optional()
      .refine(
        (v) => v === undefined || (NOTIFICATION_TYPES as readonly string[]).includes(v),
        "Invalid notification type"
      ),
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

export const notificationsRouter = Router();

notificationsRouter.get(
  "/unread-count",
  requireAuth,
  asyncHandler(async (req, res) => {
    const count = await Notification.countDocuments({
      userId: new mongoose.Types.ObjectId(req.user!.userId),
      isRead: false
    });
    sendSuccess(res, { count });
  })
);

notificationsRouter.patch(
  "/read-all",
  requireAuth,
  asyncHandler(async (req, res) => {
    await Notification.updateMany(
      { userId: new mongoose.Types.ObjectId(req.user!.userId), isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );
    sendSuccess(res, { message: "All notifications marked as read" });
  })
);

notificationsRouter.delete(
  "/admin/cleanup",
  requireAuth,
  requireRole("admin"),
  asyncHandler(async (_req, res) => {
    const cutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
    const result = await Notification.deleteMany({
      createdAt: { $lt: cutoff }
    });
    sendSuccess(res, { deleted: result.deletedCount });
  })
);

notificationsRouter.get(
  "/",
  requireAuth,
  validateQuery(listQuerySchema),
  asyncHandler(async (req, res) => {
    const q = req.query as z.infer<typeof listQuerySchema>;
    const page = Math.max(1, parseInt(q.page, 10));
    const limit = Math.min(100, Math.max(1, parseInt(q.limit, 10)));
    const filter: Record<string, unknown> = {
      userId: new mongoose.Types.ObjectId(req.user!.userId)
    };
    if (q.unreadOnly === "true") {
      filter.isRead = false;
    }
    if (q.type !== undefined) {
      filter.type = q.type;
    }
    const skip = (page - 1) * limit;
    const [rows, total] = await Promise.all([
      Notification.find(filter)
        .sort({ isRead: 1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      Notification.countDocuments(filter)
    ]);
    sendPaginated(res, rows, page, limit, total);
  })
);

notificationsRouter.patch(
  "/:id/read",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      throw new NotFoundError("Notification not found");
    }
    const doc = await Notification.findById(id);
    if (doc === null) {
      throw new NotFoundError("Notification not found");
    }
    if (doc.userId.toString() !== req.user!.userId) {
      throw new ForbiddenError("Insufficient permissions");
    }
    doc.isRead = true;
    doc.readAt = new Date();
    await doc.save();
    sendSuccess(res, doc);
  })
);

notificationsRouter.delete(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      throw new NotFoundError("Notification not found");
    }
    const doc = await Notification.findById(id);
    if (doc === null) {
      throw new NotFoundError("Notification not found");
    }
    if (doc.userId.toString() !== req.user!.userId) {
      throw new ForbiddenError("Insufficient permissions");
    }
    await Notification.findByIdAndDelete(id);
    sendNoContent(res);
  })
);
