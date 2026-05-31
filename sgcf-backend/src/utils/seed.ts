/**
 * Jeu de données réaliste — Cabinet SGCF (Tunisie).
 * Idempotent : relancer sans erreur si les données existent déjà.
 * Usage : `npm run seed` | `npm run seed:fresh` (réinitialise la base)
 */
import "../config/env";

import mongoose from "mongoose";

import { connectDB, disconnectDB } from "../config/database";
import { AIRequest } from "../models/AIRequest";
import { Client } from "../models/Client";
import { Company } from "../models/Company";
import { Invoice } from "../models/Invoice";
import { CompanyType } from "../models/CompanyType";
import { Document as DocModel, type IDocumentDocument } from "../models/Document";
import { DueItem } from "../models/DueItem";
import { Task } from "../models/Task";
import { IUserDocument, User } from "../models/User";
import * as companyService from "../services/company.service";
import * as documentService from "../services/document.service";
import * as invoiceService from "../services/invoice.service";
import * as taskService from "../services/task.service";
import { hashPassword } from "../services/auth.service";
import type { IMonthlyAmount, IPricingOverride, JwtPayload } from "../types";
import { logger } from "./logger";
import { runVolumeSeed } from "./seedVolume";
import { runEnrichmentSeed } from "./seedEnrichment";
import { runClientDocumentsSeed } from "./seedClientDocuments";
import { runExtraTasksSeed } from "./seedExtraTasks";

const FRESH = process.argv.includes("--fresh");

const SGCF_SEED_INVOICE_NOTES = "sgcf-seed-demo";

function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

function endOfMonthDate(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);
}

const DEFAULT_FOLDER_NAMES = ["Comptabilité", "Déclarations", "Bilans", "Contrats", "Correspondance"] as const;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Si createDefaultFolders a échoué à la création de société (ex. Mongo sans replica set), on recrée les dossiers racine. */
async function ensureDefaultFoldersForCompany(
  companyId: mongoose.Types.ObjectId,
  clientId: mongoose.Types.ObjectId,
  uploadedBy: mongoose.Types.ObjectId
): Promise<void> {
  for (const name of DEFAULT_FOLDER_NAMES) {
    const exists = await DocModel.findOne({
      companyId,
      parentId: null,
      type: "folder",
      name: { $regex: new RegExp(`^${escapeRegex(name)}$`, "i") }
    });
    if (!exists) {
      await DocModel.create({
        name,
        type: "folder",
        companyId,
        clientId,
        parentId: null,
        uploadedBy
      });
      logger.info(`✓ Default folder "${name}" created for company ${String(companyId)}`);
    }
  }
}

function adminJwt(user: IUserDocument): JwtPayload {
  return {
    userId: String(user._id),
    role: "admin",
    email: user.email
  };
}

async function ensureUser(
  data: {
    name: string;
    email: string;
    password: string;
    role: "admin" | "manager" | "employee" | "client";
    clientId?: mongoose.Types.ObjectId | null;
  },
  label: string
): Promise<IUserDocument> {
  const email = data.email.toLowerCase();
  const existing = await User.findOne({ email });
  if (existing) {
    logger.info(`✓ User ${email} already exists (${label})`);
    return existing;
  }
  const passwordHash = await hashPassword(data.password);
  const doc = await User.create({
    name: data.name,
    email,
    passwordHash,
    role: data.role,
    clientId: data.clientId ?? null
  });
  logger.info(`✓ User ${email} created (${label})`);
  return doc;
}

