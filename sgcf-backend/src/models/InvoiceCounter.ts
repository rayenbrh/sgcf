import mongoose, { Document, Model, Schema } from "mongoose";

export interface IInvoiceCounterDocument extends Document {
  _id: string;
  seq: number;
}

const invoiceCounterSchema = new Schema<IInvoiceCounterDocument>(
  {
    _id: { type: String, required: true },
    seq: { type: Number, default: 0 }
  },
  {
    versionKey: false,
    timestamps: false
  }
);

export const InvoiceCounter: Model<IInvoiceCounterDocument> = mongoose.model<IInvoiceCounterDocument>(
  "InvoiceCounter",
  invoiceCounterSchema
);
