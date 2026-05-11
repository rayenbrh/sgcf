import mongoose, { CallbackWithoutResultAndOptionalError, Document, Model, Schema } from "mongoose";

import type { InvoiceStatus } from "../types";

export interface IInvoiceItemEmbedded {
  dueItemId: mongoose.Types.ObjectId;
  label: string;
  amount: number;
}

export interface IInvoiceDocument extends Document {
  invoiceNumber: string;
  clientId: mongoose.Types.ObjectId;
  companyId: mongoose.Types.ObjectId;
  items: IInvoiceItemEmbedded[];
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  status: InvoiceStatus;
  isOverdue: boolean;
  issuedAt: Date;
  dueAt: Date;
  paidAt: Date | null;
  sentAt: Date | null;
  notes?: string;
  createdBy: mongoose.Types.ObjectId;
  updatedBy: mongoose.Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const itemSchema = new Schema(
  {
    dueItemId: { type: Schema.Types.ObjectId, ref: "DueItem", required: true },
    label: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0.01 }
  },
  { _id: false }
);

const stripVersionKey = (_doc: unknown, ret: Record<string, unknown>): void => {
  delete ret.__v;
};

const invoiceSchema = new Schema<IInvoiceDocument>(
  {
    invoiceNumber: { type: String, required: true, unique: true, trim: true },
    clientId: { type: Schema.Types.ObjectId, ref: "Client", required: true },
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    items: { type: [itemSchema], required: true },
    subtotal: { type: Number, required: true, min: 0 },
    taxRate: { type: Number, required: true, default: 19, min: 0, max: 100 },
    taxAmount: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ["draft", "sent", "paid", "cancelled"],
      default: "draft"
    },
    isOverdue: { type: Boolean, default: false },
    issuedAt: { type: Date, required: true, default: Date.now },
    dueAt: { type: Date, required: true },
    paidAt: { type: Date, default: null },
    sentAt: { type: Date, default: null },
    notes: { type: String, trim: true, maxlength: 1000 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null }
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

invoiceSchema.index({ invoiceNumber: 1 }, { unique: true });
invoiceSchema.index({ clientId: 1, status: 1 });
invoiceSchema.index({ companyId: 1 });
invoiceSchema.index({ status: 1, dueAt: 1 });
invoiceSchema.index({ isOverdue: 1, status: 1 });
invoiceSchema.index({ createdAt: -1 });

invoiceSchema.pre("save", function invoiceRecalcTax(this: IInvoiceDocument, next: CallbackWithoutResultAndOptionalError) {
  this.taxAmount = Math.round(this.subtotal * this.taxRate) / 100;
  this.total = Math.round((this.subtotal + this.taxAmount) * 100) / 100;
  next();
});

export const Invoice: Model<IInvoiceDocument> = mongoose.model<IInvoiceDocument>("Invoice", invoiceSchema);
