import mongoose from "mongoose";

import { DueItem } from "../models/DueItem";
import { Invoice } from "../models/Invoice";
import { Notification, NotificationType } from "../models/Notification";
import { User } from "../models/User";
import * as emailTemplates from "../utils/emailTemplates";
import { logger } from "../utils/logger";
import * as emailService from "./email.service";
import type { PaymentMethod } from "../types";

const remindedToday = new Map<string, string>();

export async function createNotification(data: {
  userId: string | string[];
  title: string;
  message: string;
  type: NotificationType;
  resourceType?: string;
  resourceId?: string;
}): Promise<void> {
  try {
    const ids = Array.isArray(data.userId) ? data.userId : [data.userId];
    if (ids.length === 0) {
      return;
    }
    const docs = ids.map((uid) => ({
      userId: new mongoose.Types.ObjectId(uid),
      title: data.title,
      message: data.message,
      type: data.type,
      resourceType: data.resourceType,
      resourceId: data.resourceId,
      isRead: false
    }));
    if (docs.length === 1) {
      await Notification.create(docs[0]);
    } else {
      await Notification.insertMany(docs);
    }
  } catch (err: unknown) {
    logger.error("createNotification failed", { err });
  }
}

export async function getAllManagerIds(): Promise<string[]> {
  const users = await User.find({
    role: { $in: ["admin", "manager"] },
    isActive: true
  })
    .select("_id")
    .lean()
    .exec();
  return users.map((u) => String(u._id));
}

async function getManagerAndEmployeeIds(): Promise<string[]> {
  const users = await User.find({
    role: { $in: ["admin", "manager", "employee"] },
    isActive: true
  })
    .select("_id")
    .lean()
    .exec();
  return users.map((u) => String(u._id));
}

function formatDateSimple(d: Date): string {
  return emailTemplates.formatDate(d);
}

function paymentMethodLabel(m: PaymentMethod): string {
  const map: Record<PaymentMethod, string> = {
    cash: "Espèces",
    bank_transfer: "Virement bancaire",
    check: "Chèque",
    other: "Autre"
  };
  return map[m] ?? m;
}

interface ClientLike {
  _id: mongoose.Types.ObjectId;
  email: string;
  firstName: string;
  lastName: string;
  userId?: mongoose.Types.ObjectId | null;
}

interface CompanyLike {
  name: string;
}

export async function onInvoiceSent(invoice: {
  _id: unknown;
  invoiceNumber: string;
  clientId: unknown;
  companyId: unknown;
  issuedAt: Date;
  dueAt: Date;
  total: number;
  items: Array<{ label: string; amount: number }>;
}): Promise<void> {
  const client = invoice.clientId as ClientLike;
  const company = invoice.companyId as CompanyLike;
  const clientName = `${client.firstName} ${client.lastName}`.trim();

  const html = emailTemplates.invoiceSentEmail({
    invoiceNumber: invoice.invoiceNumber,
    clientName,
    companyName: company.name,
    issuedAt: invoice.issuedAt,
    dueAt: invoice.dueAt,
    total: invoice.total,
    items: invoice.items
  });

  await emailService
    .sendEmail({
      to: client.email,
      subject: `Facture ${invoice.invoiceNumber} — Cabinet SGCF`,
      html
    })
    .catch((err: unknown) => logger.error("Email onInvoiceSent failed", { err }));

  if (client.userId !== null && client.userId !== undefined) {
    await createNotification({
      userId: client.userId.toString(),
      title: `Facture ${invoice.invoiceNumber} disponible`,
      message: `Votre facture de ${invoice.total.toFixed(2)} DT est disponible. Échéance : ${formatDateSimple(invoice.dueAt)}`,
      type: "invoice_sent",
      resourceType: "Invoice",
      resourceId: String(invoice._id)
    });
  }
}

export async function onInvoiceCreated(invoice: {
  _id: unknown;
  invoiceNumber: string;
  clientId: unknown;
  total: number;
  dueAt: Date;
}): Promise<void> {
  const client = invoice.clientId as ClientLike;
  if (client.userId === null || client.userId === undefined) {
    return;
  }
  await createNotification({
    userId: client.userId.toString(),
    title: `Nouvelle facture ${invoice.invoiceNumber}`,
    message: `Une facture de ${invoice.total.toFixed(2)} DT a été créée. Échéance : ${formatDateSimple(invoice.dueAt)}`,
    type: "invoice_created",
    resourceType: "Invoice",
    resourceId: String(invoice._id)
  });
}

interface InvoicePaidClient extends ClientLike {}
interface InvoicePaidCompany extends CompanyLike {}

