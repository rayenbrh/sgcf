import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";

import { config } from "../config/env";
import { auditLog } from "../middleware/audit.middleware";
import { requireAuth } from "../middleware/auth.middleware";
import { validate } from "../middleware/validate.middleware";
import { Notification } from "../models/Notification";
import * as authService from "../services/auth.service";
import * as userService from "../services/user.service";
import { asyncHandler } from "../utils/asyncHandler";
import { UnauthorizedError } from "../utils/errors";
import { sendNoContent, sendSuccess } from "../utils/response";

const REFRESH_COOKIE = "refreshToken";

const refreshCookieOptions = {
  httpOnly: true,
  secure: config.isProd,
  sameSite: "strict" as const,
  maxAge: 30 * 24 * 60 * 60 * 1000,
  path: "/"
};

const readRefreshToken = (req: {
  cookies?: Record<string, string | undefined>;
  body: { refreshToken?: unknown };
}): string | undefined => {
  const fromCookie = req.cookies?.refreshToken;
  if (typeof fromCookie === "string" && fromCookie.length > 0) {
    return fromCookie;
  }
  const fromBody = req.body?.refreshToken;
  if (typeof fromBody === "string" && fromBody.length > 0) {
    return fromBody;
  }
  return undefined;
};

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

const patchMeSchema = z.object({
  name: z.string().min(2).max(100).optional()
});

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1),
    newPassword: z.string().min(8),
    confirmPassword: z.string().min(8)
  })
  .refine((data) => data.confirmPassword === data.newPassword, {
    message: "Passwords do not match"
  });

const forgotPasswordSchema = z.object({
  email: z.string().email()
});

const resetPasswordSchema = z
  .object({
    token: z.string().min(1),
    newPassword: z.string().min(8),
    confirmPassword: z.string().min(8)
  })
  .refine((data) => data.confirmPassword === data.newPassword, {
    message: "Passwords do not match"
  });

export const authRouter = Router();

authRouter.post(
  "/login",
  validate(loginSchema),
  auditLog("user.login", "auth"),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body as z.infer<typeof loginSchema>;
    const { user, accessToken, refreshToken } = await authService.login(email, password);

    res.cookie(REFRESH_COOKIE, refreshToken, refreshCookieOptions);

    res.locals.auditUserId = user.id;
    res.locals.auditUserEmail = user.email;
    res.locals.auditUserRole = user.role;
    res.locals.resourceId = user.id;

    sendSuccess(res, {
      user,
      accessToken
    });
  })
);

authRouter.post(
  "/refresh",
  asyncHandler(async (req, res) => {
    const token = readRefreshToken(req);
    if (!token) {
      throw new UnauthorizedError("No refresh token");
    }

    const { accessToken, refreshToken } = await authService.refreshAccessToken(token);

    res.cookie(REFRESH_COOKIE, refreshToken, refreshCookieOptions);

    sendSuccess(res, { accessToken });
  })
);

authRouter.post(
  "/logout",
  requireAuth,
  auditLog("user.logout", "auth"),
  asyncHandler(async (req, res) => {
    const token = readRefreshToken(req);
    if (token) {
      await authService.logout(token);
    }

    res.clearCookie(REFRESH_COOKIE, {
      httpOnly: true,
      secure: config.isProd,
      sameSite: "strict",
      path: "/"
    });

    sendNoContent(res);
  })
);

authRouter.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await userService.getUserById(req.user!.userId);
    const unreadNotifications = await Notification.countDocuments({
      userId: new mongoose.Types.ObjectId(req.user!.userId),
      isRead: false
    });
    sendSuccess(res, { user, unreadNotifications });
  })
);

authRouter.patch(
  "/me",
  requireAuth,
  validate(patchMeSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof patchMeSchema>;
    const user = await userService.updateOwnProfile(req.user!.userId, body);
    sendSuccess(res, user);
  })
);

authRouter.post(
  "/forgot-password",
  validate(forgotPasswordSchema),
  asyncHandler(async (req, res) => {
    const { email } = req.body as z.infer<typeof forgotPasswordSchema>;
    await authService.requestPasswordReset(email);
    // Always return 200 to prevent email enumeration
    sendNoContent(res);
  })
);

authRouter.post(
  "/reset-password",
  validate(resetPasswordSchema),
  asyncHandler(async (req, res) => {
    const { token, newPassword } = req.body as z.infer<typeof resetPasswordSchema>;
    await authService.resetPassword(token, newPassword);
    sendNoContent(res);
  })
);

authRouter.post(
  "/change-password",
  requireAuth,
  validate(changePasswordSchema),
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body as z.infer<typeof changePasswordSchema>;
    await userService.changePassword(req.user!.userId, currentPassword, newPassword);

    res.clearCookie(REFRESH_COOKIE, {
      httpOnly: true,
      secure: config.isProd,
      sameSite: "strict",
      path: "/"
    });

    sendNoContent(res);
  })
);
