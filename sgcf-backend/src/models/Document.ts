import mongoose, { CallbackWithoutResultAndOptionalError, Model, Schema } from "mongoose";
import type { Document as MongooseDocument } from "mongoose";

export type DocumentNodeType = "folder" | "file";

export interface IDocumentDocument extends MongooseDocument {
  name: string;
  type: DocumentNodeType;
  companyId: mongoose.Types.ObjectId;
  clientId: mongoose.Types.ObjectId;
  parentId: mongoose.Types.ObjectId | null;
  filePath?: string;
  fileSize?: number;
  mimeType?: string;
  uploadedBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const stripSensitive = (_doc: unknown, ret: Record<string, unknown>): void => {
  delete ret.__v;
  delete ret.filePath;
};

const documentSchema = new Schema<IDocumentDocument>(
  {
    name: { type: String, required: true, trim: true, maxlength: 255 },
    type: { type: String, required: true, enum: ["folder", "file"] },
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    clientId: { type: Schema.Types.ObjectId, ref: "Client", required: true },
    parentId: { type: Schema.Types.ObjectId, ref: "Document", default: null },
    filePath: { type: String, required: false },
    fileSize: { type: Number, required: false },
    mimeType: { type: String, required: false },
    uploadedBy: { type: Schema.Types.ObjectId, ref: "User", required: true }
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: stripSensitive
    },
    toObject: {
      virtuals: true,
      transform: stripSensitive
    }
  }
);

documentSchema.virtual("isFolder").get(function getIsFolder(this: IDocumentDocument): boolean {
  return this.type === "folder";
});

documentSchema.pre("validate", function documentTypeShape(this: IDocumentDocument, next: CallbackWithoutResultAndOptionalError) {
  if (this.type === "file") {
    if (this.filePath === undefined || this.filePath === null || this.filePath === "") {
      next(new Error("File documents require filePath"));
      return;
    }
  }
  if (this.type === "folder" && this.filePath !== undefined && this.filePath !== null) {
    next(new Error("Folder must not have filePath"));
    return;
  }
  next();
});

documentSchema.index({ companyId: 1, parentId: 1 });
documentSchema.index({ companyId: 1, parentId: 1, name: 1 });
documentSchema.index({ clientId: 1 });
documentSchema.index({ uploadedBy: 1 });
documentSchema.index({ type: 1 });

export const Document: Model<IDocumentDocument> = mongoose.model<IDocumentDocument>("Document", documentSchema);
