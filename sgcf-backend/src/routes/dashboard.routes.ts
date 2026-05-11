import { Router } from "express";

import { requireAuth } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/rbac.middleware";
import * as dashboardService from "../services/dashboard.service";
import { asyncHandler } from "../utils/asyncHandler";
import { sendSuccess } from "../utils/response";

export const dashboardRouter = Router();

dashboardRouter.get(
  "/",
  requireAuth,
  requireRole("admin", "manager"),
  asyncHandler(async (_req, res) => {
    const data = await dashboardService.getDashboardData();
    res.set("Cache-Control", "max-age=60");
    sendSuccess(res, data);
  })
);
