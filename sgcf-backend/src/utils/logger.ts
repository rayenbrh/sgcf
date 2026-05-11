import fs from "node:fs";
import path from "node:path";
import { createLogger, format, transports } from "winston";

import { config } from "../config/env";

const { combine, colorize, timestamp, errors, printf, json } = format;

if (config.isProd) {
  const logsDir = path.resolve("logs");
  if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir, { recursive: true });
  }
}

const devFormat = combine(
  colorize(),
  timestamp({ format: "HH:mm:ss" }),
  errors({ stack: true }),
  printf(({ timestamp: ts, level, message, ...meta }) => {
    const hasMeta = Object.keys(meta).length > 0;
    return `${String(ts)} [${level}]: ${String(message)}${hasMeta ? ` ${JSON.stringify(meta)}` : ""}`;
  })
);

const prodFormat = combine(timestamp(), errors({ stack: true }), json());

export const logger = createLogger({
  level: config.log.level,
  format: config.isProd ? prodFormat : devFormat,
  transports: [
    new transports.Console(),
    ...(config.isProd ? [new transports.File({ filename: "logs/error.log", level: "error" })] : []),
    ...(config.isProd ? [new transports.File({ filename: "logs/combined.log" })] : [])
  ]
});
