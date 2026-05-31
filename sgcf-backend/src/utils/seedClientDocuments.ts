/**
 * Documents fictifs pour un échantillon de clients (dossiers + fichiers sur disque).
 * Idempotent via marqueur d'audit `sgcf-seed-client-docs-v1`.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import mongoose from "mongoose";

import { config } from "../config/env";
import { AuditLog } from "../models/AuditLog";
import { Client } from "../models/Client";
import { Company } from "../models/Company";
import { Document as DocModel, type IDocumentDocument } from "../models/Document";
import { IUserDocument } from "../models/User";
import * as documentService from "../services/document.service";
import type { JwtPayload } from "../types";
import { logger } from "./logger";

export const CLIENT_DOCS_MARKER = "sgcf-seed-client-docs-v1";

const ROOT_FOLDERS = ["Comptabilité", "Déclarations", "Bilans", "Contrats", "Correspondance"] as const;

/** Clients ciblés (email) — première société de chaque client reçoit un jeu complet. */
const TARGET_CLIENT_EMAILS = [
  "ahmed@benali-sarl.tn",
  "fatma@gharbi-suarl.tn",
  "nizar@bouaziz-trading.tn",
  "leila@hamdi-conseil.tn",
  "youssef@khelifi-tech.tn",
  "salma@mejri-design.tn",
  "ines@chakroun-pharma.tn",
  "omar@frikha-batiment.tn"
] as const;

type SeedFile = { name: string; mime: string; content: string };

