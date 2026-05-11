import mongoose, { Model, Schema } from "mongoose";
import type { Document as MongooseDocument } from "mongoose";

import type { AIDocumentType, AIRequestStatus } from "../types";

/** `model` is the LLM model id; `Omit` avoids clashing with Mongoose `Document#model()`. */
export interface IAIRequestDocument extends Omit<MongooseDocument, "model"> {
  userId: mongoose.Types.ObjectId;
  companyId?: mongoose.Types.ObjectId;
  documentType: AIDocumentType;
  prompt: string;
  enrichedPrompt?: string;
  latexOutput?: string;
  pdfDocumentId?: mongoose.Types.ObjectId | null;
  status: AIRequestStatus;
  provider: string;
  model: string;
  tokensUsed?: number;
  errorMessage?: string;
  createdAt: Date;
  updatedAt: Date;
}

const stripVersion = (_doc: unknown, ret: Record<string, unknown>): void => {
  delete ret.__v;
};

const aiRequestSchema = new Schema<IAIRequestDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    companyId: { type: Schema.Types.ObjectId, ref: "Company" },
    documentType: {
      type: String,
      enum: ["report", "invoice", "quote", "contract", "letter", "custom"],
      required: true
    },
    prompt: { type: String, required: true, trim: true, maxlength: 5000 },
    enrichedPrompt: { type: String, trim: true },
    latexOutput: { type: String },
    pdfDocumentId: { type: Schema.Types.ObjectId, ref: "Document", default: null },
    status: {
      type: String,
      enum: ["pending", "generated", "compiled", "failed", "saved"],
      default: "pending"
    },
    provider: { type: String, required: true },
    model: { type: String, required: true },
    tokensUsed: { type: Number, min: 0 },
    errorMessage: { type: String, trim: true, maxlength: 1000 }
  },
  {
    timestamps: true,
    toJSON: {
      transform: stripVersion
    },
    toObject: {
      transform: stripVersion
    }
  }
);

aiRequestSchema.index({ userId: 1, createdAt: -1 });
aiRequestSchema.index({ companyId: 1 });
aiRequestSchema.index({ status: 1 });
aiRequestSchema.index({ createdAt: -1 });

export const AIRequest: Model<IAIRequestDocument> = mongoose.model<IAIRequestDocument>("AIRequest", aiRequestSchema);