export async function onInvoicePaid(
  invoice: {
    _id: unknown;
    invoiceNumber: string;
    clientId: unknown;
    companyId: unknown;
    total: number;
  },
  payment: {
    paidAt: Date;
    method: PaymentMethod;
  }
): Promise<void> {
  const client = invoice.clientId as InvoicePaidClient;
  const company = invoice.companyId as InvoicePaidCompany;
  const clientName = `${client.firstName} ${client.lastName}`.trim();

  const html = emailTemplates.invoicePaidEmail({
    invoiceNumber: invoice.invoiceNumber,
    clientName,
    companyName: company.name,
    total: invoice.total,
    paidAt: payment.paidAt,
    method: paymentMethodLabel(payment.method)
  });

  await emailService
    .sendEmail({
      to: client.email,
      subject: `Paiement confirmé — ${invoice.invoiceNumber}`,
      html
    })
    .catch((err: unknown) => logger.error("Email onInvoicePaid failed", { err }));

  const managerIds = await getAllManagerIds();
  if (managerIds.length > 0) {
    await createNotification({
      userId: managerIds,
      title: "Paiement enregistré",
      message: `La facture ${invoice.invoiceNumber} (${invoice.total.toFixed(2)} DT) a été payée.`,
      type: "invoice_paid",
      resourceType: "Invoice",
      resourceId: String(invoice._id)
    });
  }
}

export async function onTaskAssigned(
  task: {
    _id: unknown;
    title: string;
    priority: string;
    dueDate?: Date;
    companyId?: unknown;
  },
  newAssigneeIds: string[]
): Promise<void> {
  if (newAssigneeIds.length === 0) {
    return;
  }
  const users = await User.find({ _id: { $in: newAssigneeIds.map((id) => new mongoose.Types.ObjectId(id)) } })
    .select("name email")
    .lean()
    .exec();

  let companyName: string | undefined;
  if (task.companyId !== undefined && task.companyId !== null) {
    const co = task.companyId as { name?: string };
    if (typeof co.name === "string") {
      companyName = co.name;
    }
  }

  for (const u of users) {
    const uid = String(u._id);
    const html = emailTemplates.taskAssignedEmail({
      assigneeName: u.name,
      taskTitle: task.title,
      priority: task.priority,
      dueDate: task.dueDate,
      companyName
    });
    if (typeof u.email === "string" && u.email.length > 0) {
      await emailService
        .sendEmail({
          to: u.email,
          subject: `Nouvelle tâche : ${task.title}`,
          html
        })
        .catch((err: unknown) => logger.error("Email onTaskAssigned failed", { err }));
    }
    await createNotification({
      userId: uid,
      title: "Tâche assignée",
      message: `La tâche « ${task.title} » vous a été assignée.`,
      type: "task_assigned",
      resourceType: "Task",
      resourceId: String(task._id)
    });
  }
}

export async function onDocumentUploaded(
  document: { _id: unknown; name: string; companyId: unknown; clientId: unknown },
  uploader: { role: string }
): Promise<void> {
  if (uploader.role === "client") {
    return;
  }
  const user = await User.findOne({
    clientId:
      document.clientId instanceof mongoose.Types.ObjectId
        ? document.clientId
        : new mongoose.Types.ObjectId(String(document.clientId)),
    role: "client",
    isActive: true
  })
    .select("_id")
    .lean()
    .exec();
  if (user === null) {
    return;
  }
  await createNotification({
    userId: String(user._id),
    title: "Nouveau document disponible",
    message: `${document.name} a été ajouté à votre dossier`,
    type: "document_uploaded",
    resourceType: "Document",
    resourceId: String(document._id)
  });
}

export async function onCompanyCreated(company: {
  _id: unknown;
  name: string;
}): Promise<void> {
  const managerIds = await getAllManagerIds();
  if (managerIds.length === 0) {
    return;
  }
  await createNotification({
    userId: managerIds,
    title: "Nouvelle société créée",
    message: `La société « ${company.name} » a été ajoutée au système`,
    type: "company_created",
    resourceType: "Company",
    resourceId: String(company._id)
  });
}

export async function onUserCreated(user: {
  _id: unknown;
  name: string;
  email: string;
  role: string;
}): Promise<void> {
  const html = emailTemplates.welcomeEmail(user.name, user.email);
  await emailService
    .sendEmail({
      to: user.email,
      subject: "Bienvenue sur SGCF",
      html
    })
    .catch((err: unknown) => logger.error("Email onUserCreated failed", { err }));

  await createNotification({
    userId: String(user._id),
    title: `Bienvenue, ${user.name} !`,
    message: "Votre compte SGCF a été créé avec succès.",
    type: "welcome"
  });
}

