import { Router } from "express";
import { z } from "zod";

import { requireAuth } from "../middleware/auth.middleware";
import { validateQuery } from "../middleware/validate.middleware";
import * as calendarService from "../services/calendar.service";
import { asyncHandler } from "../utils/asyncHandler";
import { BadRequestError } from "../utils/errors";
import { sendSuccess } from "../utils/response";

const calendarQuerySchema = z.object({
  dateFrom: z.string().min(1),
  dateTo: z.string().min(1),
  companyId: z.string().optional(),
  clientId: z.string().optional(),
  types: z.string().optional(),
  statuses: z.string().optional(),
  assignedToMe: z.enum(["true", "false"]).optional()
});

const calendarStatsQuerySchema = z.object({
  year: z.string().regex(/^\d{4}$/),
  month: z.string().regex(/^([1-9]|1[0-2])$/),
  companyId: z.string().optional(),
  clientId: z.string().optional()
});

export const calendarRouter = Router();

calendarRouter.get(
  "/stats",
  requireAuth,
  validateQuery(calendarStatsQuerySchema),
  asyncHandler(async (req, res) => {
    const q = req.query as z.infer<typeof calendarStatsQuerySchema>;
    const year = parseInt(q.year, 10);
    const month = parseInt(q.month, 10);
    const stats = await calendarService.getCalendarStats(req.user!, year, month, q.companyId, q.clientId);
    sendSuccess(res, stats);
  })
);

calendarRouter.get(
  "/",
  requireAuth,
  validateQuery(calendarQuerySchema),
  asyncHandler(async (req, res) => {
    const q = req.query as z.infer<typeof calendarQuerySchema>;
    const dateFrom = new Date(q.dateFrom);
    const dateTo = new Date(q.dateTo);
    if (Number.isNaN(dateFrom.getTime()) || Number.isNaN(dateTo.getTime())) {
      throw new BadRequestError("Invalid dateFrom or dateTo");
    }

    let types: ("due_item" | "task")[] | undefined;
    if (q.types !== undefined && q.types.trim().length > 0) {
      const parts = q.types.split(",").map((s) => s.trim());
      types = [];
      for (const p of parts) {
        if (p === "due_item" || p === "task") {
          types.push(p);
        }
      }
    }

    let statuses: string[] | undefined;
    if (q.statuses !== undefined && q.statuses.trim().length > 0) {
      statuses = q.statuses.split(",").map((s) => s.trim()).filter((s) => s.length > 0);
    }

    const events = await calendarService.getCalendarEvents(req.user!, {
      dateFrom,
      dateTo,
      companyId: q.companyId,
      clientId: q.clientId,
      types,
      statuses,
      assignedToMe: q.assignedToMe === "true"
    });
    sendSuccess(res, events);
  })
);
