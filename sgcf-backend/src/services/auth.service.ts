import crypto from "node:crypto";

import argon2 from "argon2";
import jwt from "jsonwebtoken";

import { config } from "../config/env";
import { RefreshToken } from "../models/RefreshToken";
import { IUserDocument, User } from "../models/User";
import { sendEmail } from "./email.service";
import { JwtPayload } from "../types";
import { BadRequestError, UnauthorizedError } from "../utils/errors";

const JWT_ISSUER = "sgcf";

export const hashPassword = async (password: string): Promise<string> => {
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 4
  });
};

export const verifyPassword = async (hash: string, plain: string): Promise<boolean> => {
  try {
    return await argon2.verify(hash, plain);
  } catch {
    return false;
  }
};

const hashRefreshToken = (rawToken: string): string => {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
};

export const generateTokenPair = async (
  user: IUserDocument
): Promise<{ accessToken: string; refreshToken: string }> => {
  const accessToken = jwt.sign(
    {
      userId: user.id,
      role: user.role,
      email: user.email
    } satisfies JwtPayload,
    config.jwt.secret,
    { expiresIn: config.jwt.expiresIn, issuer: JWT_ISSUER }
  );

  const refreshToken = jwt.sign(
    { userId: user.id },
    config.jwt.refreshSecret,
    { expiresIn: config.jwt.refreshExpiresIn, issuer: JWT_ISSUER }
  );

  const decoded = jwt.decode(refreshToken) as { exp?: number } | null;
  if (decoded?.exp === undefined) {
    throw new Error("Failed to decode refresh token expiry");
  }
  const expiresAt = new Date(decoded.exp * 1000);
  const tokenHash = hashRefreshToken(refreshToken);

  await RefreshToken.create({
    tokenHash,
    userId: user.id,
    expiresAt
  });

  return { accessToken, refreshToken };
};

export const login = async (
  email: string,
  password: string
): Promise<{ user: IUserDocument; accessToken: string; refreshToken: string }> => {
  const normalizedEmail = email.toLowerCase().trim();
  const user = await User.findOne({ email: normalizedEmail });

  if (!user) {
    throw new UnauthorizedError("Invalid credentials");
  }

  if (user.isActive === false) {
    throw new UnauthorizedError("Account deactivated");
  }

  const valid = await verifyPassword(user.passwordHash, password);
  if (!valid) {
    throw new UnauthorizedError("Invalid credentials");
  }

  user.lastLoginAt = new Date();
  await user.save();

  const tokens = await generateTokenPair(user);
  return { user, ...tokens };
};

export const refreshAccessToken = async (
  rawRefreshToken: string
): Promise<{ accessToken: string; refreshToken: string }> => {
  try {
    jwt.verify(rawRefreshToken, config.jwt.refreshSecret, {
      issuer: JWT_ISSUER
    });
  } catch {
    throw new UnauthorizedError("Invalid refresh token");
  }

  const tokenHash = hashRefreshToken(rawRefreshToken);
  const record = await RefreshToken.findOne({ tokenHash });

  if (!record || record.isRevoked) {
    throw new UnauthorizedError("Refresh token revoked");
  }

  if (record.expiresAt <= new Date()) {
    throw new UnauthorizedError("Refresh token expired");
  }

  const user = await User.findById(record.userId);
  if (!user) {
    throw new UnauthorizedError("Invalid refresh token");
  }

  if (user.isActive === false) {
    throw new UnauthorizedError("Account deactivated");
  }

  record.isRevoked = true;
  await record.save();

  return generateTokenPair(user);
};

export const logout = async (rawRefreshToken: string): Promise<void> => {
  const tokenHash = hashRefreshToken(rawRefreshToken);
  const record = await RefreshToken.findOne({ tokenHash });
  if (record) {
    record.isRevoked = true;
    await record.save();
  }
};

export const logoutAll = async (userId: string): Promise<void> => {
  await RefreshToken.updateMany({ userId }, { $set: { isRevoked: true } });
};

export const requestPasswordReset = async (email: string): Promise<void> => {
  const normalizedEmail = email.toLowerCase().trim();
  const user = await User.findOne({ email: normalizedEmail });
  // Always return success to prevent email enumeration
  if (!user || !user.isActive) {
    return;
  }

  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const expires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

  user.passwordResetToken = tokenHash;
  user.passwordResetExpires = expires;
  await user.save();

  const frontendOrigin = config.cors.allowedOrigins[0] ?? "http://localhost:5173";
  const resetUrl = `${frontendOrigin}/reset-password?token=${rawToken}`;
  await sendEmail({
    to: user.email,
    subject: "SGCF — Réinitialisation de mot de passe",
    html: `<p>Bonjour ${user.name},</p><p>Cliquez sur le lien suivant pour réinitialiser votre mot de passe (valable 1 heure) :</p><p><a href="${resetUrl}">${resetUrl}</a></p><p>Si vous n'avez pas demandé cette réinitialisation, ignorez cet email.</p>`
  });
};

export const resetPassword = async (rawToken: string, newPassword: string): Promise<void> => {
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const user = await User.findOne({
    passwordResetToken: tokenHash,
    passwordResetExpires: { $gt: new Date() }
  });

  if (!user) {
    throw new BadRequestError("Token invalide ou expiré");
  }

  user.passwordHash = await hashPassword(newPassword);
  user.passwordResetToken = null;
  user.passwordResetExpires = null;
  await user.save();

  // Revoke all refresh tokens for security
  await RefreshToken.updateMany({ userId: user._id }, { $set: { isRevoked: true } });
};
