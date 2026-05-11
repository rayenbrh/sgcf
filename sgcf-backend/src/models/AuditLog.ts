import mongoose, { Model, Schema } from "mongoose";
import type { Document as MongooseDocument } from "mongoose";

export interface IAuditLogDocument extends MongooseDocument {
  userId?: mongoose.Types.ObjectId;
  userEmail?: string;
  userRole?: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  details?: Record<string, unknown>;
  ip?: string;
  userAgent?: string;
  createdAt: Date;
}

const auditLogSchema = new Schema<IAuditLogDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: false },
    userEmail: { type: String, trim: true },
    userRole: { type: String, trim: true },
    action: { type: String, required: true, trim: true },
    resourceType: { type: String, required: true, trim: true },
    resourceId: { type: String, trim: true },
    details: { type: Schema.Types.Mixed },
    ip: { type: String, trim: true },
    userAgent: { type: String, trim: true, maxlength: 500 },
    createdAt: { type: Date, default: Date.now }
  },
  {
    timestamps: false,
    versionKey: false
  }
);

auditLogSchema.index({ createdAt: -1 }, { expireAfterSeconds: 63072000 });
auditLogSchema.index({ userId: 1, createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });
auditLogSchema.index({ resourceType: 1, resourceId: 1 });
auditLogSchema.index({ userEmail: 1, createdAt: -1 });

export const AuditLog: Model<IAuditLogDocument> = mongoose.model<IAuditLogDocument>("AuditLog", auditLogSchema);
