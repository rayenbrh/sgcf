/**
 * Enrichissement idempotent — échéances historiques, statuts réalistes, factures, tâches.
 */
import mongoose from "mongoose";

import { AuditLog } from "../models/AuditLog";
import { Company } from "../models/Company";
import { CompanyType } from "../models/CompanyType";
import { DueItem, IDueItemDocument } from "../models/DueItem";
import { Invoice, IInvoiceDocument } from "../models/Invoice";
import { Payment } from "../models/Payment";
import { Task } from "../models/Task";
import { IUserDocument, User } from "../models/User";
import { generateInvoiceNumber } from "../services/invoice.service";
import { buildDueItemsForYear } from "../utils/fiscalCalendar";
import type { PaymentMethod } from "../types";
import { logger } from "./logger";

export const ENRICH_MARKER = "sgcf-enrich-due-v2";
const SEED_NOTES = "sgcf-seed-enrich";

function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!;
}

async function isEnriched(): Promise<boolean> {
  return Boolean(await AuditLog.findOne({ action: "seed.enrich", resourceId: ENRICH_MARKER }).lean());
}

async function markEnriched(adminId: mongoose.Types.ObjectId): Promise<void> {
  await AuditLog.create({
    userId: adminId,
    action: "seed.enrich",
    resourceType: "system",
    resourceId: ENRICH_MARKER,
    details: { at: new Date().toISOString() },
    ip: "127.0.0.1"
  });
}

/** Ajoute les échéances 2022–2025 pour chaque société (l'année courante existe déjà à la création). */
async function backfillHistoricalDueItems(now: Date): Promise<number> {
  const currentYear = now.getFullYear();
  const years = [currentYear - 4, currentYear - 3, currentYear - 2, currentYear - 1].filter((y) => y >= 2020);
  const companies = await Company.find({});
  let created = 0;

  for (const company of companies) {
    const typeDoc = await CompanyType.findById(company.typeId);
    if (!typeDoc) {
      continue;
    }

    for (const year of years) {
      const hasYear = await DueItem.exists({ companyId: company._id, year });
      if (hasYear) {
        continue;
      }

      let items;
      try {
        items = buildDueItemsForYear({
          companyId: String(company._id),
          clientId: String(company.clientId),
          year,
          fiscalYearStart: company.fiscalYearStart,
          pricingOverride: company.pricingOverride,
          defaultDeclarationAmount: typeDoc.fiscalCalendar.declarationAmount,
          defaultBalanceAmount: typeDoc.fiscalCalendar.balanceAmount
        });
      } catch {
        continue;
      }

      const payloads = items.map((item) => ({
        companyId: company._id,
        clientId: company.clientId,
        type: item.type!,
        label: item.label!,
        dueDate: item.dueDate!,
        amount: item.amount!,
        status: item.status!,
        year: item.year!,
        month: item.month ?? null,
        invoiceId: null
      }));

      await DueItem.insertMany(payloads, { ordered: false });
      created += payloads.length;
    }
  }

  return created;
}

async function createInvoiceForDueItems(
  adminId: mongoose.Types.ObjectId,
  dueItems: IDueItemDocument[],
  status: "paid" | "sent" | "draft",
  issuedAt: Date,
  now: Date
): Promise<IInvoiceDocument | null> {
  if (dueItems.length === 0) {
    return null;
  }

  const fresh = await DueItem.find({
    _id: { $in: dueItems.map((d) => d._id) },
    invoiceId: null,
    status: { $in: ["pending", "ready", "overdue"] }
  });
  if (fresh.length === 0) {
    return null;
  }

  const companyId = fresh[0]!.companyId;
  const clientId = fresh[0]!.clientId;
  const items = fresh.map((d) => ({
    dueItemId: d._id as mongoose.Types.ObjectId,
    label: d.label,
    amount: d.amount
  }));
  const subtotal = Math.round(items.reduce((s, r) => s + r.amount, 0) * 1000) / 1000;
  const taxRate = 19;
  const taxAmount = Math.round(subtotal * taxRate) / 100;
  const total = Math.round((subtotal + taxAmount) * 1000) / 1000;
  const year = issuedAt.getFullYear();
  const invoiceNumber = await generateInvoiceNumber(year);
  const dueAt = addDays(issuedAt, 30);
  const sentAt = status !== "draft" ? addDays(issuedAt, 1) : null;
  const paidAt = status === "paid" ? addDays(issuedAt, 8 + (fresh.length % 14)) : null;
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
    { _id: { $in: fresh.map((d) => d._id) } },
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
      notes: SEED_NOTES,
      recordedBy: adminId,
      createdAt: paidAt,
      updatedAt: paidAt
    });
  }

  return invoice;
}

