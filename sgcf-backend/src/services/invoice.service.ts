import mongoose from "mongoose";

import { Client } from "../models/Client";
import { Company } from "../models/Company";
import { DueItem, IDueItemDocument } from "../models/DueItem";
import { Invoice, IInvoiceDocument } from "../models/Invoice";
import { InvoiceCounter } from "../models/InvoiceCounter";
import { Payment, IPaymentDocument } from "../models/Payment";
import { InvoiceStatus, JwtPayload, PaymentMethod } from "../types";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError
} from "../utils/errors";
import { logger } from "../utils/logger";
import * as notificationService from "./notification.service";

const escapeRegex = (value: string): string => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

const resolveClientObjectIdForPortalUser = async (userId: string): Promise<mongoose.Types.ObjectId | null> => {
  const client = await Client.findOne({ userId });
  if (!client) {
    return null;
  }
  return client._id as mongoose.Types.ObjectId;
};

const assertInvoiceVisibleToClient = async (
  invoice: IInvoiceDocument,
  requestingUser: JwtPayload
): Promise<void> => {
  if (requestingUser.role === "client") {
    const cid = await resolveClientObjectIdForPortalUser(requestingUser.userId);
    if (!cid || invoice.clientId.toString() !== cid.toString()) {
      throw new ForbiddenError("Insufficient permissions");
    }
  }
};

const addDays = (date: Date, days: number): Date => {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
};

export const generateInvoiceNumber = async (year: number): Promise<string> => {
  const counter = await InvoiceCounter.findOneAndUpdate(
    { _id: String(year) },
    { $inc: { seq: 1 } },
    { upsert: true, new: true }
  ).exec();

  if (!counter) {
    throw new Error("Failed to allocate invoice number");
  }

  return `INV-${year}-${String(counter.seq).padStart(4, "0")}`;
};

export const createInvoice = async (
  data: {
    dueItemIds: string[];
    taxRate?: number;
    notes?: string;
    dueAt?: Date;
  },
  createdByUserId: string,
  requestingUser: JwtPayload
): Promise<IInvoiceDocument> => {
  for (const id of data.dueItemIds) {
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid due item id");
    }
  }

  const dueItemDocs = await DueItem.find({
    _id: { $in: data.dueItemIds.map((id) => new mongoose.Types.ObjectId(id)) }
  });

  if (dueItemDocs.length !== data.dueItemIds.length) {
    throw new NotFoundError("Due item not found");
  }

  for (const item of dueItemDocs) {
    await assertDueItemForInvoice(item, requestingUser);
  }

  const companyIds = [...new Set(dueItemDocs.map((i) => i.companyId.toString()))];
  if (companyIds.length > 1) {
    throw new BadRequestError("All due items must belong to the same company");
  }

  const notReady = dueItemDocs.filter((i) => i.status !== "ready");
  if (notReady.length > 0) {
    throw new BadRequestError(`${notReady.length} due item(s) are not ready for invoicing`);
  }

  const alreadyInvoiced = dueItemDocs.filter((i) => i.invoiceId !== null && i.invoiceId !== undefined);
  if (alreadyInvoiced.length > 0) {
    throw new ConflictError("Some due items are already linked to an invoice");
  }

  const company = await Company.findById(companyIds[0]);
  if (!company) {
    throw new NotFoundError("Company not found");
  }

  const issuedAt = new Date();
  const year = issuedAt.getFullYear();
  const invoiceNumber = await generateInvoiceNumber(year);

  const items = dueItemDocs.map((i) => ({
    dueItemId: i._id,
    label: i.label,
    amount: i.amount
  }));

  const subtotal = items.reduce((sum, row) => sum + row.amount, 0);
  const taxRate = data.taxRate ?? 19;

  const dueAt = data.dueAt ?? addDays(issuedAt, 30);

  const invoice = await Invoice.create({
    invoiceNumber,
    clientId: company.clientId,
    companyId: company._id,
    items,
    subtotal,
    taxRate,
    taxAmount: 0,
    total: 0,
    status: "draft",
    issuedAt,
    dueAt,
    notes: data.notes?.trim(),
    createdBy: new mongoose.Types.ObjectId(createdByUserId)
  });

  await DueItem.updateMany(
    { _id: { $in: dueItemDocs.map((d) => d._id) } },
    { $set: { status: "invoiced", invoiceId: invoice._id } }
  );

  const full = await Invoice.findById(invoice._id).populate([
    { path: "clientId", select: "firstName lastName email" },
    { path: "companyId", select: "name" },
    { path: "createdBy", select: "name email" }
  ]);
  if (!full) {
    throw new NotFoundError("Invoice not found");
  }

  void notificationService.onInvoiceCreated(full).catch((err: unknown) => {
    logger.error("onInvoiceCreated failed", { err });
  });

  return full;
};

