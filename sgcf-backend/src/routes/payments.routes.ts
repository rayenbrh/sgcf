import { Router } from "express";
import type { Request } from "express";
import mongoose from "mongoose";
import { z } from "zod";

import { auditLog } from "../middleware/audit.middleware";
import { requireAuth } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/rbac.middleware";
import { validateQuery } from "../middleware/validate.middleware";
import * as paymentService from "../services/payment.service";
import { asyncHandler } from "../utils/asyncHandler";
import { BadRequestError } from "../utils/errors";
import { sendNoContent, sendPaginated, sendSuccess } from "../utils/response";

const getRouteParamId = (req: Request, key: string): string => {
  const value = req.params[key];
  return Array.isArray(value) ? value[0] : value;
};

const listPaymentsQuerySchema = z
  .object({
    clientId: z.string().optional(),
    companyId: z.string().optional(),
    invoiceId: z.string().optional(),
    method: z.enum(["cash", "bank_transfer", "check", "other"]).optional(),
    dateFrom: z.string().optional(),
    dateTo: z.string().optional(),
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

export const paymentsRouter = Router();

paymentsRouter.get(
  "/",
  requireAuth,
  validateQuery(listPaymentsQuerySchema),
  asyncHandler(async (req, res) => {
    const q = req.query as z.infer<typeof listPaymentsQuerySchema>;
    const page = Math.max(1, parseInt(q.page, 10));
    const limit = Math.min(100, Math.max(1, parseInt(q.limit, 10)));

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

    const { payments, total } = await paymentService.listPayments(
      req.user!,
      {
        clientId: q.clientId,
        companyId: q.companyId,
        invoiceId: q.invoiceId,
        method: q.method,
        dateFrom,
        dateTo
      },
      page,
      limit
    );

    sendPaginated(res, payments, page, limit, total);
  })
);

paymentsRouter.get(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const payment = await paymentService.getPaymentById(id, req.user!);
    sendSuccess(res, payment);
  })
);

paymentsRouter.delete(
  "/:id",
  requireAuth,
  requireRole("admin"),
  auditLog("payment.record", "payment"),
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    await paymentService.deletePayment(id, req.user!);
    sendNoContent(res);
  })
);