/** Répartit les statuts de façon réaliste sur toutes les échéances ouvertes. */
async function enrichDueItemStatuses(now: Date): Promise<Record<string, number>> {
  const counts: Record<string, number> = { pending: 0, ready: 0, overdue: 0, invoiced: 0, paid: 0 };

  // Échéances passées non facturées → majoritairement en retard
  await DueItem.updateMany(
    {
      dueDate: { $lt: addDays(now, -7) },
      status: "pending",
      invoiceId: null
    },
    { $set: { status: "overdue" } }
  );

  // Prochaines 3 semaines : une partie prête à facturer
  const upcoming = await DueItem.find({
    dueDate: { $gte: now, $lte: addDays(now, 21) },
    status: { $in: ["pending", "overdue"] },
    invoiceId: null
  });
  for (let i = 0; i < upcoming.length; i++) {
    if (i % 2 === 0) {
      await DueItem.findByIdAndUpdate(upcoming[i]!._id, { $set: { status: "ready" } });
    }
  }

  // Échéances du mois en cours en retard léger
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
  const thisMonth = await DueItem.find({
    dueDate: { $gte: monthStart, $lte: monthEnd },
    status: "pending",
    invoiceId: null
  }).limit(40);
  for (let i = 0; i < thisMonth.length; i++) {
    const status = i % 3 === 0 ? "ready" : i % 3 === 1 ? "overdue" : "pending";
    await DueItem.findByIdAndUpdate(thisMonth[i]!._id, { $set: { status } });
  }

  for (const s of ["pending", "ready", "overdue", "invoiced", "paid"] as const) {
    counts[s] = await DueItem.countDocuments({ status: s });
  }
  return counts;
}

/** Génère des factures/paiements à partir des échéances historiques et récentes. */
async function generateInvoicesFromDueItems(admin: IUserDocument, now: Date): Promise<number> {
  const adminId = admin._id as mongoose.Types.ObjectId;
  let created = 0;
  const companies = await Company.find({}).select("_id");

  for (const company of companies) {
    const pastOpen = await DueItem.find({
      companyId: company._id,
      dueDate: { $lt: addDays(now, -45) },
      invoiceId: null,
      status: { $in: ["overdue", "ready", "pending"] }
    })
      .sort({ dueDate: 1 })
      .limit(24);

    for (let i = 0; i < pastOpen.length; i += 2) {
      const batch = pastOpen.slice(i, i + (i % 5 === 0 ? 3 : 2));
      if (batch.length === 0) {
        continue;
      }
      const issuedAt = addDays(batch[0]!.dueDate, 3);
      const inv = await createInvoiceForDueItems(adminId, batch, "paid", issuedAt, now);
      if (inv) {
        created++;
      }
    }

    const unpaid = await DueItem.find({
      companyId: company._id,
      dueDate: { $lt: now, $gte: addDays(now, -60) },
      invoiceId: null,
      status: { $in: ["overdue", "ready"] }
    })
      .sort({ dueDate: -1 })
      .limit(2);

    for (const item of unpaid) {
      const inv = await createInvoiceForDueItems(adminId, [item], "sent", addDays(item.dueDate, 5), now);
      if (inv) {
        created++;
      }
    }

    const ready = await DueItem.find({
      companyId: company._id,
      status: "ready",
      invoiceId: null
    }).limit(1);

    for (const item of ready) {
      await createInvoiceForDueItems(adminId, [item], "draft", addDays(now, -1), now);
      created++;
    }
  }

  return created;
}

/** Remet une partie des échéances passées en « en retard » pour alimenter l'UI. */
async function seedVisibleOverdueDueItems(now: Date): Promise<number> {
  const candidates = await DueItem.find({
    status: "paid",
    dueDate: { $lt: now, $gte: addDays(now, -365) }
  })
    .sort({ dueDate: -1 })
    .limit(120);

  let count = 0;
  for (let i = 0; i < candidates.length; i++) {
    if (i % 2 !== 0) {
      continue;
    }
    await DueItem.findByIdAndUpdate(candidates[i]!._id, {
      $set: { status: "overdue", invoiceId: null }
    });
    count++;
  }
  return count;
}

/** Garde un mix visible de statuts sur les échéances non facturées. */
async function rebalanceOpenDueItems(now: Date): Promise<Record<string, number>> {
  const open = await DueItem.find({ invoiceId: null }).sort({ dueDate: 1 });
  const past = open.filter((d) => d.dueDate < now);
  const future = open.filter((d) => d.dueDate >= now);

  for (let i = 0; i < past.length; i++) {
    const status = i % 3 === 0 ? "overdue" : "ready";
    await DueItem.findByIdAndUpdate(past[i]!._id, { $set: { status } });
  }
  for (let i = 0; i < future.length; i++) {
    const status = i % 4 === 0 ? "ready" : "pending";
    await DueItem.findByIdAndUpdate(future[i]!._id, { $set: { status } });
  }

  return {
    ready: await DueItem.countDocuments({ status: "ready", invoiceId: null }),
    overdue: await DueItem.countDocuments({ status: "overdue", invoiceId: null }),
    pending: await DueItem.countDocuments({ status: "pending", invoiceId: null }),
    paid: await DueItem.countDocuments({ status: "paid" }),
    invoiced: await DueItem.countDocuments({ status: "invoiced" })
  };
}

