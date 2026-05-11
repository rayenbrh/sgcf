import { Router } from "express";
import type { Request } from "express";
import mongoose from "mongoose";
import { z } from "zod";

import { auditLog } from "../middleware/audit.middleware";
import { requireAuth } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/rbac.middleware";
import { validate, validateQuery } from "../middleware/validate.middleware";
import * as aiStudioService from "../services/aiStudio.service";
import * as invoiceService from "../services/invoice.service";
import { InvoiceStatus } from "../types";
import { buildInvoiceLatexPrompt } from "../utils/latex";
import { asyncHandler } from "../utils/asyncHandler";
import { BadRequestError } from "../utils/errors";
import { sendCreated, sendPaginated, sendSuccess } from "../utils/response";

const getRouteParamId = (req: Request, key: string): string => {
  const value = req.params[key];
  return Array.isArray(value) ? value[0] : value;
};

const isValidObjectId = (v: string): boolean => mongoose.isValidObjectId(v);

type PopulatedClient = {
  firstName: string;
  lastName: string;
  email: string;
};

type PopulatedCompany = {
  name: string;
};

const listInvoicesQuerySchema = z
  .object({
    clientId: z.string().optional(),
    companyId: z.string().optional(),
    status: z.enum(["draft", "sent", "paid", "cancelled"]).optional(),
    year: z.string().regex(/^\d{4}$/).optional(),
    dateFrom: z.string().optional(),
    dateTo: z.string().optional(),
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

const invoiceSummaryQuerySchema = z.object({
  clientId: z.string().optional()
});

const createInvoiceBodySchema = z.object({
  dueItemIds: z.array(z.string().refine(isValidObjectId, { message: "Invalid due item id" })).min(1).max(50),
  taxRate: z.number().min(0).max(100).optional(),
  notes: z.string().max(1000).optional(),
  dueAt: z.string().optional()
});

const recordPaymentBodySchema = z.object({
  amount: z.number().positive(),
  method: z.enum(["cash", "bank_transfer", "check", "other"]),
  reference: z.string().max(100).optional(),
  paidAt: z.string().optional(),
  notes: z.string().max(500).optional()
});

export const invoicesRouter = Router();

invoicesRouter.get(
  "/summary",
  requireAuth,
  validateQuery(invoiceSummaryQuerySchema),
  asyncHandler(async (req, res) => {
    const q = req.query as z.infer<typeof invoiceSummaryQuerySchema>;
    const summary = await invoiceService.getInvoiceSummary(req.user!, q.clientId);
    sendSuccess(res, summary);
  })
);

invoicesRouter.get(
  "/",
  requireAuth,
  validateQuery(listInvoicesQuerySchema),
  asyncHandler(async (req, res) => {
    const q = req.query as z.infer<typeof listInvoicesQuerySchema>;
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

    const { invoices, total } = await invoiceService.listInvoices(
      req.user!,
      {
        clientId: q.clientId,
        companyId: q.companyId,
        status: q.status as InvoiceStatus | undefined,
        year: q.year !== undefined ? parseInt(q.year, 10) : undefined,
        dateFrom,
        dateTo,
        search: q.search
      },
      page,
      limit
    );

    sendPaginated(res, invoices, page, limit, total);
  })
);

invoicesRouter.post(
  "/",
  requireAuth,
  requireRole("admin", "manager", "employee"),
  validate(createInvoiceBodySchema),
  auditLog("invoice.create", "invoice"),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof createInvoiceBodySchema>;
    let dueAt: Date | undefined;
    if (body.dueAt !== undefined) {
      dueAt = new Date(body.dueAt);
      if (Number.isNaN(dueAt.getTime())) {
        throw new BadRequestError("Invalid dueAt");
      }
    }
    const invoice = await invoiceService.createInvoice(
      {
        dueItemIds: body.dueItemIds,
        taxRate: body.taxRate,
        notes: body.notes,
        dueAt
      },
      req.user!.userId,
      req.user!
    );
    sendCreated(res, invoice);
  })
);

invoicesRouter.get(
  "/:id/pdf",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const invoice = await invoiceService.getInvoiceById(id, req.user!);
    const client = invoice.clientId as unknown as PopulatedClient;
    const company = invoice.companyId as unknown as PopulatedCompany;
    const prompt = buildInvoiceLatexPrompt({
      invoiceNumber: invoice.invoiceNumber,
      issuedAt: invoice.issuedAt,
      dueAt: invoice.dueAt,
      client,
      company,
      items: invoice.items.map((it) => ({ label: it.label, amount: it.amount })),
      subtotal: invoice.subtotal,
      taxRate: invoice.taxRate,
      taxAmount: invoice.taxAmount,
      total: invoice.total,
      notes: invoice.notes
    });
    const companyRef = invoice.companyId as
      | mongoose.Types.ObjectId
      | (PopulatedCompany & { _id: mongoose.Types.ObjectId });
    const companyIdStr =
      companyRef instanceof mongoose.Types.ObjectId
        ? companyRef.toString()
        : companyRef._id.toString();

    const { aiRequest, pdfBuffer } = await aiStudioService.generateDocument(
      {
        prompt,
        documentType: "invoice",
        companyId: companyIdStr,
        saveToFolder: false
      },
      req.user!
    );

    if (pdfBuffer !== null) {
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="invoice-${invoice.invoiceNumber}.pdf"`
      );
      res.send(pdfBuffer);
      return;
    }
    res.setHeader("Content-Type", "text/plain");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="invoice-${invoice.invoiceNumber}.tex"`
    );
    res.send(aiRequest.latexOutput ?? "LaTeX generation failed");
  })
);

invoicesRouter.get(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const invoice = await invoiceService.getInvoiceById(id, req.user!);
    sendSuccess(res, invoice);
  })
);

invoicesRouter.post(
  "/:id/send",
  requireAuth,
  requireRole("admin", "manager", "employee"),
  auditLog("invoice.send", "invoice"),
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const invoice = await invoiceService.sendInvoice(id, req.user!.userId);
    sendSuccess(res, invoice);
  })
);

invoicesRouter.post(
  "/:id/cancel",
  requireAuth,
  requireRole("admin", "manager"),
  auditLog("invoice.cancel", "invoice"),
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const invoice = await invoiceService.cancelInvoice(id, req.user!.userId);
    sendSuccess(res, invoice);
  })
);

invoicesRouter.post(
  "/:id/pay",
  requireAuth,
  requireRole("admin", "manager", "employee"),
  validate(recordPaymentBodySchema),
  auditLog("payment.record", "invoice"),
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const body = req.body as z.infer<typeof recordPaymentBodySchema>;
    let paidAt: Date | undefined;
    if (body.paidAt !== undefined) {
      paidAt = new Date(body.paidAt);
      if (Number.isNaN(paidAt.getTime())) {
        throw new BadRequestError("Invalid paidAt");
      }
    }
    const result = await invoiceService.recordPayment(
      id,
      {
        amount: body.amount,
        method: body.method,
        reference: body.reference,
        paidAt,
        notes: body.notes
      },
      req.user!.userId,
      req.user!
    );
    sendCreated(res, result);
  })
);
