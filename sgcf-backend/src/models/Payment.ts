import mongoose, { Document, Model, Schema } from "mongoose";

import type { PaymentMethod } from "../types";

export interface IPaymentDocument extends Document {
  invoiceId: mongoose.Types.ObjectId;
  clientId: mongoose.Types.ObjectId;
  companyId: mongoose.Types.ObjectId;
  amount: number;
  method: PaymentMethod;
  reference?: string;
  paidAt: Date;
  notes?: string;
  recordedBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const stripVersionKey = (_doc: unknown, ret: Record<string, unknown>): void => {
  delete ret.__v;
};

const paymentSchema = new Schema<IPaymentDocument>(
  {
    invoiceId: { type: Schema.Types.ObjectId, ref: "Invoice", required: true },
    clientId: { type: Schema.Types.ObjectId, ref: "Client", required: true },
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    amount: { type: Number, required: true, min: 0.01 },
    method: {
      type: String,
      enum: ["cash", "bank_transfer", "check", "other"],
      required: true
    },
    reference: { type: String, trim: true, maxlength: 100 },
    paidAt: { type: Date, required: true, default: Date.now },
    notes: { type: String, trim: true, maxlength: 500 },
    recordedBy: { type: Schema.Types.ObjectId, ref: "User", required: true }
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

paymentSchema.index({ invoiceId: 1 });
paymentSchema.index({ clientId: 1 });
paymentSchema.index({ companyId: 1 });
paymentSchema.index({ paidAt: -1 });

export const Payment: Model<IPaymentDocument> = mongoose.model<IPaymentDocument>("Payment", paymentSchema);
