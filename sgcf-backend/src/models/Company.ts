import mongoose, { Document, Model, Schema } from "mongoose";

import type { IPricingOverride } from "../types";
import { ValidationError } from "../utils/errors";

export interface ICompanyDocument extends Document {
  name: string;
  taxId?: string;
  address?: string;
  phone?: string;
  email?: string;
  clientId: mongoose.Types.ObjectId;
  typeId: mongoose.Types.ObjectId;
  fiscalYearStart: number;
  pricingOverride: IPricingOverride;
  isActive: boolean;
  createdBy: mongoose.Types.ObjectId;
  updatedBy: mongoose.Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const monthlyAmountSchema = new Schema(
  {
    month: { type: Number, required: true, min: 1, max: 12 },
    amount: { type: Number, required: true, min: 0.01 }
  },
  { _id: false }
);

const pricingOverrideSchema = new Schema(
  {
    mode: { type: String, enum: ["default", "fixed", "custom"], default: "default" },
    fixedMonthlyAmount: { type: Number, min: 0.01 },
    fixedAnnualAmount: { type: Number, min: 0.01 },
    customMonthlyAmounts: { type: [monthlyAmountSchema], default: undefined }
  },
  { _id: false }
);

const stripVersionKey = (_doc: unknown, ret: Record<string, unknown>): void => {
  delete ret.__v;
};

const companySchema = new Schema<ICompanyDocument>(
  {
    name: { type: String, required: true, trim: true, maxlength: 200 },
    taxId: { type: String, trim: true, maxlength: 50 },
    address: { type: String, trim: true, maxlength: 255 },
    phone: { type: String, trim: true, maxlength: 30 },
    email: { type: String, trim: true, maxlength: 150 },
    clientId: { type: Schema.Types.ObjectId, ref: "Client", required: true },
    typeId: { type: Schema.Types.ObjectId, ref: "CompanyType", required: true },
    fiscalYearStart: { type: Number, required: true, min: 1, max: 12, default: 1 },
    pricingOverride: { type: pricingOverrideSchema, required: true, default: () => ({ mode: "default" }) },
    isActive: { type: Boolean, default: true },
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

companySchema.index({ clientId: 1, name: 1 }, { unique: true });
companySchema.index({ clientId: 1 });
companySchema.index({ typeId: 1 });
companySchema.index({ isActive: 1 });

export const validateEmbeddedCompanyPricing = (po: IPricingOverride): void => {
  if (po.mode === "fixed") {
    if (po.fixedMonthlyAmount === undefined || po.fixedMonthlyAmount <= 0) {
      throw new Error("fixedMonthlyAmount is required and must be positive");
    }
    if (po.fixedAnnualAmount === undefined || po.fixedAnnualAmount <= 0) {
      throw new Error("fixedAnnualAmount is required and must be positive");
    }
  }
  if (po.mode === "custom") {
    const months = po.customMonthlyAmounts ?? [];
    if (months.length !== 12) {
      throw new Error("customMonthlyAmounts must contain exactly 12 entries");
    }
    const seen = new Set<number>();
    for (const row of months) {
      if (row.month < 1 || row.month > 12) {
        throw new Error("Each custom month must be between 1 and 12");
      }
      if (seen.has(row.month)) {
        throw new Error("Duplicate month in customMonthlyAmounts");
      }
      seen.add(row.month);
    }
    if (seen.size !== 12) {
      throw new Error("customMonthlyAmounts must cover months 1–12 exactly once");
    }
    if (po.fixedAnnualAmount === undefined || po.fixedAnnualAmount <= 0) {
      throw new Error("fixedAnnualAmount is required and must be positive for custom mode");
    }
  }
};

companySchema.pre("validate", function companyValidatePricing(this: ICompanyDocument, next: (err?: Error) => void) {
  try {
    validateEmbeddedCompanyPricing(this.pricingOverride);
    next();
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Invalid pricing override";
    next(new ValidationError(message));
  }
});

export const Company: Model<ICompanyDocument> = mongoose.model<ICompanyDocument>("Company", companySchema);
