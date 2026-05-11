import mongoose from "mongoose";

import { Client } from "../models/Client";
import { DueItem } from "../models/DueItem";
import { Invoice } from "../models/Invoice";
import { Payment, IPaymentDocument } from "../models/Payment";
import { JwtPayload } from "../types";
import { ForbiddenError, NotFoundError } from "../utils/errors";
import { logger } from "../utils/logger";

const resolveClientObjectIdForPortalUser = async (userId: string): Promise<mongoose.Types.ObjectId | null> => {
  const client = await Client.findOne({ userId });
  if (!client) {
    return null;
  }
  return client._id as mongoose.Types.ObjectId;
};

const assertPaymentVisibleToClient = async (
  payment: IPaymentDocument,
  requestingUser: JwtPayload
): Promise<void> => {
  if (requestingUser.role === "client") {
    const cid = await resolveClientObjectIdForPortalUser(requestingUser.userId);
    if (!cid || payment.clientId.toString() !== cid.toString()) {
      throw new ForbiddenError("Insufficient permissions");
    }
  }
};

export const listPayments = async (
  requestingUser: JwtPayload,
  filters: {
    clientId?: string;
    companyId?: string;
    invoiceId?: string;
    method?: string;
    dateFrom?: Date;
    dateTo?: Date;
  },
  page: number,
  limit: number
): Promise<{ payments: IPaymentDocument[]; total: number }> => {
  const query: Record<string, unknown> = {};

  if (requestingUser.role === "client") {
    const cid = await resolveClientObjectIdForPortalUser(requestingUser.userId);
    if (!cid) {
      return { payments: [], total: 0 };
    }
    query.clientId = cid;
  } else if (filters.clientId !== undefined) {
    query.clientId = new mongoose.Types.ObjectId(filters.clientId);
  }

  if (filters.companyId !== undefined) {
    query.companyId = new mongoose.Types.ObjectId(filters.companyId);
  }

  if (filters.invoiceId !== undefined) {
    query.invoiceId = new mongoose.Types.ObjectId(filters.invoiceId);
  }

  if (filters.method !== undefined) {
    query.method = filters.method;
  }

  if (filters.dateFrom !== undefined || filters.dateTo !== undefined) {
    const range: { $gte?: Date; $lte?: Date } = {};
    if (filters.dateFrom !== undefined) {
      range.$gte = filters.dateFrom;
    }
    if (filters.dateTo !== undefined) {
      range.$lte = filters.dateTo;
    }
    query.paidAt = range;
  }

  const skip = (page - 1) * limit;

  const [payments, total] = await Promise.all([
    Payment.find(query)
      .sort({ paidAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate([
        { path: "invoiceId", select: "invoiceNumber total status" },
        { path: "clientId", select: "firstName lastName email" },
        { path: "recordedBy", select: "name email" }
      ])
      .exec(),
    Payment.countDocuments(query)
  ]);

  return { payments, total };
};

export const getPaymentById = async (id: string, requestingUser: JwtPayload): Promise<IPaymentDocument> => {
  const payment = await Payment.findById(id).populate([
    { path: "invoiceId", select: "invoiceNumber total status" },
    { path: "clientId", select: "firstName lastName email" },
    { path: "recordedBy", select: "name email" }
  ]);
  if (!payment) {
    throw new NotFoundError("Payment not found");
  }
  await assertPaymentVisibleToClient(payment, requestingUser);
  return payment;
};

export const deletePayment = async (id: string, requestingUser: JwtPayload): Promise<void> => {
  if (requestingUser.role !== "admin") {
    throw new ForbiddenError("Insufficient permissions");
  }

  const payment = await Payment.findById(id);
  if (!payment) {
    throw new NotFoundError("Payment not found");
  }

  const invoice = await Invoice.findById(payment.invoiceId);
  if (!invoice) {
    await Payment.findByIdAndDelete(id);
    return;
  }

  if (invoice.status !== "paid") {
    await Payment.findByIdAndDelete(id);
    return;
  }

  invoice.status = "sent";
  invoice.paidAt = null;
  await invoice.save();

  await DueItem.updateMany({ invoiceId: invoice._id }, { $set: { status: "invoiced" } });

  await Payment.findByIdAndDelete(id);

  logger.warn("Payment deleted — invoice reverted to sent and due items to invoiced", {
    paymentId: id,
    invoiceId: invoice.id,
    performedBy: requestingUser.userId
  });
};
