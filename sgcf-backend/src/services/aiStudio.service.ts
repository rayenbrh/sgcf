import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

import mongoose from "mongoose";

import { config } from "../config/env";
import { AIRequest, IAIRequestDocument } from "../models/AIRequest";
import { Company } from "../models/Company";
import * as documentService from "./document.service";
import * as aiProviderService from "./aiProvider.service";
import { AIDocumentType, JwtPayload } from "../types";
import { AppError, ForbiddenError, NotFoundError } from "../utils/errors";
import { extractLatex, getTempDir, validateLatexBasic } from "../utils/latex";
import { logger } from "../utils/logger";

const execFileAsync = promisify(execFile);

const DOCUMENT_TYPE_TEMPLATES: Record<AIDocumentType, string> = {
  report:
    "Generate a financial report document. Include: executive summary, detailed analysis, financial tables, and conclusions. ",
  invoice:
    "Generate an invoice document with: header, client info, itemized table, subtotal, TVA (19%), total, and payment terms. ",
  quote:
    "Generate a professional quote/devis with: validity date, itemized services, pricing, TVA, and acceptance clause. ",
  contract:
    "Generate a service contract with: parties, scope of services, duration, payment terms, and signature blocks. ",
  letter:
    "Generate a professional business letter with proper French business letter formatting. ",
  custom: ""
};

const CLIENT_ALLOWED_TYPES: AIDocumentType[] = ["report", "letter"];

function enrichPrompt(documentType: AIDocumentType, userPrompt: string): string {
  const template = DOCUMENT_TYPE_TEMPLATES[documentType];
  return template.length > 0 ? `${template}\n\n${userPrompt}` : userPrompt;
}

async function checkClientQuota(userId: string): Promise<void> {
  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const count = await AIRequest.countDocuments({
    userId: new mongoose.Types.ObjectId(userId),
    status: { $ne: "failed" },
    createdAt: { $gte: oneDayAgo }
  });
  if (count >= 5) {
    throw new AppError("Daily generation limit reached (5 per day)", 429);
  }
}

async function runLatex(cwd: string, texFile: string): Promise<void> {
  const engine = config.latex.engine;
  const base = path.basename(texFile);
  try {
    await execFileAsync(engine, ["-interaction=nonstopmode", "-output-directory", cwd, base], {
      cwd,
      timeout: 30000,
      maxBuffer: 10 * 1024 * 1024
    });
  } catch (err: unknown) {
    if (err !== null && typeof err === "object" && "code" in err && (err as NodeJS.ErrnoException).code === "ETIMEDOUT") {
      throw new AppError("LaTeX compilation timed out", 500);
    }
    let stderr = "";
    if (err !== null && typeof err === "object" && "stderr" in err) {
      const s = (err as { stderr?: Buffer }).stderr;
      stderr = s !== undefined ? String(s) : "";
    } else if (err instanceof Error) {
      stderr = err.message;
    }
    const lines = stderr.split(/\r?\n/);
    const bang = lines.find((l) => l.trim().startsWith("!"));
    throw new AppError(bang !== undefined ? bang.trim() : "LaTeX compilation failed", 500);
  }
}

async function compileToPdf(latexCode: string): Promise<Buffer | null> {
  if (config.latex.engine === "none") {
    return null;
  }

  try {
    validateLatexBasic(latexCode);
  } catch {
    return null;
  }

  const tempDir = getTempDir("sgcf-latex");
  try {
    await fs.mkdir(tempDir, { recursive: true });
    const texFile = path.join(tempDir, "document.tex");
    await fs.writeFile(texFile, latexCode, "utf8");
    // pdflatex exits non-zero even when it produces a valid PDF (e.g. recoverable errors).
    // Run twice for cross-references, ignore exit code — success is determined by PDF existence.
    await runLatex(tempDir, texFile).catch(() => {});
    await runLatex(tempDir, texFile).catch(() => {});
    const pdfPath = path.join(tempDir, "document.pdf");
    try {
      return await fs.readFile(pdfPath);
    } catch {
      logger.error("LaTeX compilation produced no PDF output");
      return null;
    }
  } catch (err) {
    logger.error("LaTeX compilation failed", { err });
    return null;
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true }).catch(() => {});
  }
}

