import mongoose from "mongoose";

import { config } from "./env";
import { logger } from "../utils/logger";

let listenersRegistered = false;

const registerConnectionListeners = (): void => {
  if (listenersRegistered) {
    return;
  }

  mongoose.connection.on("connected", () => {
    logger.info("MongoDB connected", { host: mongoose.connection.host });
  });

  mongoose.connection.on("disconnected", () => {
    logger.warn("MongoDB disconnected");
  });

  mongoose.connection.on("error", (err: unknown) => {
    logger.error("MongoDB connection error", { error: err });
  });

  listenersRegistered = true;
};

export const connectDB = async (): Promise<void> => {
  try {
    mongoose.set("strictQuery", true);
    registerConnectionListeners();

    await mongoose.connect(config.mongodb.uri, {
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown connection error";
    throw new Error(`Failed to connect to MongoDB: ${message}`);
  }
};

export const disconnectDB = async (): Promise<void> => {
  await mongoose.disconnect();
  logger.info("MongoDB disconnected gracefully");
};
