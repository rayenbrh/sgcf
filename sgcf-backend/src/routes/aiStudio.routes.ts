import path from "node:path";

import { Router } from "express";
import type { Request } from "express";
import mongoose from "mongoose";
import { z } from "zod";

import { auditLog } from "../middleware/audit.middleware";
import { requireAuth } from "../middleware/auth.middleware";
import { validate, validateQuery } from "../middleware/validate.middleware";
import * as aiProviderService from "../services/aiProvider.service";
import * as aiStudioService from "../services/aiStudio.service";
import { AIDocumentType, AIRequestStatus } from "../types";
import { asyncHandler } from "../utils/asyncHandler";
import { BadRequestError } from "../utils/errors";
import * as documentService from "../services/document.service";
import { sendCreated, sendError, sendNoContent, sendPaginated, sendSuccess } from "../utils/response";
import { IAIRequestDocument } from "../models/AIRequest";

const getRouteParamId = (req: Request, key: string): string => {
  const value = req.params[key];
  return Array.isArray(value) ? value[0] : value;
};

const isValidObjectId = (v: string): boolean => mongoose.isValidObjectId(v);

const listQuerySchema = z
  .object({
    companyId: z.string().optional(),
    documentType: z.enum(["report", "invoice", "quote", "contract", "letter", "custom"]).optional(),
    status: z.enum(["pending", "generated", "compiled", "failed", "saved"]).optional(),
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

const generateBodySchema = z.object({
  prompt: z.string().min(10).max(5000).trim(),
  documentType: z.enum(["report", "invoice", "quote", "contract", "letter", "custom"]),
  companyId: z.string().refine(isValidObjectId, { message: "Invalid company id" }).optional(),
  saveToFolder: z.boolean().optional(),
  folderId: z.string().refine(isValidObjectId, { message: "Invalid folder id" }).optional()
});

export const aiStudioRouter = Router();

function stripLatexForJson(doc: IAIRequestDocument): Record<string, unknown> {
  const o = doc.toObject() as Record<string, unknown>;
  delete o.latexOutput;
  return o;
}

aiStudioRouter.get(
  "/providers",
  requireAuth,
  asyncHandler(async (_req, res) => {
    const { provider, model } = aiProviderService.getProviderInfo();
    sendSuccess(res, {
      current: provider,
      model,
      available: ["anthropic", "openai", "mistral"]
    });
  })
);

aiStudioRouter.get(
  "/",
  requireAuth,
  validateQuery(listQuerySchema),
  asyncHandler(async (req, res) => {
    const q = req.query as z.infer<typeof listQuerySchema>;
    const page = Math.max(1, parseInt(q.page, 10));
    const limit = Math.min(100, Math.max(1, parseInt(q.limit, 10)));
    const { requests, total } = await aiStudioService.listAIRequests(
      req.user!,
      {
        companyId: q.companyId,
        documentType: q.documentType as AIDocumentType | undefined,
        status: q.status as AIRequestStatus | undefined
      },
      page,
      limit
    );
    sendPaginated(res, requests, page, limit, total);
  })
);

aiStudioRouter.post(
  "/generate",
  requireAuth,
  validate(generateBodySchema),
  auditLog("ai.generate", "ai-request"),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof generateBodySchema>;
    const { aiRequest, pdfBuffer } = await aiStudioService.generateDocument(
      {
        prompt: body.prompt,
        documentType: body.documentType,
        companyId: body.companyId,
        saveToFolder: body.saveToFolder,
        folderId: body.folderId
      },
      req.user!
    );

    const publicDoc = stripLatexForJson(aiRequest);
    if (pdfBuffer !== null) {
      sendCreated(
        res,
        {
          aiRequest: publicDoc,
          hasLatex: true,
          hasPdf: true,
          message: "Document generated and compiled successfully"
        },
        "Generated"
      );
    } else {
      sendCreated(
        res,
        {
          aiRequest: publicDoc,
          hasLatex: true,
          hasPdf: false,
          message: "LaTeX generated. PDF compilation not available."
        },
        "Generated"
      );
    }
  })
);

aiStudioRouter.get(
  "/:id/latex",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const aiRequest = await aiStudioService.getAIRequestById(id, req.user!);
    if (aiRequest.latexOutput === undefined || aiRequest.latexOutput === "") {
      sendError(res, "No LaTeX available", 404);
      return;
    }
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${aiRequest.documentType}-${String(aiRequest._id)}.tex"`
    );
    res.send(aiRequest.latexOutput);
  })
);

aiStudioRouter.get(
  "/:id/pdf",
  requireAuth,
  auditLog("ai.compile", "ai-request"),
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const aiRequest = await aiStudioService.getAIRequestById(id, req.user!);
    if (!aiRequest.pdfDocumentId) {
      sendError(
        res,
        "No PDF available. LaTeX compilation may not be enabled or compilation failed.",
        404
      );
      return;
    }
    const pdfRef = aiRequest.pdfDocumentId;
    const pdfId =
      pdfRef instanceof mongoose.Types.ObjectId
        ? pdfRef.toString()
        : String((pdfRef as { _id: mongoose.Types.ObjectId })._id);
    const { filePath, document } = await documentService.downloadFile(pdfId, req.user!);
    const absolute = path.resolve(filePath);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${document.name}"`);
    res.sendFile(absolute);
  })
);

aiStudioRouter.get(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const doc = await aiStudioService.getAIRequestById(id, req.user!);
    sendSuccess(res, doc);
  })
);

aiStudioRouter.delete(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    await aiStudioService.deleteAIRequest(id, req.user!);
    sendNoContent(res);
  })
);