async function ensureCompanyType(
  admin: IUserDocument,
  name: string,
  declarationAmount: number,
  balanceAmount: number,
  description: string
): Promise<mongoose.Types.ObjectId> {
  const existing = await CompanyType.findOne({ name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") });
  if (existing) {
    logger.info(`✓ CompanyType ${name} already exists`);
    return existing._id as mongoose.Types.ObjectId;
  }
  const created = await CompanyType.create({
    name,
    description,
    fiscalCalendar: {
      declarationType: "monthly",
      declarationAmount,
      balanceType: "annual",
      balanceAmount
    },
    createdBy: admin._id as mongoose.Types.ObjectId
  });
  logger.info(`✓ CompanyType ${name} created`);
  return created._id as mongoose.Types.ObjectId;
}

async function ensureClient(
  admin: IUserDocument,
  data: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    address?: string;
    city?: string;
    postalCode?: string;
    notes?: string;
    portalEmail?: string;
  }
): Promise<{ client: InstanceType<typeof Client>; created: boolean }> {
  const email = data.email.toLowerCase();
  let doc = await Client.findOne({ email });
  if (doc) {
    logger.info(`✓ Client ${data.firstName} ${data.lastName} already exists`);
    return { client: doc, created: false };
  }
  let userId: mongoose.Types.ObjectId | null = null;
  if (data.portalEmail) {
    const u = await User.findOne({ email: data.portalEmail.toLowerCase() });
    if (u) {
      userId = u._id as mongoose.Types.ObjectId;
    }
  }
  doc = await Client.create({
    firstName: data.firstName,
    lastName: data.lastName,
    email,
    phone: data.phone,
    address: data.address,
    city: data.city,
    postalCode: data.postalCode,
    notes: data.notes,
    userId,
    createdBy: admin._id as mongoose.Types.ObjectId
  });
  if (data.portalEmail) {
    const portal = await User.findOne({ email: data.portalEmail.toLowerCase() });
    if (portal && !portal.clientId) {
      portal.clientId = doc._id as mongoose.Types.ObjectId;
      await portal.save();
    }
    if (portal && !doc.userId) {
      doc.userId = portal._id as mongoose.Types.ObjectId;
      await doc.save();
    }
  }
  logger.info(`✓ Client ${data.firstName} ${data.lastName} created`);
  return { client: doc, created: true };
}

async function run(): Promise<void> {
  await connectDB();

  if (FRESH) {
    await mongoose.connection.dropDatabase();
    logger.info("Database dropped for fresh seed");
  }

  let admin: IUserDocument | null = await User.findOne({ email: "admin@sgcf.com" });
  if (!admin) {
    admin = await ensureUser(
      {
        name: "Administrateur SGCF",
        email: "admin@sgcf.com",
        password: "Admin1234!",
        role: "admin"
      },
      "admin"
    );
  } else {
    logger.info("✓ admin@sgcf.com already exists");
  }

  const adminUser = admin as IUserDocument;
  const jwt = adminJwt(adminUser);

  const typeIds = {
    sarl: await ensureCompanyType(adminUser, "SARL", 200, 800, "Société à responsabilité limitée"),
    suarl: await ensureCompanyType(
      adminUser,
      "SUARL",
      150,
      600,
      "Société unipersonnelle à responsabilité limitée"
    ),
    sa: await ensureCompanyType(adminUser, "SA", 350, 1500, "Société anonyme"),
    ei: await ensureCompanyType(
      adminUser,
      "Entrepreneur Individuel",
      100,
      400,
      "Personne physique exerçant une activité commerciale"
    )
  };

  try {
    await ensureUser(
      { name: "Karim Mansouri", email: "karim@sgcf.com", password: "Manager1234!", role: "manager" },
      "manager"
    );
    await ensureUser(
      { name: "Sonia Trabelsi", email: "sonia@sgcf.com", password: "Manager1234!", role: "manager" },
      "manager"
    );
    await ensureUser(
      { name: "Mohamed Jouini", email: "mohamed@sgcf.com", password: "Employee1234!", role: "employee" },
      "employee"
    );
    await ensureUser(
      { name: "Amira Belhaj", email: "amira@sgcf.com", password: "Employee1234!", role: "employee" },
      "employee"
    );
    await ensureUser(
      { name: "Ahmed Ben Ali", email: "ahmed.client@sgcf.com", password: "Client1234!", role: "client" },
      "client portal"
    );
    await ensureUser(
      { name: "Fatma Gharbi", email: "fatma.client@sgcf.com", password: "Client1234!", role: "client" },
      "client portal"
    );
    await ensureUser(
      { name: "Nizar Bouaziz", email: "nizar.client@sgcf.com", password: "Client1234!", role: "client" },
      "client portal"
    );
  } catch (e) {
    logger.error("User seed section failed", { e });
  }

  const karim = await User.findOne({ email: "karim@sgcf.com" });
  const sonia = await User.findOne({ email: "sonia@sgcf.com" });
  const mohamed = await User.findOne({ email: "mohamed@sgcf.com" });
  const amira = await User.findOne({ email: "amira@sgcf.com" });

  let clientAhmed: InstanceType<typeof Client> | null = null;
  let clientFatma: InstanceType<typeof Client> | null = null;
  let clientNizar: InstanceType<typeof Client> | null = null;
  let clientLeila: InstanceType<typeof Client> | null = null;
  let clientRachid: InstanceType<typeof Client> | null = null;

  try {
    const r1 = await ensureClient(adminUser, {
      firstName: "Ahmed",
      lastName: "Ben Ali",
      email: "ahmed@benali-sarl.tn",
      phone: "+216 20 100 200",
      address: "15 Rue de la République",
      city: "Tunis",
      postalCode: "1000",
      portalEmail: "ahmed.client@sgcf.com"
    });
    clientAhmed = r1.client;

    const r2 = await ensureClient(adminUser, {
      firstName: "Fatma",
      lastName: "Gharbi",
      email: "fatma@gharbi-suarl.tn",
      phone: "+216 25 300 400",
      address: "8 Avenue Habib Bourguiba",
      city: "Sfax",
      postalCode: "3000",
      portalEmail: "fatma.client@sgcf.com"
    });
    clientFatma = r2.client;

    const r3 = await ensureClient(adminUser, {
      firstName: "Nizar",
      lastName: "Bouaziz",
      email: "nizar@bouaziz-trading.tn",
      phone: "+216 29 500 600",
      address: "42 Rue Ibn Khaldoun",
      city: "Sousse",
      postalCode: "4000",
      portalEmail: "nizar.client@sgcf.com"
    });
    clientNizar = r3.client;

    const r4 = await ensureClient(adminUser, {
      firstName: "Leila",
      lastName: "Hamdi",
      email: "leila@hamdi-conseil.tn",
      phone: "+216 22 700 800",
      address: "3 Rue du Lac Malären",
      city: "Les Berges du Lac",
      postalCode: "1053",
      notes: "Cliente prioritaire - bilan trimestriel"
    });
    clientLeila = r4.client;

    const r5 = await ensureClient(adminUser, {
      firstName: "Rachid",
      lastName: "Sassi",
      email: "rachid@sassi-industrie.tn",
      phone: "+216 98 900 100",
      address: "Zone Industrielle Charguia 2",
      city: "Tunis",
      postalCode: "2035"
    });
    clientRachid = r5.client;
  } catch (e) {
    logger.error("Client seed section failed", { e });
  }

  const companyDefs: Array<{
    name: string;
    taxId: string;
    client: InstanceType<typeof Client> | null;
    typeId: mongoose.Types.ObjectId;
    pricing: IPricingOverride;
  }> = [
    {
      name: "Ben Ali Commerce SARL",
      taxId: "1234567/A/M/000",
      client: clientAhmed,
      typeId: typeIds.sarl,
      pricing: { mode: "default" }
    },
    {
      name: "Ben Ali Import-Export SUARL",
      taxId: "7654321/B/M/000",
      client: clientAhmed,
      typeId: typeIds.suarl,
      pricing: { mode: "fixed", fixedMonthlyAmount: 180, fixedAnnualAmount: 700 }
    },
    {
      name: "Gharbi Consulting SUARL",
      taxId: "9876543/C/M/000",
      client: clientFatma,
      typeId: typeIds.suarl,
      pricing: { mode: "default" }
    },
    {
      name: "Bouaziz Trading SA",
      taxId: "3456789/D/M/000",
      client: clientNizar,
      typeId: typeIds.sa,
      pricing: { mode: "fixed", fixedMonthlyAmount: 400, fixedAnnualAmount: 1800 }
    },
    {
      name: "Hamdi Conseil SARL",
      taxId: "5678901/E/M/000",
      client: clientLeila,
      typeId: typeIds.sarl,
      pricing: {
        mode: "custom",
        fixedAnnualAmount: 1000,
        customMonthlyAmounts: Array.from({ length: 12 }, (_, i) => {
          const month = (i + 1) as IMonthlyAmount["month"];
          return { month, amount: i < 6 ? 250 : 300 };
        })
      }
    },
    {
      name: "Sassi Industrie SA",
      taxId: "2345678/F/M/000",
      client: clientRachid,
      typeId: typeIds.sa,
      pricing: { mode: "default" }
    },
    {
      name: "Sassi Immobilier SARL",
      taxId: "8901234/G/M/000",
      client: clientRachid,
      typeId: typeIds.sarl,
      pricing: { mode: "default" }
    }
  ];

  try {
    for (const c of companyDefs) {
      if (!c.client) {
        continue;
      }
      const exists = await Company.findOne({ clientId: c.client._id, name: c.name.trim() });
      if (exists) {
        logger.info(`✓ Company "${c.name}" already exists`);
        continue;
      }
      const { generatedDueItems } = await companyService.createCompany(
        {
          name: c.name,
          taxId: c.taxId,
          clientId: String(c.client._id),
          typeId: String(c.typeId),
          pricingOverride: c.pricing
        },
        String(adminUser._id)
      );
      logger.info(`✓ Company "${c.name}" created → ${generatedDueItems} due items, default folders`);
    }
  } catch (e) {
    logger.error("Company seed section failed", { e });
  }

  try {
    const now = new Date();
    const startYear = new Date(now.getFullYear(), 0, 1);
    await DueItem.updateMany(
      { dueDate: { $lt: startYear }, status: "pending" },
      { $set: { status: "overdue" } }
    );

    const pendingFuture = await DueItem.find({ status: "pending", dueDate: { $gt: now } })
      .limit(10)
      .select("_id");
    const forReady = pendingFuture.slice(0, 3);
    for (const d of forReady) {
      await DueItem.findByIdAndUpdate(d._id, { $set: { status: "ready" } });
    }

    const overdueCount = await DueItem.countDocuments({ status: "overdue" });
    const readyCount = await DueItem.countDocuments({ status: "ready" });
    logger.info(`✓ DueItems tuned (overdue: ${overdueCount}, ready: ${readyCount})`);
  } catch (e) {
    logger.error("DueItem update section failed", { e });
  }

  try {
    const invoicesAlreadySeeded = await Invoice.findOne({ notes: SGCF_SEED_INVOICE_NOTES }).lean();
    if (invoicesAlreadySeeded) {
      logger.info("✓ Invoice demo batch already seeded — skip");
    } else {
    const benAli = await Company.findOne({ name: "Ben Ali Commerce SARL" });
    const gharbi = await Company.findOne({ name: "Gharbi Consulting SUARL" });
    const bouaziz = await Company.findOne({ name: "Bouaziz Trading SA" });

    if (benAli) {
      const items = await DueItem.find({
        companyId: benAli._id,
        type: "declaration",
        status: "pending"
      })
        .limit(4)
        .select("_id");
      for (const it of items.slice(0, 2)) {
        await DueItem.findByIdAndUpdate(it._id, { $set: { status: "ready" } });
      }
    }
    if (gharbi) {
      const one = await DueItem.findOne({ companyId: gharbi._id, type: "declaration", status: "pending" });
      if (one) {
        await DueItem.findByIdAndUpdate(one._id, { $set: { status: "ready" } });
      }
    }
    if (bouaziz) {
      const dec = await DueItem.findOne({ companyId: bouaziz._id, type: "declaration", status: "pending" });
      const bal = await DueItem.findOne({ companyId: bouaziz._id, type: "balance", status: "pending" });
      if (dec) {
        await DueItem.findByIdAndUpdate(dec._id, { $set: { status: "ready" } });
      }
      if (bal) {
        await DueItem.findByIdAndUpdate(bal._id, { $set: { status: "ready" } });
      }
    }

    if (benAli) {
      const readyBen = await DueItem.find({ companyId: benAli._id, status: "ready" }).limit(2);
      const ids = readyBen.map((d) => String(d._id));
      if (ids.length >= 2) {
        const inv = await invoiceService.createInvoice(
          { dueItemIds: ids, taxRate: 19, notes: SGCF_SEED_INVOICE_NOTES },
          String(adminUser._id),
          jwt
        );
        await invoiceService.sendInvoice(String(inv._id), String(adminUser._id));
        const paid = await invoiceService.getInvoiceById(String(inv._id), jwt);
        await invoiceService.recordPayment(
          String(inv._id),
          { amount: paid.total, method: "bank_transfer" },
          String(adminUser._id),
          jwt
        );
        logger.info(`✓ Invoice ${inv.invoiceNumber} created (paid)`);
      }
    }

    if (gharbi) {
      const r = await DueItem.findOne({ companyId: gharbi._id, status: "ready" });
      if (r) {
        const inv = await invoiceService.createInvoice(
          { dueItemIds: [String(r._id)], taxRate: 19, notes: SGCF_SEED_INVOICE_NOTES },
          String(adminUser._id),
          jwt
        );
        await invoiceService.sendInvoice(String(inv._id), String(adminUser._id));
        logger.info(`✓ Invoice ${inv.invoiceNumber} created (sent)`);
      }
    }

    if (bouaziz) {
      const readyList = await DueItem.find({ companyId: bouaziz._id, status: "ready" }).limit(2);
      const ids = readyList.map((x) => String(x._id));
      if (ids.length >= 1) {
        const inv = await invoiceService.createInvoice(
          { dueItemIds: ids, taxRate: 19, notes: SGCF_SEED_INVOICE_NOTES },
          String(adminUser._id),
          jwt
        );
        logger.info(`✓ Invoice ${inv.invoiceNumber} created (draft)`);
      }
    }
    }
  } catch (e) {
    logger.error("Invoice seed section failed", { e });
  }

  try {
    const benAli = await Company.findOne({ name: "Ben Ali Commerce SARL" });
    if (benAli && benAli.clientId) {
      await ensureDefaultFoldersForCompany(
        benAli._id as mongoose.Types.ObjectId,
        benAli.clientId as mongoose.Types.ObjectId,
        adminUser._id as mongoose.Types.ObjectId
      );
      const clientId = String(benAli.clientId);
      const companyId = String(benAli._id);
      const decl = await DocModel.findOne({
        companyId: benAli._id,
        parentId: null,
        type: "folder",
        name: { $regex: /^déclarations$/i }
      });
      const bilans = await DocModel.findOne({
        companyId: benAli._id,
        parentId: null,
        type: "folder",
        name: { $regex: /^bilans$/i }
      });
      const contrats = await DocModel.findOne({
        companyId: benAli._id,
        parentId: null,
        type: "folder",
        name: { $regex: /^contrats$/i }
      });

      let folder2024: IDocumentDocument | null = decl
        ? await DocModel.findOne({
            companyId: benAli._id,
            parentId: decl._id,
            type: "folder",
            name: { $regex: /^2024$/ }
          })
        : null;
      if (decl && !folder2024) {
        folder2024 = await documentService.createFolder(
          { name: "2024", companyId, parentId: String(decl._id) },
          jwt
        );
        logger.info('✓ Folder "2024" under Déclarations');
      }
      let folder2025: IDocumentDocument | null = decl
        ? await DocModel.findOne({
            companyId: benAli._id,
            parentId: decl._id,
            type: "folder",
            name: { $regex: /^2025$/ }
          })
        : null;
      if (decl && !folder2025) {
        folder2025 = await documentService.createFolder(
          { name: "2025", companyId, parentId: String(decl._id) },
          jwt
        );
        logger.info('✓ Folder "2025" under Déclarations');
      }
      let bilanFolder2024: IDocumentDocument | null = bilans
        ? await DocModel.findOne({
            companyId: benAli._id,
            parentId: bilans._id,
            type: "folder",
            name: { $regex: /^bilan 2024$/i }
          })
        : null;
      if (bilans && !bilanFolder2024) {
        bilanFolder2024 = await documentService.createFolder(
          { name: "Bilan 2024", companyId, parentId: String(bilans._id) },
          jwt
        );
        logger.info('✓ Folder "Bilan 2024" under Bilans');
      }

      if (folder2025) {
        const existingNote = await DocModel.findOne({
          companyId: benAli._id,
          parentId: folder2025._id,
          name: "Note_comptable_2025.txt",
          type: "file"
        });
        if (!existingNote) {
          await documentService.uploadFile(
            {
              companyId,
              clientId,
              parentId: String(folder2025._id),
              originalName: "Note_comptable_2025.txt",
              mimeType: "text/plain",
              buffer: Buffer.from("sample"),
              fileSize: 6
            },
            jwt
          );
          logger.info('✓ File "Note_comptable_2025.txt" created');
        }
      }
      if (contrats) {
        const existingC = await DocModel.findOne({
          companyId: benAli._id,
          parentId: contrats._id,
          name: "Contrat_service.txt",
          type: "file"
        });
        if (!existingC) {
          await documentService.uploadFile(
            {
              companyId,
              clientId,
              parentId: String(contrats._id),
              originalName: "Contrat_service.txt",
              mimeType: "text/plain",
              buffer: Buffer.from("sample"),
              fileSize: 6
            },
            jwt
          );
          logger.info('✓ File "Contrat_service.txt" created');
        }
      }
    }
  } catch (e) {
    logger.error("Document seed section failed", { e });
  }

  const now = new Date();

  try {
    const benAliCo = await Company.findOne({ name: "Ben Ali Commerce SARL" });
    const gharbiCo = await Company.findOne({ name: "Gharbi Consulting SUARL" });
    const bouazizCo = await Company.findOne({ name: "Bouaziz Trading SA" });
    const hamdiCo = await Company.findOne({ name: "Hamdi Conseil SARL" });
    const sassiInd = await Company.findOne({ name: "Sassi Industrie SA" });

    const tasks: Array<{
      title: string;
      priority: "low" | "medium" | "high";
      status: "todo" | "in_progress" | "done";
      companyId?: string;
      dueDate?: Date;
      assignedTo?: string[];
      tags?: string[];
    }> = [
      {
        title: "Préparer déclaration TVA - Ben Ali Commerce",
        priority: "high",
        status: "in_progress",
        companyId: benAliCo ? String(benAliCo._id) : undefined,
        dueDate: endOfMonthDate(now),
        assignedTo: mohamed ? [String(mohamed._id)] : [],
        tags: ["tva", "urgent"]
      },
      {
        title: "Collecte pièces comptables Q1 - Gharbi",
        priority: "medium",
        status: "todo",
        companyId: gharbiCo ? String(gharbiCo._id) : undefined,
        dueDate: addDays(now, 15),
        assignedTo: amira ? [String(amira._id)] : [],
        tags: ["comptabilité", "q1"]
      },
      {
        title: "Bilan annuel 2024 - Bouaziz Trading",
        priority: "high",
        status: "todo",
        companyId: bouazizCo ? String(bouazizCo._id) : undefined,
        dueDate: addDays(now, 30),
        assignedTo:
          karim && mohamed ? [String(karim._id), String(mohamed._id)] : mohamed ? [String(mohamed._id)] : [],
        tags: ["bilan", "annuel"]
      },
      {
        title: "Révision contrat - Hamdi Conseil",
        priority: "low",
        status: "done",
        companyId: hamdiCo ? String(hamdiCo._id) : undefined,
        assignedTo: sonia ? [String(sonia._id)] : [],
        tags: ["contrat"]
      },
      {
        title: "Formation nouveau logiciel comptable",
        priority: "medium",
        status: "todo",
        dueDate: addDays(now, 7),
        assignedTo:
          mohamed && amira ? [String(mohamed._id), String(amira._id)] : mohamed ? [String(mohamed._id)] : [],
        tags: ["formation"]
      },
      {
        title: "Audit interne - Sassi Industrie",
        priority: "high",
        status: "in_progress",
        companyId: sassiInd ? String(sassiInd._id) : undefined,
        dueDate: addDays(now, 5),
        assignedTo: karim ? [String(karim._id)] : [],
        tags: ["audit"]
      }
    ];

    for (const t of tasks) {
      const dup = await Task.findOne({ title: t.title });
      if (dup) {
        logger.info(`✓ Task already exists: ${t.title}`);
        continue;
      }
      const created = await taskService.createTask(
        {
          title: t.title,
          priority: t.priority,
          companyId: t.companyId,
          dueDate: t.dueDate,
          assignedTo: t.assignedTo,
          tags: t.tags
        },
        jwt
      );
      if (t.status !== "todo") {
        await Task.findByIdAndUpdate(created._id, { $set: { status: t.status } });
      }
      logger.info(`✓ Task "${t.title}" created`);
    }
  } catch (e) {
    logger.error("Task seed section failed", { e });
  }

  try {
    const existsAi = await AIRequest.findOne({
      prompt: "Rapport financier Q1 2025 Ben Ali Commerce"
    });
    if (!existsAi) {
      const benAli = await Company.findOne({ name: "Ben Ali Commerce SARL" });
      await AIRequest.create({
        userId: adminUser._id as mongoose.Types.ObjectId,
        companyId: benAli?._id as mongoose.Types.ObjectId | undefined,
        documentType: "report",
        prompt: "Rapport financier Q1 2025 Ben Ali Commerce",
        status: "generated",
        provider: "anthropic",
        model: "claude-sonnet-4-20250514",
        tokensUsed: 1847,
        latexOutput: "\\documentclass{article}\\begin{document}SGCF\\end{document}"
      });
      logger.info("✓ AIRequest (generated) created");
    } else {
      logger.info("✓ AIRequest generated stub already exists");
    }

    const existsFail = await AIRequest.findOne({
      prompt: "Contrat prestation Gharbi Consulting"
    });
    if (!existsFail) {
      await AIRequest.create({
        userId: adminUser._id as mongoose.Types.ObjectId,
        documentType: "contract",
        prompt: "Contrat prestation Gharbi Consulting",
        status: "failed",
        provider: "anthropic",
        model: "claude-sonnet-4-20250514",
        errorMessage: "API key not configured in development"
      });
      logger.info("✓ AIRequest (failed) created");
    } else {
      logger.info("✓ AIRequest failed stub already exists");
    }
  } catch (e) {
    logger.error("AIRequest seed section failed", { e });
  }

  try {
    await runVolumeSeed(adminUser, typeIds, FRESH);
  } catch (e) {
    logger.error("Volume seed section failed", { e });
  }

  try {
    await runEnrichmentSeed(adminUser, FRESH);
  } catch (e) {
    logger.error("Enrichment seed section failed", { e });
  }

  try {
    await runClientDocumentsSeed(adminUser, FRESH);
  } catch (e) {
    logger.error("Client documents seed section failed", { e });
  }

  try {
    await runExtraTasksSeed(adminUser, FRESH);
  } catch (e) {
    logger.error("Extra tasks seed section failed", { e });
  }

  const summary = {
    types: await CompanyType.countDocuments(),
    users: await User.countDocuments(),
    clients: await Client.countDocuments(),
    companies: await Company.countDocuments(),
    dueItems: await DueItem.countDocuments(),
    invoices: await mongoose.model("Invoice").countDocuments(),
    payments: await mongoose.model("Payment").countDocuments(),
    documents: await DocModel.countDocuments(),
    tasks: await Task.countDocuments(),
    ai: await AIRequest.countDocuments(),
    notifications: await mongoose.model("Notification").countDocuments()
  };

  logger.info("══════════════════════════");
  logger.info("SEED COMPLETE");
  logger.info(`Company Types:  ${summary.types}`);
  logger.info(`Users:          ${summary.users}`);
  logger.info(`Clients:        ${summary.clients}`);
  logger.info(`Companies:      ${summary.companies}`);
  logger.info(`Due Items:      ${summary.dueItems}`);
  logger.info(`Invoices:       ${summary.invoices}`);
  logger.info(`Payments:       ${summary.payments}`);
  logger.info(`Documents:      ${summary.documents}`);
  logger.info(`Tasks:          ${summary.tasks}`);
  logger.info(`AI Requests:    ${summary.ai}`);
  logger.info(`Notifications:  ${summary.notifications}`);
  logger.info("══════════════════════════");

  await disconnectDB();
  process.exit(0);
}

void run().catch((err: unknown) => {
  logger.error("Seed fatal", { err });
  void disconnectDB().finally(() => process.exit(1));
});
