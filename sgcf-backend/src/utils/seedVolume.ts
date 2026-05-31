/**
 * Jeu de données volumineux — simule plusieurs mois d'utilisation réelle du cabinet SGCF.
 * Idempotent via marqueur d'audit `seed.volume` / `sgcf-seed-volume-v2`.
 */
import mongoose from "mongoose";

import { AIRequest } from "../models/AIRequest";
import { AuditLog } from "../models/AuditLog";
import { Client } from "../models/Client";
import { Company } from "../models/Company";
import { CompanyType } from "../models/CompanyType";
import { Document as DocModel } from "../models/Document";
import { DueItem, IDueItemDocument } from "../models/DueItem";
import { Invoice, IInvoiceDocument } from "../models/Invoice";
import { Notification } from "../models/Notification";
import { Payment } from "../models/Payment";
import { Task } from "../models/Task";
import { IUserDocument, User } from "../models/User";
import * as companyService from "../services/company.service";
import { generateInvoiceNumber } from "../services/invoice.service";
import type { IPricingOverride, JwtPayload, PaymentMethod } from "../types";
import { logger } from "./logger";

export const VOLUME_MARKER = "sgcf-seed-volume-v2";
const SEED_NOTES = "sgcf-seed-volume";

const DEFAULT_FOLDER_NAMES = ["Comptabilité", "Déclarations", "Bilans", "Contrats", "Correspondance"] as const;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function ensureDefaultFoldersAllCompanies(adminId: mongoose.Types.ObjectId): Promise<number> {
  let created = 0;
  const companies = await Company.find({});
  for (const company of companies) {
    if (!company.clientId) {
      continue;
    }
    for (const name of DEFAULT_FOLDER_NAMES) {
      const exists = await DocModel.findOne({
        companyId: company._id,
        parentId: null,
        type: "folder",
        name: { $regex: new RegExp(`^${escapeRegex(name)}$`, "i") }
      });
      if (!exists) {
        await DocModel.create({
          name,
          type: "folder",
          companyId: company._id,
          clientId: company.clientId,
          parentId: null,
          uploadedBy: adminId
        });
        created++;
      }
    }
  }
  return created;
}

const TUNISIAN_CITIES = [
  { city: "Tunis", postal: "1000" },
  { city: "La Marsa", postal: "2070" },
  { city: "Sfax", postal: "3000" },
  { city: "Sousse", postal: "4000" },
  { city: "Nabeul", postal: "8000" },
  { city: "Bizerte", postal: "7000" },
  { city: "Gabès", postal: "6000" },
  { city: "Monastir", postal: "5000" },
  { city: "Ariana", postal: "2080" },
  { city: "Gafsa", postal: "2100" }
] as const;

const EXTRA_CLIENTS: Array<{
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
  cityIdx: number;
  notes?: string;
}> = [
  { firstName: "Youssef", lastName: "Khelifi", email: "youssef@khelifi-tech.tn", phone: "+216 20 111 222", address: "12 Rue de Palestine", cityIdx: 0 },
  { firstName: "Salma", lastName: "Mejri", email: "salma@mejri-design.tn", phone: "+216 25 333 444", address: "45 Avenue de la Liberté", cityIdx: 2 },
  { firstName: "Hichem", lastName: "Dridi", email: "hichem@dridi-logistics.tn", phone: "+216 29 555 666", address: "Zone Industrielle Sidi Abdelhamid", cityIdx: 3 },
  { firstName: "Ines", lastName: "Chakroun", email: "ines@chakroun-pharma.tn", phone: "+216 22 777 888", address: "18 Rue Ibn Sina", cityIdx: 4, notes: "Client pharmaceutique — déclarations mensuelles strictes" },
  { firstName: "Omar", lastName: "Frikha", email: "omar@frikha-batiment.tn", phone: "+216 98 999 000", address: "Route de la Corniche", cityIdx: 5 },
  { firstName: "Mariem", lastName: "Zouari", email: "mariem@zouari-export.tn", phone: "+216 20 234 567", address: "7 Rue de Marseille", cityIdx: 0 },
  { firstName: "Bilel", lastName: "Ayari", email: "bilel@ayari-restaurant.tn", phone: "+216 25 345 678", address: "Avenue Habib Thameur", cityIdx: 6 },
  { firstName: "Nour", lastName: "Haddad", email: "nour@haddad-immobilier.tn", phone: "+216 29 456 789", address: "Les Berges du Lac 2", cityIdx: 8 },
  { firstName: "Wassim", lastName: "Turki", email: "wassim@turki-informatique.tn", phone: "+216 22 567 890", address: "Technopole El Ghazala", cityIdx: 8 },
  { firstName: "Henda", lastName: "Mabrouk", email: "henda@mabrouk-textile.tn", phone: "+216 98 678 901", address: "Route de Kairouan Km 8", cityIdx: 7 },
  { firstName: "Samir", lastName: "Oueslati", email: "samir@oueslati-agro.tn", phone: "+216 20 789 012", address: "Cité El Ouard", cityIdx: 9 },
  { firstName: "Rim", lastName: "Ben Youssef", email: "rim@benyoussef-conseil.tn", phone: "+216 25 890 123", address: "Centre Urbain Nord", cityIdx: 0 }
];

