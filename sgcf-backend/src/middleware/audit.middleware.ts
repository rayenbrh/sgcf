import { RequestHandler } from "express";
import mongoose from "mongoose";

import { AuditLog } from "../models/AuditLog";
import { AuditAction } from "../types";
import { logger } from "../utils/logger";

export const auditLog = (action: AuditAction, resourceType: string): RequestHandler => {
  return (req, res, next) => {
    res.on("finish", () => {
      setImmediate(() => {
        void (async (): Promise<void> => {
          try {
            const resourceIdRaw = req.params["id"] ?? res.locals.resourceId;
            const resourceId = typeof resourceIdRaw === "string" ? resourceIdRaw : undefined;

            const localUserId = res.locals.auditUserId;
            const resolvedUserId =
              req.user !== undefined
                ? req.user.userId
                : typeof localUserId === "string" && localUserId.length > 0
                  ? localUserId
                  : undefined;

            await AuditLog.create({
              userId:
                resolvedUserId !== undefined
                  ? new mongoose.Types.ObjectId(resolvedUserId)
                  : undefined,
              userEmail: req.user?.email ?? res.locals.auditUserEmail,
              userRole: req.user?.role ?? res.locals.auditUserRole,
              action,
              resourceType,
              resourceId,
              details: res.locals.auditDetails,
              ip: req.ip,
              userAgent: req.get("User-Agent")
            });
          } catch (err: unknown) {
            logger.error("Audit log write failed", { err });
          }
        })();
      });
    });

    next();
  };
};