async function assertDueItemForInvoice(
  dueItem: IDueItemDocument,
  requestingUser: JwtPayload
): Promise<void> {
  if (requestingUser.role === "client") {
    const cid = await resolveClientObjectIdForPortalUser(requestingUser.userId);
    if (!cid || dueItem.clientId.toString() !== cid.toString()) {
      throw new ForbiddenError("Insufficient permissions");
    }
  }
}

export const listInvoices = async (
  requestingUser: JwtPayload,
  filters: {
    clientId?: string;
    companyId?: string;
    status?: InvoiceStatus;
    year?: number;
    dateFrom?: Date;
    dateTo?: Date;
    search?: string;
  },
  page: number,
  limit: number
): Promise<{ invoices: IInvoiceDocument[]; total: number }> => {
  const query: Record<string, unknown> = {};

  if (requestingUser.role === "client") {
    const cid = await resolveClientObjectIdForPortalUser(requestingUser.userId);
    if (!cid) {
      return { invoices: [], total: 0 };
    }
    query.clientId = cid;
  } else if (filters.clientId !== undefined) {
    query.clientId = new mongoose.Types.ObjectId(filters.clientId);
  }

  if (filters.companyId !== undefined) {
    query.companyId = new mongoose.Types.ObjectId(filters.companyId);
  }

  if (filters.status !== undefined) {
    query.status = filters.status;
  }

  if (filters.dateFrom !== undefined || filters.dateTo !== undefined) {
    const issued: { $gte?: Date; $lte?: Date } = {};
    if (filters.dateFrom !== undefined) {
      issued.$gte = filters.dateFrom;
    }
    if (filters.dateTo !== undefined) {
      issued.$lte = filters.dateTo;
    }
    query.issuedAt = issued;
  } else if (filters.year !== undefined) {
    const y = filters.year;
    query.issuedAt = {
      $gte: new Date(y, 0, 1),
      $lte: new Date(y, 11, 31, 23, 59, 59, 999)
    };
  }

  if (filters.search !== undefined && filters.search.trim().length > 0) {
    const term = escapeRegex(filters.search.trim());
    query.invoiceNumber = { $regex: term, $options: "i" };
  }

  const skip = (page - 1) * limit;

  const [invoices, total] = await Promise.all([
    Invoice.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate([
        { path: "clientId", select: "firstName lastName email" },
        { path: "companyId", select: "name" },
        { path: "createdBy", select: "name email" }
      ])
      .exec(),
    Invoice.countDocuments(query)
  ]);

  return { invoices, total };
};

export const getInvoiceById = async (id: string, requestingUser: JwtPayload): Promise<IInvoiceDocument> => {
  const invoice = await Invoice.findById(id).populate([
    { path: "clientId", select: "firstName lastName email" },
    { path: "companyId", select: "name" },
    { path: "createdBy", select: "name email" },
    { path: "updatedBy", select: "name email" }
  ]);
  if (!invoice) {
    throw new NotFoundError("Invoice not found");
  }
  await assertInvoiceVisibleToClient(invoice, requestingUser);
  return invoice;
};

export const sendInvoice = async (id: string, updatedByUserId: string): Promise<IInvoiceDocument> => {
  const invoice = await Invoice.findById(id);
  if (!invoice) {
    throw new NotFoundError("Invoice not found");
  }

  if (invoice.status !== "draft") {
    throw new BadRequestError("Only draft invoices can be sent");
  }

  invoice.status = "sent";
  invoice.sentAt = new Date();
  invoice.isOverdue = invoice.dueAt.getTime() < Date.now();
  invoice.updatedBy = new mongoose.Types.ObjectId(updatedByUserId);
  await invoice.save();

  logger.info("Invoice sent", { invoiceId: id });

  const populated = await Invoice.findById(invoice._id).populate([
    { path: "clientId", select: "firstName lastName email" },
    { path: "companyId", select: "name" }
  ]);
  if (!populated) {
    throw new NotFoundError("Invoice not found");
  }

  void notificationService.onInvoiceSent(populated).catch((err: unknown) => {
    logger.error("onInvoiceSent failed", { err });
  });

  return populated;
};

export const cancelInvoice = async (id: string, updatedByUserId: string): Promise<IInvoiceDocument> => {
  const invoice = await Invoice.findById(id);
  if (!invoice) {
    throw new NotFoundError("Invoice not found");
  }

  if (invoice.status !== "draft" && invoice.status !== "sent") {
    throw new BadRequestError("Only draft or sent invoices can be cancelled");
  }

  invoice.status = "cancelled";
  invoice.isOverdue = false;
  invoice.updatedBy = new mongoose.Types.ObjectId(updatedByUserId);
  await invoice.save();

  await DueItem.updateMany(
    { invoiceId: invoice._id },
    { $set: { status: "ready" }, $unset: { invoiceId: 1 } }
  );

  const out = await Invoice.findById(invoice._id);
  if (!out) {
    throw new NotFoundError("Invoice not found");
  }
  return out;
};