const COMPANY_SUFFIXES = ["SARL", "SUARL", "SA", "Entrepreneur Individuel"] as const;

const TASK_TEMPLATES: Array<{
  title: string;
  priority: "low" | "medium" | "high";
  status: "todo" | "in_progress" | "done";
  daysOffset: number;
  tags: string[];
  description?: string;
}> = [
  { title: "Relance pièces comptables manquantes", priority: "high", status: "in_progress", daysOffset: 3, tags: ["relance", "pièces"] },
  { title: "Télédéclaration TVA mensuelle", priority: "high", status: "todo", daysOffset: 5, tags: ["tva", "télédéclaration"] },
  { title: "Préparation liasse fiscale annuelle", priority: "high", status: "in_progress", daysOffset: 20, tags: ["bilan", "liasse"] },
  { title: "Rapprochement bancaire trimestriel", priority: "medium", status: "todo", daysOffset: 10, tags: ["banque", "rapprochement"] },
  { title: "Déclaration CNSS employeur", priority: "medium", status: "done", daysOffset: -12, tags: ["cnss", "social"] },
  { title: "Archivage documents fiscaux N-1", priority: "low", status: "done", daysOffset: -30, tags: ["archivage"] },
  { title: "Révision notes de frais dirigeant", priority: "medium", status: "in_progress", daysOffset: 7, tags: ["notes-de-frais"] },
  { title: "Contrôle cohérence stock / comptabilité", priority: "high", status: "todo", daysOffset: 14, tags: ["inventaire", "stock"] },
  { title: "Mise à jour registre des immobilisations", priority: "low", status: "todo", daysOffset: 21, tags: ["immobilisations"] },
  { title: "Préparation état des créances clients", priority: "medium", status: "done", daysOffset: -8, tags: ["créances"] },
  { title: "Analyse écart TVA collectée / déductible", priority: "high", status: "in_progress", daysOffset: 2, tags: ["tva", "analyse"] },
  { title: "Envoi relevé de compte au client", priority: "low", status: "done", daysOffset: -5, tags: ["client", "reporting"] },
  { title: "Point mensuel avec le dirigeant", priority: "medium", status: "todo", daysOffset: 4, tags: ["réunion"] },
  { title: "Saisie factures fournisseurs du mois", priority: "medium", status: "in_progress", daysOffset: 6, tags: ["saisie", "fournisseurs"] },
  { title: "Clôture comptable mensuelle", priority: "high", status: "todo", daysOffset: 8, tags: ["clôture"] },
  { title: "Vérification retenue à la source IRPP", priority: "medium", status: "done", daysOffset: -18, tags: ["irpp", "retenue"] },
  { title: "Préparation dossier contrôle fiscal", priority: "high", status: "in_progress", daysOffset: 15, tags: ["contrôle", "urgent"] },
  { title: "Mise à jour tableau de bord client", priority: "low", status: "done", daysOffset: -3, tags: ["reporting"] },
  { title: "Relance facture impayée", priority: "high", status: "todo", daysOffset: 1, tags: ["recouvrement", "urgent"] },
  { title: "Formation client sur portail SGCF", priority: "low", status: "done", daysOffset: -45, tags: ["formation", "portail"] },
  { title: "Audit conformité facturation électronique", priority: "medium", status: "todo", daysOffset: 25, tags: ["audit", "facturation"] },
  { title: "Calcul provisions charges sociales", priority: "medium", status: "in_progress", daysOffset: 11, tags: ["provisions", "social"] },
  { title: "Réconciliation interco filiales", priority: "high", status: "todo", daysOffset: 18, tags: ["interco"] },
  { title: "Préparation déclaration IRPP salariés", priority: "medium", status: "done", daysOffset: -22, tags: ["irpp"] },
  { title: "Scan et classement pièces justificatives", priority: "low", status: "in_progress", daysOffset: 9, tags: ["documents"] }
];

