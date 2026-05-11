import mongoose, { Model, Schema } from "mongoose";
import type { Document as MongooseDocument } from "mongoose";

export type NotificationType =
  | "invoice_created"
  | "invoice_sent"
  | "invoice_paid"
  | "invoice_overdue"
  | "due_item_overdue"
  | "due_item_ready"
  | "task_assigned"
  | "task_due_soon"
  | "document_uploaded"
  | "company_created"
  | "welcome"
  | "system";

export const NOTIFICATION_TYPES: NotificationType[] = [
  "invoice_created",
  "invoice_sent",
  "invoice_paid",
  "invoice_overdue",
  "due_item_overdue",
  "due_item_ready",
  "task_assigned",
  "task_due_soon",
  "document_uploaded",
  "company_created",
  "welcome",
  "system"
];

export interface INotificationDocument extends MongooseDocument {
  userId: mongoose.Types.ObjectId;
  title: string;
  message: string;
  type: NotificationType;
  resourceType?: string;
  resourceId?: string;
  isRead: boolean;
  readAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const stripVersion = (_doc: unknown, ret: Record<string, unknown>): void => {
  delete ret.__v;
};

const notificationSchema = new Schema<INotificationDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    message: { type: String, required: true, trim: true, maxlength: 1000 },
    type: { type: String, required: true, enum: NOTIFICATION_TYPES },
    resourceType: { type: String, trim: true, maxlength: 50 },
    resourceId: { type: String, trim: true },
    isRead: { type: Boolean, default: false },
    readAt: { type: Date }
  },
  {
    timestamps: true,
    toJSON: { transform: stripVersion },
    toObject: { transform: stripVersion }
  }
);

notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, createdAt: -1 });
notificationSchema.index({ type: 1 });
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 7776000 });

export const Notification: Model<INotificationDocument> = mongoose.model<INotificationDocument>(
  "Notification",
  notificationSchema
);
