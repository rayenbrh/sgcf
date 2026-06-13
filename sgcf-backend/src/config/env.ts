import dotenv from "dotenv";
import path from "node:path";

dotenv.config();

const get = (key: string, fallback?: string): string => {
  const value = process.env[key];
  if (value !== undefined && value !== "") {
    return value;
  }
  if (fallback !== undefined) {
    return fallback;
  }
  throw new Error(`Missing required env var: ${key}`);
};

const parseNumber = (value: string, key: string): number => {
  const parsed = Number(value);
  if (Number.isNaN(parsed)) {
    throw new Error(`Invalid number for env var: ${key}`);
  }
  return parsed;
};

export const config = Object.freeze({
  env: get("NODE_ENV", "development"),
  port: parseNumber(get("PORT", "5000"), "PORT"),
  mongodb: {
    uri: get("MONGODB_URI")
  },
  jwt: {
    secret: get("JWT_SECRET"),
    expiresIn: get("JWT_EXPIRES_IN", "7d"),
    refreshSecret: get("JWT_REFRESH_SECRET"),
    refreshExpiresIn: get("JWT_REFRESH_EXPIRES_IN", "30d")
  },
  upload: {
    dir: path.resolve(get("UPLOAD_DIR", "./uploads")),
    maxFileSizeMb: parseNumber(get("MAX_FILE_SIZE_MB", "50"), "MAX_FILE_SIZE_MB")
  },
  ai: {
    provider: get("AI_PROVIDER", "anthropic"),
    anthropicKey: get("ANTHROPIC_API_KEY", ""),
    openaiKey: get("OPENAI_API_KEY", ""),
    mistralKey: get("MISTRAL_API_KEY", ""),
    openrouterKey: get("OPENROUTER_API_KEY", ""),
    modelAnthropic: get("AI_MODEL_ANTHROPIC", "claude-sonnet-4-20250514"),
    modelOpenai: get("AI_MODEL_OPENAI", "gpt-4o"),
    modelMistral: get("AI_MODEL_MISTRAL", "mistral-large-latest"),
    modelOpenrouter: get("AI_MODEL_OPENROUTER", "mistralai/mistral-7b-instruct:free"),
    maxTokens: parseNumber(get("AI_MAX_TOKENS", "4096"), "AI_MAX_TOKENS")
  },
  latex: {
    engine: get("LATEX_ENGINE", "none")
  },
  smtp: {
    host: get("SMTP_HOST", ""),
    port: parseNumber(get("SMTP_PORT", "587"), "SMTP_PORT"),
    user: get("SMTP_USER", ""),
    pass: get("SMTP_PASS", ""),
    from: get("SMTP_FROM", "noreply@sgcf.com")
  },
  rateLimit: {
    windowMs: parseNumber(get("RATE_LIMIT_WINDOW_MS", "900000"), "RATE_LIMIT_WINDOW_MS"),
    max: parseNumber(get("RATE_LIMIT_MAX", "100"), "RATE_LIMIT_MAX")
  },
  cors: {
    allowedOrigins: get("ALLOWED_ORIGINS", "http://localhost:5173,http://localhost:3000")
      .split(",")
      .map((origin: string) => origin.trim())
      .filter((origin: string) => origin.length > 0)
  },
  log: {
    level: get("LOG_LEVEL", "info")
  },
  isDev: get("NODE_ENV", "development") === "development",
  isProd: get("NODE_ENV", "development") === "production"
});