const TASK_COMMENTS = [
  "Pièces reçues par email, en cours de traitement.",
  "Client contacté par téléphone — réponse attendue sous 48h.",
  "Déclaration validée sur Tejari — copie archivée dans SGCF.",
  "Point fait avec le gérant, RAS pour ce mois.",
  "Relance envoyée via le portail client.",
  "En attente du relevé bancaire de mars.",
  "Dossier complet, prêt pour validation manager.",
  "Écart de 127,500 TND identifié — investigation en cours."
];

const DOC_FILES = [
  { name: "Relevé_bancaire_mars_2025.pdf", mime: "application/pdf" },
  { name: "Facture_fournisseur_STEG.pdf", mime: "application/pdf" },
  { name: "Déclaration_TVA_T1_2025.pdf", mime: "application/pdf" },
  { name: "Contrat_bail_commercial.pdf", mime: "application/pdf" },
  { name: "État_stock_inventaire.xlsx", mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
  { name: "Note_synthèse_comptable.txt", mime: "text/plain" },
  { name: "Attestation_CNSS_2025.pdf", mime: "application/pdf" },
  { name: "Journal_achats_Q1.csv", mime: "text/csv" }
];

function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!;
}

function adminJwt(user: IUserDocument): JwtPayload {
  return { userId: String(user._id), role: "admin", email: user.email };
}

async function isVolumeSeeded(): Promise<boolean> {
  const hit = await AuditLog.findOne({ action: "seed.volume", resourceId: VOLUME_MARKER }).lean();
  return Boolean(hit);
}

async function markVolumeSeeded(adminId: mongoose.Types.ObjectId): Promise<void> {
  await AuditLog.create({
    userId: adminId,
    userEmail: "admin@sgcf.com",
    userRole: "admin",
    action: "seed.volume",
    resourceType: "system",
    resourceId: VOLUME_MARKER,
    details: { version: VOLUME_MARKER, at: new Date().toISOString() },
    ip: "127.0.0.1"
  });
}

async function ensureExtraClients(admin: IUserDocument): Promise<void> {
  for (const c of EXTRA_CLIENTS) {
    const loc = TUNISIAN_CITIES[c.cityIdx] ?? TUNISIAN_CITIES[0];
    const email = c.email.toLowerCase();
    const exists = await Client.findOne({ email });
    if (exists) {
      continue;
    }
    await Client.create({
      firstName: c.firstName,
      lastName: c.lastName,
      email,
      phone: c.phone,
      address: c.address,
      city: loc.city,
      postalCode: loc.postal,
      notes: c.notes,
      createdBy: admin._id
    });
    logger.info(`✓ [volume] Client ${c.firstName} ${c.lastName} créé`);
  }
}

async function ensureExtraCompanies(admin: IUserDocument, typeIds: Record<string, mongoose.Types.ObjectId>): Promise<void> {
  const clients = await Client.find({}).sort({ createdAt: 1 });
  const typeRotation = [typeIds.sarl, typeIds.suarl, typeIds.sa, typeIds.ei];

  let taxSeq = 100;
  for (const client of clients) {
    const existingCount = await Company.countDocuments({ clientId: client._id });
    const target = existingCount === 0 ? 2 : existingCount < 2 ? 1 : 0;
    if (target === 0) {
      continue;
    }

    for (let i = 0; i < target; i++) {
      const typeIdx = (existingCount + i) % typeRotation.length;
      const typeId = typeRotation[typeIdx]!;
      const typeDoc = await CompanyType.findById(typeId);
      const suffix = COMPANY_SUFFIXES[typeIdx % COMPANY_SUFFIXES.length];
      const baseName = `${client.lastName} ${client.firstName.split(" ")[0] ?? client.firstName}`;
      const name = i === 0 ? `${baseName} ${suffix}` : `${baseName} ${suffix} ${i + 1}`;
      const taxId = `${taxSeq++}4567/${String.fromCharCode(65 + (taxSeq % 26))}/M/000`;

      const dup = await Company.findOne({ clientId: client._id, name });
      if (dup) {
        continue;
      }

      const pricingModes: IPricingOverride[] = [
        { mode: "default" },
        { mode: "fixed", fixedMonthlyAmount: 180 + (taxSeq % 5) * 20, fixedAnnualAmount: 750 + (taxSeq % 4) * 100 },
        { mode: "fixed", fixedMonthlyAmount: 320, fixedAnnualAmount: 1400 }
      ];

      await companyService.createCompany(
        {
          name,
          taxId,
          clientId: String(client._id),
          typeId: String(typeId),
          pricingOverride: pick(pricingModes)
        },
        String(admin._id)
      );
      logger.info(`✓ [volume] Société "${name}" (${typeDoc?.name ?? "?"}) créée`);
    }
  }
}

