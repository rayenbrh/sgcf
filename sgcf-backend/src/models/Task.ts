import mongoose, { CallbackWithoutResultAndOptionalError, Model, Schema } from "mongoose";
import type { Document as MongooseDocument } from "mongoose";

import type { TaskPriority, TaskStatus } from "../types";

export interface ITaskCommentEmbedded {
  _id?: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  content: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ITaskDocument extends MongooseDocument {
  title: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  assignedTo: mongoose.Types.ObjectId[];
  companyId?: mongoose.Types.ObjectId;
  clientId?: mongoose.Types.ObjectId;
  dueDate?: Date;
  comments: ITaskCommentEmbedded[];
  attachments: mongoose.Types.ObjectId[];
  tags: string[];
  estimatedHours?: number;
  isDeleted: boolean;
  deletedAt: Date | null;
  createdBy: mongoose.Types.ObjectId;
  updatedBy: mongoose.Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const commentSchema = new Schema<ITaskCommentEmbedded>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    content: { type: String, required: true, trim: true, minlength: 1, maxlength: 2000 },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
  },
  { _id: true }
);

const stripInternal = (_doc: unknown, ret: Record<string, unknown>): void => {
  delete ret.__v;
  delete ret.isDeleted;
  delete ret.deletedAt;
};

const taskSchema = new Schema<ITaskDocument>(
  {
    title: { type: String, required: true, trim: true, minlength: 1, maxlength: 300 },
    description: { type: String, trim: true, maxlength: 5000 },
    status: {
      type: String,
      enum: ["todo", "in_progress", "done"],
      default: "todo"
    },
    priority: {
      type: String,
      enum: ["low", "medium", "high"],
      default: "medium"
    },
    assignedTo: [{ type: Schema.Types.ObjectId, ref: "User", default: [] }],
    companyId: { type: Schema.Types.ObjectId, ref: "Company" },
    clientId: { type: Schema.Types.ObjectId, ref: "Client" },
    dueDate: { type: Date },
    comments: { type: [commentSchema], default: [] },
    attachments: {
      type: [{ type: Schema.Types.ObjectId, ref: "Document" }],
      default: [],
      validate: {
        validator: (v: mongoose.Types.ObjectId[]): boolean => v.length <= 20,
        message: "Maximum 20 attachments per task"
      }
    },
    tags: {
      type: [String],
      default: [],
      validate: {
        validator: (v: string[]): boolean => {
          if (v.length > 10) return false;
          return v.every((t) => t.length <= 50);
        },
        message: "Invalid tags"
      }
    },
    estimatedHours: { type: Number, min: 0.5, max: 1000 },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null }
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: stripInternal
    },
    toObject: {
      virtuals: true,
      transform: stripInternal
    }
  }
);

taskSchema.pre("save", function taskTagsLowercase(this: ITaskDocument, next: CallbackWithoutResultAndOptionalError) {
  if (Array.isArray(this.tags)) {
    this.tags = this.tags.map((t) => String(t).toLowerCase().trim()).filter((t) => t.length > 0);
  }
  next();
});

taskSchema.index({ status: 1, isDeleted: 1 });
taskSchema.index({ assignedTo: 1, isDeleted: 1 });
taskSchema.index({ createdBy: 1, isDeleted: 1 });
taskSchema.index({ companyId: 1, isDeleted: 1 });
taskSchema.index({ clientId: 1, isDeleted: 1 });
taskSchema.index({ dueDate: 1, isDeleted: 1 });
taskSchema.index({ priority: 1 });
taskSchema.index({ tags: 1 });

export const Task: Model<ITaskDocument> = mongoose.model<ITaskDocument>("Task", taskSchema);