export const recordPayment = async (
  invoiceId: string,
  data: {
    amount: number;
    method: PaymentMethod;
    reference?: string;
    paidAt?: Date;
    notes?: string;
  },
  recordedByUserId: string,
  requestingUser: JwtPayload
): Promise<{ invoice: IInvoiceDocument; payment: IPaymentDocument }> => {
  const invoice = await Invoice.findById(invoiceId);
  if (!invoice) {
    throw new NotFoundError("Invoice not found");
  }

  await assertInvoiceVisibleToClient(invoice, requestingUser);

  if (invoice.status !== "sent") {
    throw new BadRequestError("Invoice must be sent before recording payment");
  }

  if (data.amount !== invoice.total) {
    logger.warn("Payment amount differs from invoice total", {
      invoiceId,
      expected: invoice.total,
      received: data.amount
    });
  }

  const paidAt = data.paidAt ?? new Date();

  const payment = await Payment.create({
    invoiceId: invoice._id,
    clientId: invoice.clientId,
    companyId: invoice.companyId,
    amount: data.amount,
    method: data.method,
    reference: data.reference?.trim(),
    paidAt,
    notes: data.notes?.trim(),
    recordedBy: new mongoose.Types.ObjectId(recordedByUserId)
  });

  invoice.status = "paid";
  invoice.paidAt = paidAt;
  invoice.isOverdue = false;
  invoice.updatedBy = new mongoose.Types.ObjectId(recordedByUserId);
  await invoice.save();

  await DueItem.updateMany({ invoiceId: invoice._id }, { $set: { status: "paid" } });

  const populatedInvoice = await Invoice.findById(invoice._id).populate([
    { path: "clientId", select: "firstName lastName email" },
    { path: "companyId", select: "name" }
  ]);
  if (!populatedInvoice) {
    throw new NotFoundError("Invoice not found");
  }

  const populatedPayment = await Payment.findById(payment._id).populate([
    { path: "invoiceId", select: "invoiceNumber total status" },
    { path: "clientId", select: "firstName lastName email" },
    { path: "recordedBy", select: "name email" }
  ]);
  if (!populatedPayment) {
    throw new NotFoundError("Payment not found");
  }

  void notificationService
    .onInvoicePaid(populatedInvoice, {
      paidAt: payment.paidAt,
      method: payment.method
    })
    .catch((err: unknown) => {
      logger.error("onInvoicePaid failed", { err });
    });

  return { invoice: populatedInvoice, payment: populatedPayment };
};

export const getInvoiceSummary = async (
  requestingUser: JwtPayload,
  clientId?: string
): Promise<{
  draft: number;
  sent: number;
  paid: number;
  cancelled: number;
  totalRevenue: number;
  pendingRevenue: number;
  overdueInvoices: number;
}> => {
  const match: Record<string, unknown> = {};

  if (requestingUser.role === "client") {
    const cid = await resolveClientObjectIdForPortalUser(requestingUser.userId);
    if (!cid) {
      return {
        draft: 0,
        sent: 0,
        paid: 0,
        cancelled: 0,
        totalRevenue: 0,
        pendingRevenue: 0,
        overdueInvoices: 0
      };
    }
    match.clientId = cid;
  } else if (clientId !== undefined) {
    match.clientId = new mongoose.Types.ObjectId(clientId);
  }

  const now = new Date();

  const statusRows = await Invoice.aggregate<{ _id: string; count: number; totalAmount: number }>([
    { $match: match },
    {
      $group: {
        _id: "$status",
        count: { $sum: 1 },
        totalAmount: { $sum: "$total" }
      }
    }
  ]);

  const by = new Map<string, { count: number; totalAmount: number }>();
  for (const row of statusRows) {
    by.set(row._id, { count: row.count, totalAmount: row.totalAmount });
  }

  const paidRow = by.get("paid") ?? { count: 0, totalAmount: 0 };
  const sentRow = by.get("sent") ?? { count: 0, totalAmount: 0 };

  const overdueInvoices = await Invoice.countDocuments({
    ...match,
    isOverdue: true
  });

  return {
    draft: by.get("draft")?.count ?? 0,
    sent: sentRow.count,
    paid: paidRow.count,
    cancelled: by.get("cancelled")?.count ?? 0,
    totalRevenue: paidRow.totalAmount,
    pendingRevenue: sentRow.totalAmount,
    overdueInvoices
  };
};