const EXTRA_DUE_TASKS: Array<{
  title: string;
  priority: "low" | "medium" | "high";
  status: "todo" | "in_progress" | "done";
  daysOffset: number;
  tags: string[];
}> = [
  { title: "Valider échéance TVA avant télédéclaration", priority: "high", status: "in_progress", daysOffset: 2, tags: ["échéance", "tva"] },
  { title: "Marquer échéances prêtes à facturer", priority: "medium", status: "todo", daysOffset: 1, tags: ["échéance", "facturation"] },
  { title: "Relancer client — échéances en retard", priority: "high", status: "todo", daysOffset: 0, tags: ["échéance", "relance"] },
  { title: "Contrôle échéances bilan annuel", priority: "high", status: "in_progress", daysOffset: 12, tags: ["échéance", "bilan"] },
  { title: "Mise à jour calendrier fiscal client", priority: "low", status: "done", daysOffset: -6, tags: ["échéance", "calendrier"] },
  { title: "Préparer lot facturation échéances du mois", priority: "medium", status: "in_progress", daysOffset: 4, tags: ["échéance", "facturation"] },
  { title: "Vérifier cohérence montants échéances / contrat", priority: "medium", status: "todo", daysOffset: 8, tags: ["échéance", "tarification"] },
  { title: "Archiver justificatifs échéances Q1", priority: "low", status: "done", daysOffset: -20, tags: ["échéance", "archivage"] },
  { title: "Point échéances critiques — réunion hebdo", priority: "high", status: "todo", daysOffset: 3, tags: ["échéance", "réunion"] },
  { title: "Export liste échéances en retard", priority: "medium", status: "done", daysOffset: -2, tags: ["échéance", "reporting"] },
  { title: "Synchroniser statuts échéances / factures", priority: "medium", status: "in_progress", daysOffset: 1, tags: ["échéance", "sync"] },
  { title: "Notification clients — échéances à 7 jours", priority: "low", status: "todo", daysOffset: 5, tags: ["échéance", "notification"] }
];

async function seedDueItemTasks(admin: IUserDocument): Promise<number> {
  const companies = await Company.find({});
  const staff = await User.find({ role: { $in: ["manager", "employee"] } });
  const now = new Date();
  let created = 0;

  for (let i = 0; i < EXTRA_DUE_TASKS.length; i++) {
    const tpl = EXTRA_DUE_TASKS[i]!;
    const company = companies[i % companies.length];
    if (!company) {
      continue;
    }
    const title = `${tpl.title} — ${company.name}`;
    if (await Task.findOne({ title })) {
      continue;
    }
    const assignee = staff.length > 0 ? pick(staff) : admin;
    await Task.create({
      title,
      description: `Suivi des échéances fiscales pour ${company.name}.`,
      status: tpl.status,
      priority: tpl.priority,
      assignedTo: [assignee._id as mongoose.Types.ObjectId],
      companyId: company._id,
      clientId: company.clientId,
      dueDate: addDays(now, tpl.daysOffset),
      tags: tpl.tags,
      estimatedHours: 1.5 + (i % 4),
      createdBy: admin._id,
      updatedBy: admin._id
    });
    created++;
  }
  return created;
}

export async function runEnrichmentSeed(admin: IUserDocument, force = false): Promise<void> {
  if (!force && (await isEnriched())) {
    logger.info("✓ Enrichissement déjà appliqué — skip (npm run seed:enrich -- --force pour forcer)");
    return;
  }

  logger.info("▶ Enrichissement échéances & données…");
  const now = new Date();

  const dueCreated = await backfillHistoricalDueItems(now);
  logger.info(`✓ [enrich] ${dueCreated} échéances historiques ajoutées`);

  const statusCounts = await enrichDueItemStatuses(now);
  logger.info(`✓ [enrich] Statuts échéances — ${JSON.stringify(statusCounts)}`);

  const invCount = await generateInvoicesFromDueItems(admin, now);
  logger.info(`✓ [enrich] ${invCount} factures générées depuis échéances`);

  const overdueSeeded = await seedVisibleOverdueDueItems(now);
  logger.info(`✓ [enrich] ${overdueSeeded} échéances passées marquées en retard`);

  const taskCount = await seedDueItemTasks(admin);
  logger.info(`✓ [enrich] ${taskCount} tâches échéances`);

  const balanced = await rebalanceOpenDueItems(now);
  logger.info(`✓ [enrich] Rééquilibrage échéances ouvertes — ${JSON.stringify(balanced)}`);

  const finalCounts = {
    dueItems: await DueItem.countDocuments(),
    overdue: await DueItem.countDocuments({ status: "overdue" }),
    ready: await DueItem.countDocuments({ status: "ready" }),
    paid: await DueItem.countDocuments({ status: "paid" }),
    invoices: await Invoice.countDocuments(),
    payments: await Payment.countDocuments(),
    tasks: await Task.countDocuments()
  };
  logger.info(`✓ [enrich] Totaux — ${JSON.stringify(finalCounts)}`);

  if (!force) {
    await markEnriched(admin._id as mongoose.Types.ObjectId);
  }
  logger.info("▶ Enrichissement terminé");
}