async function createHistoricalInvoice(
  adminId: mongoose.Types.ObjectId,
  dueItems: IDueItemDocument[],
  status: "paid" | "sent" | "draft",
  issuedAt: Date,
  now: Date
): Promise<IInvoiceDocument | null> {
  if (dueItems.length === 0) {
    return null;
  }

  const companyId = dueItems[0]!.companyId;
  const clientId = dueItems[0]!.clientId;
  const items = dueItems.map((d) => ({
    dueItemId: d._id as mongoose.Types.ObjectId,
    label: d.label,
    amount: d.amount
  }));
  const subtotal = Math.round(items.reduce((s, row) => s + row.amount, 0) * 1000) / 1000;
  const taxRate = 19;
  const taxAmount = Math.round(subtotal * taxRate) / 100;
  const total = Math.round((subtotal + taxAmount) * 1000) / 1000;
  const year = issuedAt.getFullYear();
  const invoiceNumber = await generateInvoiceNumber(year);
  const dueAt = addDays(issuedAt, 30);
  const sentAt = status !== "draft" ? addDays(issuedAt, 1) : null;
  const paidAt = status === "paid" ? addDays(issuedAt, 12 + (dueItems.length % 10)) : null;
  const isOverdue = status === "sent" && dueAt < now;

  const invoice = await Invoice.create({
    invoiceNumber,
    clientId,
    companyId,
    items,
    subtotal,
    taxRate,
    taxAmount,
    total,
    status: status === "paid" ? "paid" : status,
    issuedAt,
    dueAt,
    sentAt,
    paidAt,
    isOverdue,
    notes: SEED_NOTES,
    createdBy: adminId,
    createdAt: issuedAt,
    updatedAt: issuedAt
  });

  const dueStatus = status === "paid" ? "paid" : "invoiced";
  await DueItem.updateMany(
    { _id: { $in: dueItems.map((d) => d._id) } },
    { $set: { status: dueStatus, invoiceId: invoice._id } }
  );

  if (status === "paid" && paidAt) {
    const methods: PaymentMethod[] = ["bank_transfer", "check", "bank_transfer", "cash"];
    await Payment.create({
      invoiceId: invoice._id,
      clientId,
      companyId,
      amount: total,
      method: pick(methods),
      reference: `VIR-${year}-${String(Math.floor(Math.random() * 9000) + 1000)}`,
      paidAt,
      notes: "Paiement enregistré — seed volume",
      recordedBy: adminId,
      createdAt: paidAt,
      updatedAt: paidAt
    });
  }

  return invoice;
}

