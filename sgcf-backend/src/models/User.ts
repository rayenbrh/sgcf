import mongoose, { Document, Model, Schema } from "mongoose";

import { UserRole } from "../types";

export interface IUserDocument extends Document {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  isActive: boolean;
  clientId: mongoose.Types.ObjectId | null;
  lastLoginAt: Date | null;
  passwordResetToken: string | null;
  passwordResetExpires: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUserDocument>(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: ["admin", "manager", "employee", "client"],
      required: true,
      default: "employee"
    },
    isActive: { type: Boolean, default: true },
    clientId: {
      type: Schema.Types.ObjectId,
      ref: "Client",
      default: null,
      sparse: true
    },
    lastLoginAt: { type: Date, default: null },
    passwordResetToken: { type: String, default: null },
    passwordResetExpires: { type: Date, default: null }
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret: Record<string, unknown>): void => {
        delete ret.passwordHash;
        delete ret.passwordResetToken;
        delete ret.passwordResetExpires;
        delete ret.__v;
      }
    }
  }
);

userSchema.index({ role: 1 });
userSchema.index({ clientId: 1 }, { sparse: true });

export const User: Model<IUserDocument> = mongoose.model<IUserDocument>("User", userSchema);
