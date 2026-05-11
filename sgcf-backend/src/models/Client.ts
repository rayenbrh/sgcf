import mongoose, { Document, Model, Schema } from "mongoose";

export interface IClientDocument extends Document {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  address?: string;
  city?: string;
  postalCode?: string;
  notes?: string;
  userId: mongoose.Types.ObjectId | null;
  isActive: boolean;
  createdBy: mongoose.Types.ObjectId;
  updatedBy: mongoose.Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
  fullName: string;
}

const stripVersionKey = (_doc: unknown, ret: Record<string, unknown>): void => {
  delete ret.__v;
};

const clientSchema = new Schema<IClientDocument>(
  {
    firstName: { type: String, required: true, trim: true, maxlength: 100 },
    lastName: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true, maxlength: 30 },
    address: { type: String, trim: true, maxlength: 255 },
    city: { type: String, trim: true, maxlength: 100 },
    postalCode: { type: String, trim: true, maxlength: 20 },
    notes: { type: String, trim: true, maxlength: 1000 },
    userId: { type: Schema.Types.ObjectId, ref: "User", default: null, sparse: true },
    isActive: { type: Boolean, default: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null }
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: stripVersionKey
    },
    toObject: {
      virtuals: true,
      transform: stripVersionKey
    }
  }
);

clientSchema.index({ userId: 1 }, { sparse: true });
clientSchema.index({ isActive: 1 });
clientSchema.index({ lastName: 1, firstName: 1 });

clientSchema.virtual("fullName").get(function getFullName(this: IClientDocument): string {
  return `${this.firstName} ${this.lastName}`;
});

export const Client: Model<IClientDocument> = mongoose.model<IClientDocument>("Client", clientSchema);