async function simulateInvoiceHistory(admin: IUserDocument): Promise<{ invoices: number; payments: number }> {
  const now = new Date();
  const adminId = admin._id as mongoose.Types.ObjectId;
  let created = 0;

  const companies = await Company.find({}).select("_id clientId name");
  for (const company of companies) {
    const openItems = await DueItem.find({
      companyId: company._id,
      status: { $in: ["pending", "ready", "overdue"] },
      invoiceId: null
    })
      .sort({ dueDate: 1 })
      .limit(24);

    if (openItems.length === 0) {
      continue;
    }

    const past = openItems.filter((d) => d.dueDate < now);
    const future = openItems.filter((d) => d.dueDate >= now);

    // Historique payé — par paires ou triplets
    for (let i = 0; i < past.length - 1; i += 2) {
      const batch = past.slice(i, i + (i % 3 === 0 ? 3 : 2));
      if (batch.length === 0 || batch.some((b) => b.dueDate > addDays(now, -20))) {
        break;
      }
      const issuedAt = addDays(batch[0]!.dueDate, -5);
      const inv = await createHistoricalInvoice(adminId, batch, "paid", issuedAt, now);
      if (inv) {
        created++;
      }
    }

    // Factures envoyées impayées (en retard)
    const overdueCandidates = past.filter((d) => d.dueDate < addDays(now, -25) && d.dueDate > addDays(now, -120));
    for (let i = 0; i < overdueCandidates.length && i < 2; i += 2) {
      const batch = overdueCandidates.slice(i, i + 1);
      const item = batch[0];
      if (!item || item.status === "paid" || item.invoiceId) {
        continue;
      }
      const fresh = await DueItem.findById(item._id);
      if (!fresh || fresh.invoiceId) {
        continue;
      }
      await createHistoricalInvoice(adminId, [fresh], "sent", addDays(fresh.dueDate, 2), now);
      created++;
    }

    // Brouillons récents
    const readyFuture = future.slice(0, 2);
    for (const item of readyFuture) {
      const fresh = await DueItem.findById(item._id);
      if (!fresh || fresh.invoiceId || fresh.status === "paid") {
        continue;
      }
      await DueItem.findByIdAndUpdate(fresh._id, { $set: { status: "ready" } });
      const updated = await DueItem.findById(fresh._id);
      if (updated) {
        await createHistoricalInvoice(adminId, [updated], "draft", addDays(now, -2), now);
        created++;
      }
    }
  }

  const payments = await Payment.countDocuments({ notes: "Paiement enregistré — seed volume" });
  return { invoices: created, payments };
}

async function tuneDueItemStatuses(now: Date): Promise<void> {
  await DueItem.updateMany(
    { dueDate: { $lt: addDays(now, -45) }, status: "pending", invoiceId: null },
    { $set: { status: "overdue" } }
  );

  const soon = await DueItem.find({
    dueDate: { $gte: now, $lte: addDays(now, 14) },
    status: "pending",
    invoiceId: null
  }).limit(20);

  for (const d of soon) {
    if (Math.random() > 0.4) {
      await DueItem.findByIdAndUpdate(d._id, { $set: { status: "ready" } });
    }
  }
}

async function seedTasks(admin: IUserDocument, staff: IUserDocument[]): Promise<number> {
  const companies = await Company.find({}).populate("clientId", "firstName lastName");
  const jwt = adminJwt(admin);
  let created = 0;
  const now = new Date();

  for (let i = 0; i < TASK_TEMPLATES.length; i++) {
    const tpl = TASK_TEMPLATES[i]!;
    const company = companies[i % companies.length];
    if (!company) {
      continue;
    }
    const title = `${tpl.title} — ${company.name}`;
    const exists = await Task.findOne({ title });
    if (exists) {
      continue;
    }

    const assignees = staff.filter((u) => u.role === "employee" || u.role === "manager");
    const assigned = assignees.length > 0 ? [String(pick(assignees)._id)] : [];

    const doc = await Task.create({
      title,
      description: tpl.description ?? `Tâche générée pour ${company.name}. Priorité ${tpl.priority}.`,
      status: tpl.status,
      priority: tpl.priority,
      assignedTo: assigned.map((id) => new mongoose.Types.ObjectId(id)),
      companyId: company._id,
      clientId: company.clientId,
      dueDate: addDays(now, tpl.daysOffset),
      tags: tpl.tags,
      estimatedHours: 2 + (i % 6),
      createdBy: admin._id,
      updatedBy: admin._id,
      comments:
        tpl.status !== "todo" && staff.length > 0
          ? [
              {
                userId: pick(staff)._id as mongoose.Types.ObjectId,
                content: pick(TASK_COMMENTS),
                createdAt: addDays(now, tpl.daysOffset - 2),
                updatedAt: addDays(now, tpl.daysOffset - 1)
              }
            ]
          : []
    });

    void doc;
    void jwt;
    created++;
  }

  return created;
}

