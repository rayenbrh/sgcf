import { Server } from "node:http";

import { app } from "./app";
import { config } from "./config/env";
import { connectDB, disconnectDB } from "./config/database";
import { verifyEmailTransport } from "./services/email.service";
import { logger } from "./utils/logger";
import { schedulerInstance } from "./utils/schedulerInstance";

let server: Server | null = null;

const gracefulShutdown = async (): Promise<void> => {
  logger.info("Shutting down gracefully...");

  schedulerInstance.stop();

  if (server) {
    await new Promise<void>((resolve, reject) => {
      server?.close((error?: Error) => {
        if (error) {
          reject(error);
          return;
        }
        resolve();
      });
    });
  }

  await disconnectDB();
  process.exit(0);
};

const bootstrap = async (): Promise<void> => {
  await connectDB();
  await verifyEmailTransport();
  schedulerInstance.start();
  server = app.listen(config.port, () => {
    logger.info(`Server running on port ${config.port}`);
  });
};

process.on("SIGTERM", () => {
  void gracefulShutdown();
});

process.on("SIGINT", () => {
  void gracefulShutdown();
});

process.on("uncaughtException", (err: Error) => {
  logger.error("Uncaught exception", { message: err.message, stack: err.stack });
  process.exit(1);
});

process.on("unhandledRejection", (reason: unknown) => {
  logger.error("Unhandled rejection", { reason });
  process.exit(1);
});

void bootstrap();
