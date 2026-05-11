import { Router } from "express";

import { requireAuth } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/rbac.middleware";
import * as schedulerService from "../services/scheduler.service";
import * as dueItemService from "../services/dueItem.service";
import { invalidateDashboardCache } from "../services/dashboard.service";
import { schedulerInstance } from "../utils/schedulerInstance";
import { asyncHandler } from "../utils/asyncHandler";
import { sendSuccess } from "../utils/response";

export const adminRouter = Router();

adminRouter.use(requireAuth);
adminRouter.use(requireRole("admin"));

adminRouter.post(
  "/jobs/mark-overdue",
  asyncHandler(async (_req, res) => {
    const [dueItemsMarked, invoicesMarked] = await Promise.all([
      dueItemService.markOverdueDueItems(),
      schedulerService.markOverdueInvoices()
    ]);
    invalidateDashboardCache();
    sendSuccess(res, { dueItemsMarked, invoicesMarked });
  })
);

adminRouter.post(
  "/jobs/fiscal-year-rollover",
  asyncHandler(async (_req, res) => {
    const result = await schedulerService.generateNewYearDueItems();
    invalidateDashboardCache();
    sendSuccess(res, result);
  })
);

adminRouter.post(
  "/jobs/cleanup-stale-ai",
  asyncHandler(async (_req, res) => {
    const deleted = await schedulerService.cleanupStaleAIRequests();
    sendSuccess(res, { deleted });
  })
);

adminRouter.get(
  "/jobs/status",
  asyncHandler(async (_req, res) => {
    sendSuccess(res, {
      isRunning: schedulerInstance.isRunning,
      jobs: schedulerInstance.getJobKeys(),
      serverUptime: process.uptime(),
      nodeVersion: process.version,
      memoryUsage: process.memoryUsage()
    });
  })
);

adminRouter.post(
  "/cache/invalidate",
  asyncHandler(async (_req, res) => {
    invalidateDashboardCache();
    sendSuccess(res, { message: "Cache invalidated" });
  })
);
