import mongoose from "mongoose";

import { IUserDocument, User } from "../models/User";
import { UserRole } from "../types";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError
} from "../utils/errors";

import { hashPassword, logoutAll, verifyPassword } from "./auth.service";
import * as notificationService from "./notification.service";
import { logger } from "../utils/logger";

const escapeRegex = (value: string): string => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

const VALID_ROLES: readonly UserRole[] = ["admin", "manager", "employee", "client"];

const isUserRole = (role: string): role is UserRole => {
  return (VALID_ROLES as readonly string[]).includes(role);
};

export const createUser = async (
  data: { name: string; email: string; password: string; role: string; clientId?: string },
  createdByRole: UserRole
): Promise<IUserDocument> => {
  if (createdByRole !== "admin") {
    throw new ForbiddenError("Insufficient permissions");
  }

  if (!isUserRole(data.role)) {
    throw new ValidationError("Invalid role");
  }

  if (data.role === "client") {
    if (!data.clientId || !mongoose.isValidObjectId(data.clientId)) {
      throw new ValidationError("clientId is required for client role");
    }
  }

  const normalizedEmail = data.email.toLowerCase().trim();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new ConflictError("Email already exists");
  }

  const passwordHash = await hashPassword(data.password);

  const payload: Record<string, unknown> = {
    name: data.name.trim(),
    email: normalizedEmail,
    passwordHash,
    role: data.role
  };

  if (data.role === "client" && data.clientId) {
    payload.clientId = new mongoose.Types.ObjectId(data.clientId);
  }

  const user = await User.create(payload);

  void notificationService
    .onUserCreated({
      _id: user._id as mongoose.Types.ObjectId,
      name: user.name,
      email: user.email,
      role: user.role
    })
    .catch((err: unknown) => {
      logger.error("onUserCreated failed", { err });
    });

  return user;
};

export const listUsers = async (
  filters: { role?: UserRole; isActive?: boolean; search?: string },
  page: number,
  limit: number
): Promise<{ users: IUserDocument[]; total: number }> => {
  const query: Record<string, unknown> = {};

  if (filters.role !== undefined) {
    query.role = filters.role;
  }

  if (filters.isActive !== undefined) {
    query.isActive = filters.isActive;
  }

  if (filters.search !== undefined && filters.search.trim().length > 0) {
    const term = escapeRegex(filters.search.trim());
    query.$or = [
      { name: { $regex: term, $options: "i" } },
      { email: { $regex: term, $options: "i" } }
    ];
  }

  const skip = (page - 1) * limit;

  const [users, total] = await Promise.all([
    User.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).exec(),
    User.countDocuments(query)
  ]);

  return { users, total };
};

export const getUserById = async (id: string): Promise<IUserDocument> => {
  const user = await User.findById(id);
  if (!user) {
    throw new NotFoundError("User");
  }
  return user;
};

export const updateUser = async (
  id: string,
  data: Partial<{
    name: string;
    email: string;
    role: UserRole;
    isActive: boolean;
    clientId: string;
  }>
): Promise<IUserDocument> => {
  const user = await User.findById(id);
  if (!user) {
    throw new NotFoundError("User");
  }

  if (data.email !== undefined) {
    const normalizedEmail = data.email.toLowerCase().trim();
    const taken = await User.findOne({
      email: normalizedEmail,
      _id: { $ne: user._id }
    });
    if (taken) {
      throw new ConflictError("Email already exists");
    }
    user.email = normalizedEmail;
  }

  if (data.name !== undefined) {
    user.name = data.name.trim();
  }

  if (data.role !== undefined) {
    if (!isUserRole(data.role)) {
      throw new ValidationError("Invalid role");
    }
    user.role = data.role;
  }

  if (data.isActive !== undefined) {
    user.isActive = data.isActive;
  }

  if (data.clientId !== undefined) {
    user.clientId = data.clientId ? new mongoose.Types.ObjectId(data.clientId) : null;
  }

  await user.save();
  return user;
};

export const changePassword = async (
  userId: string,
  currentPassword: string,
  newPassword: string
): Promise<void> => {
  const user = await User.findById(userId);
  if (!user) {
    throw new NotFoundError("User");
  }

  const valid = await verifyPassword(user.passwordHash, currentPassword);
  if (!valid) {
    throw new UnauthorizedError("Current password is incorrect");
  }

  if (newPassword.length < 8) {
    throw new ValidationError("Password must be at least 8 characters");
  }

  user.passwordHash = await hashPassword(newPassword);
  await user.save();

  await logoutAll(userId);
};

export const deactivateUser = async (id: string): Promise<IUserDocument> => {
  const user = await User.findById(id);
  if (!user) {
    throw new NotFoundError("User");
  }

  user.isActive = false;
  await user.save();

  await logoutAll(id);

  return user;
};

export const reactivateUser = async (id: string): Promise<IUserDocument> => {
  const user = await User.findById(id);
  if (!user) {
    throw new NotFoundError("User");
  }

  user.isActive = true;
  await user.save();
  return user;
};

export const updateOwnProfile = async (
  userId: string,
  data: Partial<{ name: string }>
): Promise<IUserDocument> => {
  const user = await User.findById(userId);
  if (!user) {
    throw new NotFoundError("User");
  }

  if (data.name !== undefined) {
    user.name = data.name.trim();
  }

  await user.save();
  return user;
};
