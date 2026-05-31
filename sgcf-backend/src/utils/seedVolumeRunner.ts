/**
 * Applique le seed volume sur une base existante (sans réinitialiser).
 * Usage : `npm run seed:volume`
 */
import "../config/env";

import { connectDB, disconnectDB } from "../config/database";
import { CompanyType } from "../models/CompanyType";
import { User } from "../models/User";
import { logger } from "./logger";
import { runVolumeSeed } from "./seedVolume";
import { runEnrichmentSeed } from "./seedEnrichment";

async function main(): Promise<void> {
  await connectDB();

  const admin = await User.findOne({ email: "admin@sgcf.com" });
  if (!admin) {
    logger.error("Admin introuvable — exécutez d'abord npm run seed");
    process.exit(1);
  }

  const types = await CompanyType.find({});
  const byName = (n: string) => types.find((t) => t.name.toLowerCase() === n.toLowerCase())?._id;

  const typeIds = {
    sarl: byName("SARL"),
    suarl: byName("SUARL"),
    sa: byName("SA"),
    ei: byName("Entrepreneur Individuel")
  };

  if (!typeIds.sarl || !typeIds.suarl || !typeIds.sa || !typeIds.ei) {
    logger.error("Types de société manquants — exécutez npm run seed");
    process.exit(1);
  }

  await runVolumeSeed(admin, typeIds as Record<string, import("mongoose").Types.ObjectId>, true);
  await runEnrichmentSeed(admin, true);
  await disconnectDB();
  process.exit(0);
}

void main().catch((err: unknown) => {
  logger.error("seed:volume fatal", { err });
  void disconnectDB().finally(() => process.exit(1));
});