export const generateDocument = async (
  data: {
    prompt: string;
    documentType: AIDocumentType;
    companyId?: string;
    saveToFolder?: boolean;
    folderId?: string;
  },
  requestingUser: JwtPayload
): Promise<{
  aiRequest: IAIRequestDocument;
  pdfBuffer: Buffer | null;
}> => {
  if (requestingUser.role === "client") {
    if (!CLIENT_ALLOWED_TYPES.includes(data.documentType)) {
      throw new ForbiddenError(`Clients can only generate: ${CLIENT_ALLOWED_TYPES.join(", ")}`);
    }
    await checkClientQuota(requestingUser.userId);
  }

  const { provider, model } = aiProviderService.getProviderInfo();

  const aiRequest = await AIRequest.create({
    userId: new mongoose.Types.ObjectId(requestingUser.userId),
    companyId: data.companyId !== undefined ? new mongoose.Types.ObjectId(data.companyId) : undefined,
    documentType: data.documentType,
    prompt: data.prompt,
    status: "pending",
    provider,
    model
  });

  const enrichedPrompt = enrichPrompt(data.documentType, data.prompt);
  aiRequest.enrichedPrompt = enrichedPrompt;
  await aiRequest.save();

  let llmResponse: aiProviderService.LLMResponse;
  try {
    llmResponse = await aiProviderService.generateLatex(enrichedPrompt);
  } catch (err: unknown) {
    aiRequest.status = "failed";
    aiRequest.errorMessage = err instanceof Error ? err.message : String(err);
    await aiRequest.save();
    throw err;
  }

  let latexCode: string;
  try {
    latexCode = extractLatex(llmResponse.text);
  } catch (err: unknown) {
    aiRequest.status = "failed";
    aiRequest.errorMessage = err instanceof Error ? err.message : String(err);
    await aiRequest.save();
    throw err;
  }

  aiRequest.latexOutput = latexCode;
  aiRequest.tokensUsed = llmResponse.tokensUsed;
  aiRequest.status = "generated";
  await aiRequest.save();

  if (llmResponse.tokensUsed > 3000) {
    logger.warn("High token usage", {
      userId: requestingUser.userId,
      tokensUsed: llmResponse.tokensUsed,
      documentType: data.documentType
    });
  }

  const pdfBuffer = await compileToPdf(latexCode);
  if (pdfBuffer !== null) {
    aiRequest.status = "compiled";
    await aiRequest.save();
  }

  if (
    pdfBuffer !== null &&
    data.companyId !== undefined &&
    data.saveToFolder !== false
  ) {
    try {
      const company = await Company.findById(data.companyId);
      if (company) {
        const filename = `${data.documentType}-${new Date().toISOString().slice(0, 10)}.pdf`;
        const doc = await documentService.uploadFile(
          {
            companyId: data.companyId,
            clientId: company.clientId.toString(),
            parentId: data.folderId ?? null,
            originalName: filename,
            mimeType: "application/pdf",
            buffer: pdfBuffer,
            fileSize: pdfBuffer.length
          },
          requestingUser
        );
        aiRequest.pdfDocumentId = doc._id as mongoose.Types.ObjectId;
        aiRequest.status = "saved";
        await aiRequest.save();
      }
    } catch (err: unknown) {
      logger.warn("Failed to save PDF to company folder", { err });
    }
  }

  const fresh = await AIRequest.findById(aiRequest._id);
  if (!fresh) {
    throw new AppError("AI request not found after generation", 500);
  }

  return { aiRequest: fresh, pdfBuffer };
};

export const listAIRequests = async (
  requestingUser: JwtPayload,
  filters: { companyId?: string; documentType?: AIDocumentType; status?: string },
  page: number,
  limit: number
): Promise<{ requests: Record<string, unknown>[]; total: number }> => {
  const query: Record<string, unknown> = {};

  if (requestingUser.role !== "admin" && requestingUser.role !== "manager") {
    query.userId = new mongoose.Types.ObjectId(requestingUser.userId);
  }

  if (filters.companyId !== undefined) {
    query.companyId = new mongoose.Types.ObjectId(filters.companyId);
  }
  if (filters.documentType !== undefined) {
    query.documentType = filters.documentType;
  }
  if (filters.status !== undefined) {
    query.status = filters.status;
  }

  const skip = (page - 1) * limit;

  const [raw, total] = await Promise.all([
    AIRequest.find(query)
      .select("-latexOutput")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate([{ path: "userId", select: "name" }, { path: "companyId", select: "name" }])
      .lean()
      .exec(),
    AIRequest.countDocuments(query)
  ]);

  const requests = raw.map((doc) => {
    const prompt = typeof doc.prompt === "string" ? doc.prompt : "";
    const truncated = prompt.length > 200 ? `${prompt.slice(0, 200)}…` : prompt;
    return { ...doc, prompt: truncated };
  });

  return { requests, total };
};

const resolveRefUserId = (userId: unknown): string => {
  if (userId instanceof mongoose.Types.ObjectId) {
    return userId.toString();
  }
  if (userId !== null && typeof userId === "object" && "_id" in userId) {
    return String((userId as { _id: mongoose.Types.ObjectId })._id);
  }
  return String(userId);
};

export const getAIRequestById = async (id: string, requestingUser: JwtPayload): Promise<IAIRequestDocument> => {
  const doc = await AIRequest.findById(id).populate([
    { path: "userId", select: "name" },
    { path: "companyId", select: "name" },
    { path: "pdfDocumentId", select: "name mimeType" }
  ]);
  if (!doc) {
    throw new NotFoundError("AI request not found");
  }

  if (requestingUser.role !== "admin" && requestingUser.role !== "manager") {
    if (resolveRefUserId(doc.userId) !== requestingUser.userId) {
      throw new ForbiddenError("Insufficient permissions");
    }
  }

  return doc;
};

export const deleteAIRequest = async (id: string, requestingUser: JwtPayload): Promise<void> => {
  const doc = await AIRequest.findById(id);
  if (!doc) {
    throw new NotFoundError("AI request not found");
  }

  if (requestingUser.role !== "admin" && requestingUser.role !== "manager") {
    if (doc.userId.toString() !== requestingUser.userId) {
      throw new ForbiddenError("Insufficient permissions");
    }
  }

  if (doc.pdfDocumentId) {
    try {
      await documentService.deleteNode(doc.pdfDocumentId.toString(), requestingUser);
    } catch (err: unknown) {
      logger.warn("Failed to delete linked document for AI request", { err, pdfDocumentId: doc.pdfDocumentId });
    }
  }

  await AIRequest.findByIdAndDelete(id);
};
