/**
 * Seed documents fictifs pour un échantillon de clients.
 * Usage : `npm run seed:documents` | `npm run seed:documents -- --force`
 */
import "../config/env";

import { connectDB, disconnectDB } from "../config/database";
import { User } from "../models/User";
import { logger } from "./logger";
import { runClientDocumentsSeed } from "./seedClientDocuments";

async function main(): Promise<void> {
  await connectDB();

  const force = process.argv.includes("--force");
  const admin = await User.findOne({ email: "admin@sgcf.com" });
  if (!admin) {
    logger.error("Admin introuvable — exécutez d'abord npm run seed");
    process.exit(1);
  }

  await runClientDocumentsSeed(admin, force);
  await disconnectDB();
  process.exit(0);
}

void main().catch((err: unknown) => {
  logger.error("seed:documents fatal", { err });
  void disconnectDB().finally(() => process.exit(1));
});