const FILES_BY_ROOT: Record<(typeof ROOT_FOLDERS)[number], SeedFile[]> = {
  Comptabilité: [
    { name: "Grand_livre_2025.csv", mime: "text/csv", content: "date;compte;libelle;debit;credit\n2025-01-15;401;Fournisseur STEG;125,500;0\n" },
    { name: "Balance_generale_T1.pdf", mime: "application/pdf", content: "%PDF-1.4 dummy SGCF seed\n" },
    { name: "Journal_achats_janvier.xlsx", mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", content: "dummy xlsx seed" }
  ],
  Déclarations: [
    { name: "Recap_TVA_a_deposer.txt", mime: "text/plain", content: "Récapitulatif TVA — généré par seed SGCF\n" }
  ],
  Bilans: [
    { name: "Bilan_previsionnel_2025.pdf", mime: "application/pdf", content: "%PDF-1.4 bilan seed\n" },
    { name: "Note_presentation_bilan.docx", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", content: "dummy docx" }
  ],
  Contrats: [
    { name: "Contrat_prestation_comptable.pdf", mime: "application/pdf", content: "%PDF-1.4 contrat seed\n" },
    { name: "Avenant_honoraires_2025.pdf", mime: "application/pdf", content: "%PDF-1.4 avenant seed\n" }
  ],
  Correspondance: [
    { name: "Relance_pièces_12_03_2026.txt", mime: "text/plain", content: "Madame, Monsieur,\nMerci de nous transmettre les pièces manquantes.\nCabinet SGCF\n" },
    { name: "Accuse_reception_dossier.pdf", mime: "application/pdf", content: "%PDF-1.4 accuse seed\n" }
  ]
};

const FILES_BY_YEAR: Record<string, SeedFile[]> = {
  "2024": [
    { name: "Declaration_TVA_decembre_2024.pdf", mime: "application/pdf", content: "%PDF-1.4 tva 2024\n" },
    { name: "Quittance_teledeclaration_2024.pdf", mime: "application/pdf", content: "%PDF-1.4 quittance\n" }
  ],
  "2025": [
    { name: "Declaration_TVA_T4_2025.pdf", mime: "application/pdf", content: "%PDF-1.4 tva 2025\n" },
    { name: "Relevé_bancaire_trimestriel.pdf", mime: "application/pdf", content: "%PDF-1.4 releve\n" },
    { name: "Factures_fournisseurs_Q4.zip", mime: "application/zip", content: "PK dummy zip seed" }
  ],
  "2026": [
    { name: "Declaration_TVA_janvier_2026.pdf", mime: "application/pdf", content: "%PDF-1.4 tva 2026\n" },
    { name: "Feuille_saisie_janvier.xlsx", mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", content: "dummy saisie" }
  ]
};

function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function adminJwt(user: IUserDocument): JwtPayload {
  return { userId: String(user._id), role: "admin", email: user.email };
}

async function isClientDocsSeeded(): Promise<boolean> {
  return Boolean(await AuditLog.findOne({ action: "seed.clientDocs", resourceId: CLIENT_DOCS_MARKER }).lean());
}

async function markClientDocsSeeded(adminId: mongoose.Types.ObjectId): Promise<void> {
  await AuditLog.create({
    userId: adminId,
    action: "seed.clientDocs",
    resourceType: "system",
    resourceId: CLIENT_DOCS_MARKER,
    details: { at: new Date().toISOString() },
    ip: "127.0.0.1"
  });
}

async function findRootFolder(
  companyId: mongoose.Types.ObjectId,
  name: string
): Promise<IDocumentDocument | null> {
  return DocModel.findOne({
    companyId,
    parentId: null,
    type: "folder",
    name: { $regex: new RegExp(`^${escapeRegex(name)}$`, "i") }
  });
}

async function ensureFolder(
  jwt: JwtPayload,
  companyId: string,
  clientId: string,
  name: string,
  parentId: string | null
): Promise<IDocumentDocument> {
  const parentFilter = parentId ? new mongoose.Types.ObjectId(parentId) : null;
  const existing = await DocModel.findOne({
    companyId: new mongoose.Types.ObjectId(companyId),
    parentId: parentFilter,
    type: "folder",
    name: { $regex: new RegExp(`^${escapeRegex(name.trim())}$`, "i") }
  });
  if (existing) {
    return existing;
  }
  return documentService.createFolder({ name: name.trim(), companyId, parentId }, jwt);
}

async function ensureFile(
  jwt: JwtPayload,
  companyId: string,
  clientId: string,
  parentId: string,
  file: SeedFile,
  createdDaysAgo: number
): Promise<boolean> {
  const exists = await DocModel.findOne({
    companyId: new mongoose.Types.ObjectId(companyId),
    parentId: new mongoose.Types.ObjectId(parentId),
    type: "file",
    name: file.name
  });
  if (exists) {
    return false;
  }

  const buffer = Buffer.from(file.content, "utf8");
  const doc = await documentService.uploadFile(
    {
      companyId,
      clientId,
      parentId,
      originalName: file.name,
      mimeType: file.mime,
      buffer,
      fileSize: buffer.length
    },
    jwt
  );

  const ts = addDays(new Date(), -createdDaysAgo);
  await DocModel.findByIdAndUpdate(doc._id, { $set: { createdAt: ts, updatedAt: ts } });
  return true;
}

async function ensureRootFolders(
  adminId: mongoose.Types.ObjectId,
  companyId: mongoose.Types.ObjectId,
  clientId: mongoose.Types.ObjectId
): Promise<void> {
  for (const name of ROOT_FOLDERS) {
    const exists = await findRootFolder(companyId, name);
    if (!exists) {
      await DocModel.create({
        name,
        type: "folder",
        companyId,
        clientId,
        parentId: null,
        uploadedBy: adminId
      });
    }
  }
}

async function seedCompanyDocuments(
  admin: IUserDocument,
  company: InstanceType<typeof Company>,
  clientLabel: string,
  dayOffset: number
): Promise<number> {
  const jwt = adminJwt(admin);
  const companyId = String(company._id);
  const clientId = String(company.clientId);
  let created = 0;

  await ensureRootFolders(admin._id as mongoose.Types.ObjectId, company._id as mongoose.Types.ObjectId, company.clientId as mongoose.Types.ObjectId);

  for (const rootName of ROOT_FOLDERS) {
    const root = await findRootFolder(company._id as mongoose.Types.ObjectId, rootName);
    if (!root) {
      continue;
    }

    const rootId = String(root._id);

    if (rootName === "Déclarations") {
      for (const year of ["2024", "2025", "2026"] as const) {
        const yearFolder = await ensureFolder(jwt, companyId, clientId, year, rootId);
        const yearFiles = FILES_BY_YEAR[year] ?? [];
        for (let i = 0; i < yearFiles.length; i++) {
          const file = yearFiles[i]!;
          if (await ensureFile(jwt, companyId, clientId, String(yearFolder._id), file, dayOffset + i + 2)) {
            created++;
          }
        }
      }
      const declExtras = FILES_BY_ROOT.Déclarations;
      for (let i = 0; i < declExtras.length; i++) {
        const file = declExtras[i]!;
        if (await ensureFile(jwt, companyId, clientId, rootId, file, dayOffset + i)) {
          created++;
        }
      }
      continue;
    }

    if (rootName === "Bilans") {
      const bilanYear = await ensureFolder(jwt, companyId, clientId, "Bilan 2025", rootId);
      const bilanFile: SeedFile = {
        name: `Liasse_fiscale_${clientLabel.replace(/\s+/g, "_")}_2025.pdf`,
        mime: "application/pdf",
        content: `%PDF-1.4 liasse ${clientLabel}\n`
      };
      if (await ensureFile(jwt, companyId, clientId, String(bilanYear._id), bilanFile, dayOffset + 5)) {
        created++;
      }
    }

    const files = FILES_BY_ROOT[rootName];
    for (let i = 0; i < files.length; i++) {
      const file = files[i]!;
      if (await ensureFile(jwt, companyId, clientId, rootId, file, dayOffset + i + 1)) {
        created++;
      }
    }
  }

  return created;
}

export async function runClientDocumentsSeed(admin: IUserDocument, force = false): Promise<number> {
  if (!force && (await isClientDocsSeeded())) {
    logger.info("✓ Documents clients déjà seedés — skip (npm run seed:documents -- --force)");
    return 0;
  }

  await mkdir(config.upload.dir, { recursive: true });

  let totalCreated = 0;
  let clientsDone = 0;

  for (let idx = 0; idx < TARGET_CLIENT_EMAILS.length; idx++) {
    const email = TARGET_CLIENT_EMAILS[idx]!.toLowerCase();
    const client = await Client.findOne({ email });
    if (!client) {
      logger.warn(`[docs] Client ${email} introuvable — skip`);
      continue;
    }

    const company = await Company.findOne({ clientId: client._id }).sort({ createdAt: 1 });
    if (!company) {
      logger.warn(`[docs] Aucune société pour ${email} — skip`);
      continue;
    }

    const label = `${client.firstName} ${client.lastName}`;
    const count = await seedCompanyDocuments(admin, company, label, idx * 3 + 1);
    totalCreated += count;
    clientsDone++;
    logger.info(`✓ [docs] ${label} / ${company.name} — ${count} fichier(s) ajouté(s)`);
  }

  if (!force) {
    await markClientDocsSeeded(admin._id as mongoose.Types.ObjectId);
  }

  logger.info(`✓ [docs] Terminé — ${totalCreated} fichiers pour ${clientsDone} clients`);
  return totalCreated;
}

/** Écrit un fichier placeholder si upload service non utilisé (legacy seed). */
export async function writePlaceholderFile(relativePath: string, content: string): Promise<void> {
  const full = path.join(config.upload.dir, relativePath);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, content, "utf8");
}
