import path from "node:path";

import { Router } from "express";
import type { Request } from "express";
import mongoose from "mongoose";
import { z } from "zod";

import { Company } from "../models/Company";
import { auditLog } from "../middleware/audit.middleware";
import { requireAuth } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/rbac.middleware";
import { handleMulterError, uploadSingle } from "../middleware/upload.middleware";
import { validate, validateQuery } from "../middleware/validate.middleware";
import * as documentService from "../services/document.service";
import { asyncHandler } from "../utils/asyncHandler";
import { BadRequestError, NotFoundError } from "../utils/errors";
import { sendCreated, sendSuccess } from "../utils/response";

const getRouteParamId = (req: Request, key: string): string => {
  const value = req.params[key];
  return Array.isArray(value) ? value[0] : value;
};

const isValidObjectId = (v: string): boolean => mongoose.isValidObjectId(v);

const listNodesQuerySchema = z.object({
  companyId: z.string().refine(isValidObjectId, { message: "Invalid company id" }),
  parentId: z.string().refine(isValidObjectId, { message: "Invalid parent id" }).optional()
});

const createFolderBodySchema = z.object({
  name: z.string().min(1).max(255).trim(),
  companyId: z.string().refine(isValidObjectId, { message: "Invalid company id" }),
  parentId: z.string().refine(isValidObjectId, { message: "Invalid parent id" }).optional()
});

const uploadFieldsSchema = z.object({
  companyId: z.string().refine(isValidObjectId, { message: "Invalid company id" }),
  parentId: z.string().refine(isValidObjectId, { message: "Invalid parent id" }).optional()
});

const renameBodySchema = z.object({
  name: z.string().min(1).max(255).trim()
});

const moveBodySchema = z.object({
  parentId: z.union([
    z.string().refine(isValidObjectId, { message: "Invalid parent id" }),
    z.null()
  ])
});

export const documentsRouter = Router();

documentsRouter.get(
  "/nodes",
  requireAuth,
  validateQuery(listNodesQuerySchema),
  asyncHandler(async (req, res) => {
    const q = req.query as z.infer<typeof listNodesQuerySchema>;
    const parentId = q.parentId !== undefined ? q.parentId : null;
    const nodes = await documentService.listNodes(req.user!, q.companyId, parentId);
    sendSuccess(res, nodes);
  })
);

documentsRouter.get(
  "/nodes/:id/path",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const trail = await documentService.getNodePath(id, req.user!);
    sendSuccess(res, trail);
  })
);

documentsRouter.get(
  "/nodes/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const node = await documentService.getNodeById(id, req.user!);
    sendSuccess(res, node);
  })
);

documentsRouter.post(
  "/folders",
  requireAuth,
  validate(createFolderBodySchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof createFolderBodySchema>;
    const folder = await documentService.createFolder(
      {
        name: body.name,
        companyId: body.companyId,
        parentId: body.parentId !== undefined ? body.parentId : null
      },
      req.user!
    );
    sendCreated(res, folder);
  })
);

documentsRouter.post(
  "/upload",
  requireAuth,
  uploadSingle,
  handleMulterError,
  validate(uploadFieldsSchema),
  auditLog("document.upload", "document"),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      throw new BadRequestError("No file provided");
    }
    const body = req.body as z.infer<typeof uploadFieldsSchema>;
    const company = await Company.findById(body.companyId).select("clientId").lean();
    if (!company) {
      throw new NotFoundError("Company not found");
    }
    const doc = await documentService.uploadFile(
      {
        companyId: body.companyId,
        clientId: company.clientId.toString(),
        parentId: body.parentId !== undefined ? body.parentId : null,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        buffer: req.file.buffer,
        fileSize: req.file.size
      },
      req.user!
    );
    sendCreated(res, doc);
  })
);

documentsRouter.get(
  "/download/:id",
  requireAuth,
  auditLog("document.download", "document"),
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const { filePath, document } = await documentService.downloadFile(id, req.user!);
    const absolute = path.resolve(filePath);
    res.setHeader(
      "Content-Disposition",
      `attachment; filename*=UTF-8''${encodeURIComponent(document.name)}`
    );
    res.setHeader("Content-Type", document.mimeType ?? "application/octet-stream");
    res.sendFile(absolute);
  })
);

documentsRouter.patch(
  "/nodes/:id/rename",
  requireAuth,
  requireRole("admin", "manager", "employee"),
  validate(renameBodySchema),
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const body = req.body as z.infer<typeof renameBodySchema>;
    const node = await documentService.renameNode(id, body.name, req.user!);
    sendSuccess(res, node);
  })
);

documentsRouter.patch(
  "/nodes/:id/move",
  requireAuth,
  requireRole("admin", "manager"),
  validate(moveBodySchema),
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const body = req.body as z.infer<typeof moveBodySchema>;
    const node = await documentService.moveNode(id, body.parentId, req.user!);
    sendSuccess(res, node);
  })
);

documentsRouter.delete(
  "/nodes/:id",
  requireAuth,
  requireRole("admin", "manager", "employee"),
  auditLog("document.delete", "document"),
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const result = await documentService.deleteNode(id, req.user!);
    sendSuccess(res, result);
  })
);

documentsRouter.get(
  "/stats/:companyId",
  requireAuth,
  requireRole("admin", "manager", "employee"),
  asyncHandler(async (req, res) => {
    const companyId = getRouteParamId(req, "companyId");
    if (!mongoose.isValidObjectId(companyId)) {
      throw new BadRequestError("Invalid ID format");
    }
    const stats = await documentService.getCompanyStorageStats(companyId);
    sendSuccess(res, stats);
  })
);
