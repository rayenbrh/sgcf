/**
 * Usage : `npm run seed:tasks` | `npm run seed:tasks -- --force`
 */
import "../config/env";

import { connectDB, disconnectDB } from "../config/database";
import { User } from "../models/User";
import { logger } from "./logger";
import { runExtraTasksSeed } from "./seedExtraTasks";

async function main(): Promise<void> {
  await connectDB();

  const force = process.argv.includes("--force");
  const admin = await User.findOne({ email: "admin@sgcf.com" });
  if (!admin) {
    logger.error("Admin introuvable — exécutez d'abord npm run seed");
    process.exit(1);
  }

  await runExtraTasksSeed(admin, force);
  await disconnectDB();
  process.exit(0);
}

void main().catch((err: unknown) => {
  logger.error("seed:tasks fatal", { err });
  void disconnectDB().finally(() => process.exit(1));
});
