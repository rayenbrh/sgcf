import { NextFunction, Request, Response } from "express";
import multer from "multer";

import { config } from "../config/env";
import { AppError } from "../utils/errors";
import { sendError } from "../utils/response";

export const ALLOWED_MIME_TYPES: ReadonlySet<string> = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/plain",
  "text/csv",
  "application/zip"
]);

export const FILE_EXTENSION_MAP: ReadonlyMap<string, string> = new Map([
  ["application/pdf", "pdf"],
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/gif", "gif"],
  ["image/webp", "webp"],
  ["application/msword", "doc"],
  ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", "docx"],
  ["application/vnd.ms-excel", "xls"],
  ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "xlsx"],
  ["text/plain", "txt"],
  ["text/csv", "csv"],
  ["application/zip", "zip"]
]);

export function getExtensionFromMime(mimeType: string): string {
  return FILE_EXTENSION_MAP.get(mimeType) ?? "bin";
}

const storage = multer.memoryStorage();

type MulterFileFilterCb = (error: Error | null, acceptFile: boolean) => void;

const uploadFileFilter = (_req: Request, file: Express.Multer.File, cb: MulterFileFilterCb): void => {
  if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
    cb(new AppError("File type not allowed", 415), false);
    return;
  }
  cb(null, true);
};

export const uploadSingle = multer({
  storage,
  fileFilter: uploadFileFilter as multer.Options["fileFilter"],
  limits: {
    fileSize: config.upload.maxFileSizeMb * 1024 * 1024
  }
}).single("file");

export const handleMulterError = (
  err: unknown,
  _req: Request,
  res: Response,
  next: NextFunction
): void => {
  if (err instanceof AppError) {
    sendError(res, err.message, err.statusCode);
    return;
  }
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      sendError(
        res,
        `File too large. Maximum size is ${config.upload.maxFileSizeMb}MB`,
        413
      );
      return;
    }
    sendError(res, err.message, 400);
    return;
  }
  next(err);
};