async function seedNotifications(users: IUserDocument[]): Promise<number> {
  const existing = await Notification.countDocuments({ message: { $regex: /seed volume/i } });
  if (existing > 20) {
    return 0;
  }

  const templates: Array<{ title: string; message: string; type: "invoice_sent" | "due_item_overdue" | "task_assigned" | "document_uploaded" | "system" }> = [
    { title: "Facture envoyée", message: "La facture INV-2026-0012 a été envoyée au client Ben Ali Commerce.", type: "invoice_sent" },
    { title: "Échéance en retard", message: "Déclaration TVA mars 2025 — Gharbi Consulting est en retard de 12 jours.", type: "due_item_overdue" },
    { title: "Tâche assignée", message: "Karim vous a assigné « Préparation liasse fiscale annuelle ».", type: "task_assigned" },
    { title: "Document déposé", message: "Nouveau document : Relevé_bancaire_mars_2025.pdf", type: "document_uploaded" },
    { title: "Rappel système", message: "3 factures impayées nécessitent une relance cette semaine.", type: "system" },
    { title: "Paiement reçu", message: "Paiement de 1 428,000 TND enregistré pour Bouaziz Trading SA.", type: "invoice_sent" },
    { title: "Portail client", message: "Ahmed Ben Ali s'est connecté au portail client.", type: "system" },
    { title: "Échéance proche", message: "Bilan annuel 2025 — Sassi Industrie échéance dans 5 jours.", type: "due_item_overdue" }
  ];

  const now = new Date();
  let count = 0;
  for (const user of users) {
    for (let i = 0; i < 6; i++) {
      const tpl = templates[(count + i) % templates.length]!;
      await Notification.create({
        userId: user._id,
        title: tpl.title,
        message: `${tpl.message} (seed volume)`,
        type: tpl.type,
        isRead: Math.random() > 0.45,
        readAt: Math.random() > 0.45 ? addDays(now, -i) : undefined,
        createdAt: addDays(now, -(i * 2 + count % 5)),
        updatedAt: addDays(now, -(i * 2))
      });
      count++;
    }
  }
  return count;
}

async function seedAuditTrail(users: IUserDocument[]): Promise<number> {
  const existing = await AuditLog.countDocuments({ "details.seedVolume": true });
  if (existing > 50) {
    return 0;
  }

  const actions = [
    { action: "user.login", resourceType: "auth" },
    { action: "invoice.created", resourceType: "invoice" },
    { action: "invoice.sent", resourceType: "invoice" },
    { action: "payment.recorded", resourceType: "payment" },
    { action: "document.uploaded", resourceType: "document" },
    { action: "task.updated", resourceType: "task" },
    { action: "client.created", resourceType: "client" },
    { action: "company.updated", resourceType: "company" }
  ];

  const now = new Date();
  let count = 0;
  for (let day = 90; day >= 0; day -= 3) {
    const user = pick(users);
    const act = pick(actions);
    await AuditLog.create({
      userId: user._id,
      userEmail: user.email,
      userRole: user.role,
      action: act.action,
      resourceType: act.resourceType,
      resourceId: new mongoose.Types.ObjectId().toString(),
      details: { seedVolume: true, dayOffset: -day },
      ip: "196.168.1." + (10 + (count % 200)),
      userAgent: "Mozilla/5.0 SGCF-Seed",
      createdAt: addDays(now, -day)
    });
    count++;
  }
  return count;
}

async function seedAIHistory(admin: IUserDocument): Promise<number> {
  const prompts = [
    "Synthèse trésorerie T1 2025 — Khelifi Tech SARL",
    "Modèle contrat de prestation comptable",
    "Note explicative écarts TVA trimestriel",
    "Rapport activité export — Zouari Export SA",
    "Lettre relance impayés formelle",
    "Analyse ratios financiers Sassi Industrie",
    "Procès-verbal AG ordinaire 2024",
    "Fiche paie modèle cadre supérieur",
    "Checklist clôture annuelle cabinet",
    "Résumé réglementation facturation électronique Tunisie 2025"
  ];

  let created = 0;
  const companies = await Company.find({}).limit(8);
  for (const prompt of prompts) {
    const exists = await AIRequest.findOne({ prompt });
    if (exists) {
      continue;
    }
    const company = pick(companies);
    const statuses = ["generated", "generated", "failed", "generated"] as const;
    const status = pick(statuses);
    await AIRequest.create({
      userId: admin._id,
      companyId: company?._id,
      documentType: pick(["report", "contract", "letter", "custom"] as const),
      prompt,
      status,
      provider: "anthropic",
      model: "claude-sonnet-4-20250514",
      tokensUsed: status === "generated" ? 800 + Math.floor(Math.random() * 2000) : undefined,
      errorMessage: status === "failed" ? "Quota API dépassé — réessayer demain" : undefined,
      latexOutput: status === "generated" ? "\\documentclass{article}\\begin{document}SGCF\\end{document}" : undefined,
      createdAt: addDays(new Date(), -Math.floor(Math.random() * 60))
    });
    created++;
  }
  return created;
}

