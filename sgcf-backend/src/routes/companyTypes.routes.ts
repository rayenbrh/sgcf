import { Router } from "express";
import type { Request } from "express";
import mongoose from "mongoose";
import { z } from "zod";

import { requireAuth } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/rbac.middleware";
import { validate, validateQuery } from "../middleware/validate.middleware";
import * as companyTypeService from "../services/companyType.service";
import { asyncHandler } from "../utils/asyncHandler";
import { BadRequestError } from "../utils/errors";
import { logger } from "../utils/logger";
import { sendCreated, sendNoContent, sendPaginated, sendSuccess } from "../utils/response";

const getRouteParamId = (req: Request, key: string): string => {
  const value = req.params[key];
  return Array.isArray(value) ? value[0] : value;
};

const listCompanyTypesQuerySchema = z
  .object({
    isActive: z.enum(["true", "false"]).optional(),
    search: z.string().max(100).optional(),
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

const createCompanyTypeBodySchema = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().max(500).optional(),
  declarationAmount: z.number().positive().max(999999.99),
  balanceAmount: z.number().positive().max(999999.99)
});

const patchCompanyTypeBodySchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    description: z.string().max(500).optional(),
    declarationAmount: z.number().positive().max(999999.99).optional(),
    balanceAmount: z.number().positive().max(999999.99).optional(),
    isActive: z.boolean().optional()
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided"
  });

const companyTypesRouter = Router();

companyTypesRouter.get(
  "/",
  requireAuth,
  validateQuery(listCompanyTypesQuerySchema),
  asyncHandler(async (req, res) => {
    const query = req.query as z.infer<typeof listCompanyTypesQuerySchema>;
    const page = Math.max(1, parseInt(query.page, 10));
    const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10)));

    const filters: { isActive?: boolean; search?: string } = {};

    if (query.isActive !== undefined) {
      filters.isActive = query.isActive === "true";
    }

    if (query.search !== undefined) {
      filters.search = query.search;
    }

    const { types, total } = await companyTypeService.listCompanyTypes(filters, page, limit);
    sendPaginated(res, types, page, limit, total);
  })
);

companyTypesRouter.get(
  "/stats",
  requireAuth,
  requireRole("admin"),
  asyncHandler(async (_req, res) => {
    const stats = await companyTypeService.getCompanyTypeStats();
    sendSuccess(res, stats);
  })
);

companyTypesRouter.post(
  "/",
  requireAuth,
  requireRole("admin"),
  validate(createCompanyTypeBodySchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof createCompanyTypeBodySchema>;
    const created = await companyTypeService.createCompanyType(body, req.user!.userId);

    logger.info("Audit event", {
      action: "type.create",
      userId: req.user!.userId,
      resourceType: "company-type",
      resourceId: created.id,
      ip: req.ip,
      userAgent: req.get("user-agent") ?? ""
    });

    sendCreated(res, created);
  })
);

companyTypesRouter.get(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const type = await companyTypeService.getCompanyTypeById(id);
    sendSuccess(res, type);
  })
);

companyTypesRouter.patch(
  "/:id",
  requireAuth,
  requireRole("admin"),
  validate(patchCompanyTypeBodySchema),
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const body = req.body as z.infer<typeof patchCompanyTypeBodySchema>;
    const updated = await companyTypeService.updateCompanyType(id, body, req.user!.userId);

    logger.info("Audit event", {
      action: "type.update",
      userId: req.user!.userId,
      resourceType: "company-type",
      resourceId: id,
      ip: req.ip,
      userAgent: req.get("user-agent") ?? ""
    });

    sendSuccess(res, updated);
  })
);

companyTypesRouter.delete(
  "/:id",
  requireAuth,
  requireRole("admin"),
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    await companyTypeService.deleteCompanyType(id);

    logger.info("Audit event", {
      action: "type.delete",
      userId: req.user!.userId,
      resourceType: "company-type",
      resourceId: id,
      ip: req.ip,
      userAgent: req.get("user-agent") ?? ""
    });

    sendNoContent(res);
  })
);

companyTypesRouter.post(
  "/:id/deactivate",
  requireAuth,
  requireRole("admin"),
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const updated = await companyTypeService.updateCompanyType(
      id,
      { isActive: false },
      req.user!.userId
    );

    logger.info("Audit event", {
      action: "type.update",
      userId: req.user!.userId,
      resourceType: "company-type",
      resourceId: id,
      ip: req.ip,
      userAgent: req.get("user-agent") ?? ""
    });

    sendSuccess(res, updated);
  })
);

companyTypesRouter.post(
  "/:id/activate",
  requireAuth,
  requireRole("admin"),
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const updated = await companyTypeService.updateCompanyType(
      id,
      { isActive: true },
      req.user!.userId
    );

    logger.info("Audit event", {
      action: "type.update",
      userId: req.user!.userId,
      resourceType: "company-type",
      resourceId: id,
      ip: req.ip,
      userAgent: req.get("user-agent") ?? ""
    });

    sendSuccess(res, updated);
  })
);

export default companyTypesRouter;
