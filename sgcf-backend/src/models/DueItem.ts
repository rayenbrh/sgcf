import mongoose, { Document, Model, Schema } from "mongoose";

import type { DueItemStatus, DueItemType } from "../types";

export interface IDueItemDocument extends Document {
  companyId: mongoose.Types.ObjectId;
  clientId: mongoose.Types.ObjectId;
  type: DueItemType;
  label: string;
  dueDate: Date;
  amount: number;
  status: DueItemStatus;
  invoiceId: mongoose.Types.ObjectId | null;
  year: number;
  month: number | null;
  createdAt: Date;
  updatedAt: Date;
}

const stripVersionKey = (_doc: unknown, ret: Record<string, unknown>): void => {
  delete ret.__v;
};

const dueItemSchema = new Schema<IDueItemDocument>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    clientId: { type: Schema.Types.ObjectId, ref: "Client", required: true },
    type: { type: String, enum: ["declaration", "balance"], required: true },
    label: { type: String, required: true, trim: true, maxlength: 200 },
    dueDate: { type: Date, required: true },
    amount: { type: Number, required: true, min: 0.01 },
    status: {
      type: String,
      enum: ["pending", "ready", "invoiced", "paid", "overdue"],
      default: "pending"
    },
    invoiceId: { type: Schema.Types.ObjectId, ref: "Invoice", default: null, sparse: true },
    year: { type: Number, required: true },
    month: { type: Number, min: 1, max: 12, default: null }
  },
  {
    timestamps: true,
    toJSON: {
      transform: stripVersionKey
    },
    toObject: {
      transform: stripVersionKey
    }
  }
);

dueItemSchema.index({ companyId: 1, year: 1, month: 1 });
dueItemSchema.index({ companyId: 1, type: 1, year: 1 });
dueItemSchema.index({ clientId: 1, status: 1 });
dueItemSchema.index({ status: 1, dueDate: 1 });
dueItemSchema.index({ invoiceId: 1 }, { sparse: true });

dueItemSchema.index(
  { companyId: 1, type: 1, year: 1, month: 1 },
  {
    unique: true,
    partialFilterExpression: { type: "declaration" }
  }
);

dueItemSchema.index(
  { companyId: 1, type: 1, year: 1 },
  {
    unique: true,
    partialFilterExpression: { type: "balance" }
  }
);

export const DueItem: Model<IDueItemDocument> = mongoose.model<IDueItemDocument>("DueItem", dueItemSchema);
