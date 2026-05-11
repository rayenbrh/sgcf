import mongoose, { CallbackWithoutResultAndOptionalError, Document, Model, Schema } from "mongoose";

export interface IFiscalCalendarEmbedded {
  declarationType: string;
  declarationAmount: number;
  balanceType: string;
  balanceAmount: number;
}

export interface ICompanyTypeDocument extends Document {
  name: string;
  description?: string;
  fiscalCalendar: IFiscalCalendarEmbedded;
  isActive: boolean;
  createdBy: mongoose.Types.ObjectId;
  updatedBy: mongoose.Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const stripVersionKey = (_doc: unknown, ret: Record<string, unknown>): void => {
  delete ret.__v;
};

const companyTypeSchema = new Schema<ICompanyTypeDocument>(
  {
    name: { type: String, required: true, unique: true, trim: true, maxlength: 100 },
    description: { type: String, trim: true, maxlength: 500 },
    fiscalCalendar: {
      declarationType: { type: String, default: "monthly" },
      declarationAmount: {
        type: Number,
        required: true,
        min: 0.01,
        max: 999999.99
      },
      balanceType: { type: String, default: "annual" },
      balanceAmount: {
        type: Number,
        required: true,
        min: 0.01,
        max: 999999.99
      }
    },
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

companyTypeSchema.index({ isActive: 1 });

companyTypeSchema.pre("save", function preSaveRoundAmounts(this: ICompanyTypeDocument, next: CallbackWithoutResultAndOptionalError) {
  if (this.fiscalCalendar) {
    this.fiscalCalendar.declarationAmount = Math.round(this.fiscalCalendar.declarationAmount * 100) / 100;
    this.fiscalCalendar.balanceAmount = Math.round(this.fiscalCalendar.balanceAmount * 100) / 100;
  }
  next();
});

export const CompanyType: Model<ICompanyTypeDocument> = mongoose.model<ICompanyTypeDocument>(
  "CompanyType",
  companyTypeSchema
);
