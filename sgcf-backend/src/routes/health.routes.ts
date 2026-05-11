import { Router } from "express";
import mongoose from "mongoose";

import { config } from "../config/env";
import { sendSuccess } from "../utils/response";

const healthRouter = Router();

healthRouter.get("/health", (_req, res) => {
  return sendSuccess(
    res,
    {
      status: "ok",
      environment: config.env,
      timestamp: new Date().toISOString(),
      database: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
      uptime: process.uptime()
    },
    "SGCF API is running"
  );
});

export { healthRouter };