async function seedDocumentStubs(admin: IUserDocument): Promise<number> {
  const companies = await Company.find({});
  let created = 0;

  for (const company of companies) {
    const folders = await DocModel.find({
      companyId: company._id,
      type: "folder",
      parentId: null
    }).limit(5);

    for (const folder of folders) {
      for (let i = 0; i < 2; i++) {
        const file = DOC_FILES[(created + i) % DOC_FILES.length]!;
        const exists = await DocModel.findOne({
          companyId: company._id,
          parentId: folder._id,
          name: file.name,
          type: "file"
        });
        if (exists) {
          continue;
        }
        await DocModel.create({
          name: file.name,
          type: "file",
          companyId: company._id,
          clientId: company.clientId,
          parentId: folder._id,
          mimeType: file.mime,
          fileSize: 12000 + Math.floor(Math.random() * 80000),
          filePath: `seed/${company._id}/${file.name}`,
          uploadedBy: admin._id,
          createdAt: addDays(new Date(), -(created + i + 3))
        });
        created++;
      }
    }
  }
  return created;
}

async function seedUserActivity(users: IUserDocument[]): Promise<void> {
  const now = new Date();
  for (const user of users) {
    if (user.email === "admin@sgcf.com") {
      user.lastLoginAt = addDays(now, 0);
    } else if (user.role === "manager") {
      user.lastLoginAt = addDays(now, -(1 + Math.floor(Math.random() * 3)));
    } else if (user.role === "employee") {
      user.lastLoginAt = addDays(now, -(Math.floor(Math.random() * 7)));
    } else {
      user.lastLoginAt = addDays(now, -(Math.floor(Math.random() * 30)));
    }
    await user.save();
  }
}

export async function runVolumeSeed(admin: IUserDocument, typeIds: Record<string, mongoose.Types.ObjectId>, force = false): Promise<void> {
  if (!force && (await isVolumeSeeded())) {
    logger.info("✓ Volume seed déjà appliqué — skip (utilisez --fresh pour tout réinitialiser)");
    return;
  }

  logger.info("▶ Démarrage seed volume (données réalistes)…");

  await ensureExtraClients(admin);
  await ensureExtraCompanies(admin, typeIds);

  const foldersCreated = await ensureDefaultFoldersAllCompanies(admin._id as mongoose.Types.ObjectId);
  if (foldersCreated > 0) {
    logger.info(`✓ [volume] ${foldersCreated} dossiers racine créés`);
  }

  const now = new Date();
  await tuneDueItemStatuses(now);

  const invoiceStats = await simulateInvoiceHistory(admin);
  logger.info(`✓ [volume] ${invoiceStats.invoices} factures historiques, ${invoiceStats.payments} paiements`);

  const staff = await User.find({ role: { $in: ["admin", "manager", "employee"] } });
  const taskCount = await seedTasks(admin, staff);
  logger.info(`✓ [volume] ${taskCount} tâches`);

  const allUsers = await User.find({ isActive: { $ne: false } });
  const notifCount = await seedNotifications(allUsers);
  logger.info(`✓ [volume] ${notifCount} notifications`);

  const auditCount = await seedAuditTrail(staff);
  logger.info(`✓ [volume] ${auditCount} entrées journal d'audit`);

  const aiCount = await seedAIHistory(admin);
  logger.info(`✓ [volume] ${aiCount} requêtes IA`);

  const docCount = await seedDocumentStubs(admin);
  logger.info(`✓ [volume] ${docCount} documents`);

  await seedUserActivity(allUsers);
  logger.info("✓ [volume] Activité utilisateurs mise à jour");

  if (!force) {
    await markVolumeSeeded(admin._id as mongoose.Types.ObjectId);
  }

  logger.info("▶ Seed volume terminé");
}
