import { Router } from "express";
import type { Request } from "express";
import mongoose from "mongoose";
import { z } from "zod";

import { auditLog } from "../middleware/audit.middleware";
import { requireAuth } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/rbac.middleware";
import { validate, validateQuery } from "../middleware/validate.middleware";
import * as companyService from "../services/company.service";
import type { IPricingOverride } from "../types";
import { asyncHandler } from "../utils/asyncHandler";
import { BadRequestError } from "../utils/errors";
import { sendCreated, sendPaginated, sendSuccess } from "../utils/response";

const getRouteParamId = (req: Request, key: string): string => {
  const value = req.params[key];
  return Array.isArray(value) ? value[0] : value;
};

const isValidObjectId = (v: string): boolean => mongoose.isValidObjectId(v);

const listCompaniesQuerySchema = z
  .object({
    clientId: z.string().optional(),
    typeId: z.string().optional(),
    isActive: z.enum(["true", "false"]).optional(),
    includeInactive: z.enum(["true", "false"]).optional(),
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

const monthlyAmountSchema = z.object({
  month: z.number().int().min(1).max(12),
  amount: z.number().positive()
});

const pricingOverrideSchema = z.object({
  mode: z.enum(["default", "fixed", "custom"]),
  fixedMonthlyAmount: z.number().positive().optional(),
  fixedAnnualAmount: z.number().positive().optional(),
  customMonthlyAmounts: z.array(monthlyAmountSchema).optional()
});

const createCompanyBodySchema = z.object({
  name: z.string().trim().min(1).max(200),
  taxId: z.string().max(50).optional(),
  address: z.string().max(255).optional(),
  phone: z.string().max(30).optional(),
  email: z.string().email().optional(),
  clientId: z.string().refine(isValidObjectId, { message: "Invalid client id" }),
  typeId: z.string().refine(isValidObjectId, { message: "Invalid type id" }),
  fiscalYearStart: z.number().int().min(1).max(12).optional(),
  pricingOverride: pricingOverrideSchema.optional()
});

const patchCompanyBodySchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  taxId: z.string().max(50).optional(),
  address: z.string().max(255).optional(),
  phone: z.string().max(30).optional(),
  email: z.string().email().optional(),
  fiscalYearStart: z.number().int().min(1).max(12).optional(),
  isActive: z.boolean().optional()
});

const patchPricingBodySchema = pricingOverrideSchema;

const listDueItemsQuerySchema = z
  .object({
    status: z.enum(["pending", "ready", "invoiced", "paid", "overdue"]).optional(),
    type: z.enum(["declaration", "balance"]).optional(),
    year: z.string().regex(/^\d+$/).optional(),
    page: z.string().regex(/^\d+$/).optional().default("1"),
    limit: z.string().regex(/^\d+$/).optional().default("50")
  })
  .refine(
    (data) => {
      const lim = parseInt(data.limit, 10);
      return lim >= 1 && lim <= 100;
    },
    { message: "limit must be between 1 and 100" }
  );

export const companiesRouter = Router();

companiesRouter.get(
  "/",
  requireAuth,
  validateQuery(listCompaniesQuerySchema),
  asyncHandler(async (req, res) => {
    const query = req.query as z.infer<typeof listCompaniesQuerySchema>;
    const page = Math.max(1, parseInt(query.page, 10));
    const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10)));

    const filters: {
      clientId?: string;
      typeId?: string;
      isActive?: boolean;
      includeInactive?: boolean;
      search?: string;
    } = {};

    if (query.clientId !== undefined) {
      filters.clientId = query.clientId;
    }
    if (query.typeId !== undefined) {
      filters.typeId = query.typeId;
    }
    if (query.isActive !== undefined) {
      filters.isActive = query.isActive === "true";
    }
    if (query.includeInactive !== undefined) {
      filters.includeInactive = query.includeInactive === "true";
    }
    if (query.search !== undefined) {
      filters.search = query.search;
    }

    const { companies, total } = await companyService.listCompanies(req.user!, filters, page, limit);
    sendPaginated(res, companies, page, limit, total);
  })
);

companiesRouter.post(
  "/",
  requireAuth,
  requireRole("admin", "manager"),
  validate(createCompanyBodySchema),
  auditLog("company.create", "company"),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof createCompanyBodySchema>;
    const result = await companyService.createCompany(
      {
        ...body,
        pricingOverride: body.pricingOverride as IPricingOverride | undefined
      },
      req.user!.userId
    );
    sendCreated(res, result);
  })
);

companiesRouter.get(
  "/:id/due-items",
  requireAuth,
  validateQuery(listDueItemsQuerySchema),
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const query = req.query as z.infer<typeof listDueItemsQuerySchema>;
    const page = Math.max(1, parseInt(query.page, 10));
    const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10)));

    const filters: { status?: string; type?: string; year?: number } = {};
    if (query.status !== undefined) {
      filters.status = query.status;
    }
    if (query.type !== undefined) {
      filters.type = query.type;
    }
    if (query.year !== undefined) {
      filters.year = parseInt(query.year, 10);
    }

    const { dueItems, total } = await companyService.listDueItemsForCompany(
      id,
      req.user!,
      filters,
      page,
      limit
    );
    sendPaginated(res, dueItems, page, limit, total);
  })
);

companiesRouter.get(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const company = await companyService.getCompanyById(id, req.user!);
    sendSuccess(res, company);
  })
);

companiesRouter.patch(
  "/:id",
  requireAuth,
  requireRole("admin", "manager"),
  validate(patchCompanyBodySchema),
  auditLog("company.update", "company"),
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const body = req.body as z.infer<typeof patchCompanyBodySchema>;
    const updated = await companyService.updateCompany(id, body, req.user!.userId);
    sendSuccess(res, updated);
  })
);

companiesRouter.patch(
  "/:id/pricing",
  requireAuth,
  requireRole("admin", "manager"),
  validate(patchPricingBodySchema),
  auditLog("pricing.override", "company"),
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const body = req.body as z.infer<typeof patchPricingBodySchema>;
    const updated = await companyService.updatePricingOverride(id, body as IPricingOverride, req.user!.userId);
    sendSuccess(res, updated);
  })
);

companiesRouter.post(
  "/:id/regenerate-due-items",
  requireAuth,
  requireRole("admin", "manager"),
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const result = await companyService.regenerateDueItems(id, req.user!.userId);
    sendSuccess(res, result);
  })
);

companiesRouter.post(
  "/:id/deactivate",
  requireAuth,
  requireRole("admin", "manager"),
  auditLog("company.update", "company"),
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const company = await companyService.deactivateCompany(id, req.user!.userId);
    sendSuccess(res, company);
  })
);

companiesRouter.post(
  "/:id/activate",
  requireAuth,
  requireRole("admin", "manager"),
  auditLog("company.update", "company"),
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const company = await companyService.reactivateCompany(id, req.user!.userId);
    sendSuccess(res, company);
  })
);
