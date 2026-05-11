import "express-async-errors";

import cookieParser from "cookie-parser";
import cors from "cors";
import express, { Express } from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import morgan from "morgan";

import { config } from "./config/env";
import { errorHandler, notFoundHandler } from "./middleware/error.middleware";
import { jsonBodyErrorHandler } from "./middleware/jsonBody.middleware";
import { authRouter } from "./routes/auth.routes";
import { aiStudioRouter } from "./routes/aiStudio.routes";
import { calendarRouter } from "./routes/calendar.routes";
import { clientsRouter } from "./routes/clients.routes";
import companyTypesRouter from "./routes/companyTypes.routes";
import { companiesRouter } from "./routes/companies.routes";
import { documentsRouter } from "./routes/documents.routes";
import { dueItemsRouter } from "./routes/dueItems.routes";
import { adminRouter } from "./routes/admin.routes";
import { auditRouter } from "./routes/audit.routes";
import { dashboardRouter } from "./routes/dashboard.routes";
import { healthRouter } from "./routes/health.routes";
import { notificationsRouter } from "./routes/notifications.routes";
import { invoicesRouter } from "./routes/invoices.routes";
import { paymentsRouter } from "./routes/payments.routes";
import { tasksRouter } from "./routes/tasks.routes";
import { usersRouter } from "./routes/users.routes";
import { logger } from "./utils/logger";
import { sendError } from "./utils/response";

const createApp = (): Express => {
  const app = express();

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          scriptSrc: ["'self'"],
          imgSrc: ["'self'", "data:"],
          connectSrc: ["'self'"],
          fontSrc: ["'self'"],
          objectSrc: ["'none'"],
          upgradeInsecureRequests: []
        }
      }
    })
  );

  app.use(
    cors({
      origin: config.cors.allowedOrigins,
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization"]
    })
  );

  app.use(express.json({ limit: "10mb" }));
  app.use(express.urlencoded({ extended: true, limit: "10mb" }));
  app.use(jsonBodyErrorHandler);
  app.use(cookieParser());

  if (config.isDev) {
    app.use(
      morgan("combined", {
        stream: {
          write: (message: string): void => {
            logger.http(message.trim());
          }
        }
      })
    );
  }

  const limiter = rateLimit({
    windowMs: config.rateLimit.windowMs,
    max: config.rateLimit.max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      sendError(res, "Too many requests", 429);
    }
  });

  app.use("/api", limiter);

  app.use("/api", healthRouter);
  app.use("/api/auth", authRouter);
  app.use("/api/users", usersRouter);
  app.use("/api/company-types", companyTypesRouter);
  app.use("/api/clients", clientsRouter);
  app.use("/api/companies", companiesRouter);
  app.use("/api/due-items", dueItemsRouter);
  app.use("/api/invoices", invoicesRouter);
  app.use("/api/payments", paymentsRouter);
  app.use("/api/documents", documentsRouter);
  app.use("/api/tasks", tasksRouter);
  app.use("/api/calendar", calendarRouter);
  app.use("/api/ai-studio", aiStudioRouter);
  app.use("/api/audit", auditRouter);
  app.use("/api/dashboard", dashboardRouter);
  app.use("/api/admin", adminRouter);
  app.use("/api/notifications", notificationsRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};

const app = createApp();

export { app, createApp };