export async function sendOverdueReminders(): Promise<{
  dueItemReminders: number;
  invoiceReminders: number;
}> {
  const today = new Date().toISOString().slice(0, 10);
  let dueItemReminders = 0;
  let invoiceReminders = 0;

  const overdueItems = await DueItem.find({ status: "overdue" })
    .populate("clientId", "email firstName lastName")
    .populate("companyId", "name")
    .lean()
    .exec();

  type PopClient = { email: string; firstName: string; lastName: string };
  type PopCo = { name: string };

  const byClient = new Map<
    string,
    {
      client: PopClient;
      companyName: string;
      items: Array<{ label: string; amount: number; dueDate: Date }>;
    }
  >();

  for (const row of overdueItems) {
    const rawClient = row.clientId as unknown as PopClient & { _id?: mongoose.Types.ObjectId };
    const cid =
      rawClient._id !== undefined ? String(rawClient._id) : String(row.clientId);
    const client = rawClient;
    const company = row.companyId as unknown as PopCo;
    if (!byClient.has(cid)) {
      byClient.set(cid, {
        client,
        companyName: company.name,
        items: []
      });
    }
    const g = byClient.get(cid);
    if (g !== undefined) {
      g.items.push({
        label: row.label,
        amount: row.amount,
        dueDate: row.dueDate
      });
    }
  }

  const staffIds = await getManagerAndEmployeeIds();

  for (const [clientId, group] of byClient) {
    if (remindedToday.get(clientId) === today) {
      continue;
    }
    const clientName = `${group.client.firstName} ${group.client.lastName}`.trim();
    const html = emailTemplates.dueItemOverdueEmail({
      clientName,
      companyName: group.companyName,
      items: group.items
    });
    await emailService
      .sendEmail({
        to: group.client.email,
        subject: "Échéances fiscales en retard — Cabinet SGCF",
        html
      })
      .catch((err: unknown) => logger.error("dueItem overdue email failed", { err }));

    if (staffIds.length > 0) {
      await createNotification({
        userId: staffIds,
        title: "Échéances en retard (client)",
        message: `Le client ${clientName} a des échéances fiscales en retard.`,
        type: "due_item_overdue",
        resourceType: "DueItem",
        resourceId: clientId
      });
    }
    remindedToday.set(clientId, today);
    dueItemReminders += 1;
  }

  const overdueInvoices = await Invoice.find({
    isOverdue: true,
    status: "sent"
  })
    .populate("clientId", "email firstName lastName")
    .populate("companyId", "name")
    .lean()
    .exec();

  const managerIdsForInvoices = await getAllManagerIds();

  for (const inv of overdueInvoices) {
    const clientDoc = inv.clientId as unknown as PopClient & { _id: mongoose.Types.ObjectId };
    const companyDoc = inv.companyId as unknown as PopCo;
    const clientIdStr = String(clientDoc._id);
    const key = `inv-${clientIdStr}`;
    if (remindedToday.get(key) === today) {
      continue;
    }
    const clientName = `${clientDoc.firstName} ${clientDoc.lastName}`.trim();
    const html = emailTemplates.invoiceOverdueEmail({
      invoiceNumber: inv.invoiceNumber,
      clientName,
      companyName: companyDoc.name,
      total: inv.total,
      dueAt: inv.dueAt
    });
    await emailService
      .sendEmail({
        to: clientDoc.email,
        subject: `Facture en retard — ${inv.invoiceNumber}`,
        html
      })
      .catch((err: unknown) => logger.error("invoice overdue email failed", { err }));

    const notifyUserIds: string[] = [];
    const portal = await User.findOne({ clientId: new mongoose.Types.ObjectId(clientIdStr), role: "client", isActive: true })
      .select("_id")
      .lean()
      .exec();
    if (portal !== null) {
      notifyUserIds.push(String(portal._id));
    }
    notifyUserIds.push(...managerIdsForInvoices);
    const unique = [...new Set(notifyUserIds)];
    if (unique.length > 0) {
      await createNotification({
        userId: unique,
        title: `Facture ${inv.invoiceNumber} en retard`,
        message: `La facture de ${inv.total.toFixed(2)} DT pour ${companyDoc.name} est en retard.`,
        type: "invoice_overdue",
        resourceType: "Invoice",
        resourceId: String(inv._id)
      });
    }
    remindedToday.set(key, today);
    invoiceReminders += 1;
  }

  return { dueItemReminders, invoiceReminders };
}
