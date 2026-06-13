import mongoose from "mongoose";

import { CompanyType } from "../models/CompanyType";
import { Client } from "../models/Client";
import { Company, ICompanyDocument, validateEmbeddedCompanyPricing } from "../models/Company";
import { DueItem, IDueItemDocument } from "../models/DueItem";
import { IPricingOverride, JwtPayload } from "../types";
import { AppError, BadRequestError, ConflictError, ForbiddenError, NotFoundError, ValidationError } from "../utils/errors";
import { buildDueItemsForYear } from "../utils/fiscalCalendar";
import { logger } from "../utils/logger";
import * as notificationService from "./notification.service";

const escapeRegex = (value: string): string => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

const isTransactionUnsupportedError = (err: unknown): boolean => {
  if (err === null || typeof err !== "object") {
    return false;
  }
  const e = err as { message?: string; code?: number; codeName?: string };
  const msg = typeof e.message === "string" ? e.message : "";
  return (
    e.code === 20 ||
    e.codeName === "IllegalOperation" ||
    msg.includes("replica set") ||
    msg.includes("Transaction numbers are only allowed") ||
    msg.includes("multi-document transactions")
  );
};

const resolveClientObjectIdForPortalUser = async (userId: string): Promise<mongoose.Types.ObjectId | null> => {
  const client = await Client.findOne({ userId });
  if (!client) {
    return null;
  }
  return client._id as mongoose.Types.ObjectId;
};

const assertCompanyVisibleToUser = async (
  company: ICompanyDocument,
  requestingUser: JwtPayload
): Promise<void> => {
  if (requestingUser.role === "client") {
    const cid = await resolveClientObjectIdForPortalUser(requestingUser.userId);
    if (!cid || company.clientId.toString() !== cid.toString()) {
      throw new ForbiddenError("Insufficient permissions");
    }
  }
};

export const createCompany = async (
  data: {
    name: string;
    taxId?: string;
    address?: string;
    phone?: string;
    email?: string;
    clientId: string;
    typeId: string;
    fiscalYearStart?: number;
    pricingOverride?: IPricingOverride;
  },
  createdByUserId: string
): Promise<{ company: ICompanyDocument; generatedDueItems: number }> => {
  const clientDoc = await Client.findById(data.clientId);
  if (!clientDoc) {
    throw new NotFoundError("Client not found");
  }
  if (!clientDoc.isActive) {
    throw new NotFoundError("Client not found");
  }

  const typeDoc = await CompanyType.findById(data.typeId);
  if (!typeDoc) {
    throw new NotFoundError("Company type not found");
  }
  if (!typeDoc.isActive) {
    throw new BadRequestError("Company type is deactivated");
  }

  const trimmedName = data.name.trim();
  const duplicate = await Company.findOne({
    clientId: data.clientId,
    name: trimmedName
  });
  if (duplicate) {
    throw new ConflictError("A company with this name already exists for this client");
  }

  const pricingOverride: IPricingOverride = data.pricingOverride ?? { mode: "default" };
  try {
    validateEmbeddedCompanyPricing(pricingOverride);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Invalid pricing override";
    throw new ValidationError(message);
  }

  const fiscalYearStart = data.fiscalYearStart ?? 1;
  const now = new Date();
  const currentYear = now.getFullYear();

  const defaultDecl = typeDoc.fiscalCalendar.declarationAmount;
  const defaultBal = typeDoc.fiscalCalendar.balanceAmount;

  const companyPayload = {
    name: trimmedName,
    taxId: data.taxId?.trim(),
    address: data.address?.trim(),
    phone: data.phone?.trim(),
    email: data.email?.trim(),
    clientId: new mongoose.Types.ObjectId(data.clientId),
    typeId: new mongoose.Types.ObjectId(data.typeId),
    fiscalYearStart,
    pricingOverride,
    createdBy: new mongoose.Types.ObjectId(createdByUserId)
  };

  let company: ICompanyDocument | undefined;
  let generatedCount = 0;

  const insertDueItems = async (c: ICompanyDocument, session: mongoose.ClientSession | null): Promise<number> => {
    let items;
    try {
      items = buildDueItemsForYear({
        companyId: c.id,
        clientId: data.clientId,
        year: currentYear,
        fiscalYearStart: c.fiscalYearStart,
        pricingOverride: c.pricingOverride,
        defaultDeclarationAmount: defaultDecl,
        defaultBalanceAmount: defaultBal
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to build due items";
      throw new ValidationError(message);
    }

    const payloads = items.map((item) => ({
      companyId: c._id,
      clientId: c.clientId,
      type: item.type,
      label: item.label,
      dueDate: item.dueDate,
      amount: item.amount,
      status: item.status,
      year: item.year,
      month: item.month === undefined || item.month === null ? null : item.month
    }));

    const opts = session ? { session, ordered: false as const } : { ordered: false as const };
    await DueItem.insertMany(payloads, opts);
    return payloads.length;
  };

  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const created = await Company.create([companyPayload], { session });
      company = created[0];
      generatedCount = await insertDueItems(company, session);
    });
  } catch (err: unknown) {
    if (isTransactionUnsupportedError(err)) {
      logger.warn("MongoDB transactions unavailable, using non-transactional company creation", {
        error: err instanceof Error ? err.message : String(err)
      });
      company = await Company.create(companyPayload);
      try {
        generatedCount = await insertDueItems(company, null);
      } catch (inner: unknown) {
        await Company.findByIdAndDelete(company._id);
        const message = inner instanceof Error ? inner.message : "Failed to create due items";
        throw new AppError(message, 500);
      }
    } else {
      throw err;
    }
  } finally {
    await session.endSession();
  }

  if (!company) {
    throw new AppError("Company creation failed", 500);
  }

  // Save clientId string BEFORE populate() replaces the ObjectId with a populated document
  const clientIdStr = (company.clientId as mongoose.Types.ObjectId).toString();

  await company.populate([
    { path: "typeId", select: "name fiscalCalendar" },
    { path: "clientId", select: "firstName lastName email" }
  ]);

  try {
    const { createDefaultFolders } = require("./document.service") as typeof import("./document.service");
    await createDefaultFolders(String(company._id), clientIdStr, createdByUserId);
  } catch (err: unknown) {
    logger.warn("Failed to create default folders", { err });
  }

  void notificationService
    .onCompanyCreated({ _id: company._id as mongoose.Types.ObjectId, name: company.name })
    .catch((err: unknown) => {
      logger.error("onCompanyCreated failed", { err });
    });

  return { company, generatedDueItems: generatedCount };
};

export const listCompanies = async (
  requestingUser: JwtPayload,
  filters: {
    clientId?: string;
    typeId?: string;
    isActive?: boolean;
    includeInactive?: boolean;
    search?: string;
  },
  page: number,
  limit: number
): Promise<{ companies: ICompanyDocument[]; total: number }> => {
  const query: Record<string, unknown> = {};

  if (requestingUser.role === "client") {
    const cid = await resolveClientObjectIdForPortalUser(requestingUser.userId);
    if (!cid) {
      return { companies: [], total: 0 };
    }
    query.clientId = cid;
  } else if (filters.clientId !== undefined) {
    query.clientId = new mongoose.Types.ObjectId(filters.clientId);
  }

  if (filters.typeId !== undefined) {
    query.typeId = new mongoose.Types.ObjectId(filters.typeId);
  }

  if (filters.isActive !== undefined) {
    query.isActive = filters.isActive;
  } else if (!filters.includeInactive) {
    query.isActive = true;
  }

  if (filters.search !== undefined && filters.search.trim().length > 0) {
    const term = escapeRegex(filters.search.trim());
    query.name = { $regex: term, $options: "i" };
  }

  const skip = (page - 1) * limit;

  const [companies, total] = await Promise.all([
    Company.find(query)
      .sort({ name: 1 })
      .skip(skip)
      .limit(limit)
      .populate([{ path: "typeId", select: "name fiscalCalendar" }, { path: "clientId", select: "firstName lastName email" }])
      .exec(),
    Company.countDocuments(query)
  ]);

  return { companies, total };
};

export const getCompanyById = async (
  id: string,
  requestingUser: JwtPayload
): Promise<ICompanyDocument> => {
  const company = await Company.findById(id).populate([
    { path: "typeId", select: "name fiscalCalendar" },
    { path: "clientId", select: "firstName lastName email" }
  ]);
  if (!company) {
    throw new NotFoundError("Company not found");
  }
  await assertCompanyVisibleToUser(company, requestingUser);
  return company;
};

export const updateCompany = async (
  id: string,
  data: Partial<{
    name: string;
    taxId: string;
    address: string;
    phone: string;
    email: string;
    fiscalYearStart: number;
    isActive: boolean;
    clientId: string;
    typeId: string;
  }>,
  updatedByUserId: string
): Promise<ICompanyDocument> => {
  if (data.clientId !== undefined || data.typeId !== undefined) {
    throw new BadRequestError("Cannot change clientId or typeId after creation");
  }

  const company = await Company.findById(id);
  if (!company) {
    throw new NotFoundError("Company not found");
  }

  if (data.name !== undefined) {
    const trimmed = data.name.trim();
    const taken = await Company.findOne({
      clientId: company.clientId,
      name: trimmed,
      _id: { $ne: company._id }
    });
    if (taken) {
      throw new ConflictError("A company with this name already exists for this client");
    }
    company.name = trimmed;
  }

  if (data.taxId !== undefined) {
    company.taxId = data.taxId.trim();
  }
  if (data.address !== undefined) {
    company.address = data.address.trim();
  }
  if (data.phone !== undefined) {
    company.phone = data.phone.trim();
  }
  if (data.email !== undefined) {
    company.email = data.email.trim();
  }
  if (data.fiscalYearStart !== undefined) {
    company.fiscalYearStart = data.fiscalYearStart;
  }
  if (data.isActive !== undefined) {
    company.isActive = data.isActive;
  }

  company.updatedBy = new mongoose.Types.ObjectId(updatedByUserId);
  await company.save();
  return company;
};

export const updatePricingOverride = async (
  id: string,
  pricingOverride: IPricingOverride,
  updatedByUserId: string
): Promise<ICompanyDocument> => {
  try {
    validateEmbeddedCompanyPricing(pricingOverride);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Invalid pricing override";
    throw new ValidationError(message);
  }

  const company = await Company.findById(id);
  if (!company) {
    throw new NotFoundError("Company not found");
  }

  company.pricingOverride = pricingOverride;
  company.updatedBy = new mongoose.Types.ObjectId(updatedByUserId);
  await company.save();

  // NOTE: This does NOT regenerate existing DueItems.
  // Use regenerateDueItems() to apply new pricing to pending due items.

  return company;
};

export const regenerateDueItems = async (
  id: string,
  _requestingUserId: string
): Promise<{ deleted: number; generated: number }> => {
  const company = await Company.findById(id);
  if (!company) {
    throw new NotFoundError("Company not found");
  }

  const typeDoc = await CompanyType.findById(company.typeId);
  if (!typeDoc) {
    throw new NotFoundError("Company type not found");
  }

  const del = await DueItem.deleteMany({
    companyId: company._id,
    status: { $in: ["pending", "overdue"] }
  });

  const now = new Date();
  const currentYear = now.getFullYear();

  let items;
  try {
    items = buildDueItemsForYear({
      companyId: company.id,
      clientId: company.clientId.toString(),
      year: currentYear,
      fiscalYearStart: company.fiscalYearStart,
      pricingOverride: company.pricingOverride,
      defaultDeclarationAmount: typeDoc.fiscalCalendar.declarationAmount,
      defaultBalanceAmount: typeDoc.fiscalCalendar.balanceAmount
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to build due items";
    throw new ValidationError(message);
  }

  const payloads = items.map((item) => ({
    companyId: company._id,
    clientId: company.clientId,
    type: item.type,
    label: item.label,
    dueDate: item.dueDate,
    amount: item.amount,
    status: item.status,
    year: item.year,
    month: item.month === undefined || item.month === null ? null : item.month
  }));

  await DueItem.insertMany(payloads, { ordered: false });

  return { deleted: del.deletedCount, generated: payloads.length };
};

export const deactivateCompany = async (id: string, updatedByUserId: string): Promise<ICompanyDocument> => {
  const company = await Company.findById(id);
  if (!company) {
    throw new NotFoundError("Company not found");
  }
  company.isActive = false;
  company.updatedBy = new mongoose.Types.ObjectId(updatedByUserId);
  await company.save();
  return company;
};

export const reactivateCompany = async (id: string, updatedByUserId: string): Promise<ICompanyDocument> => {
  const company = await Company.findById(id);
  if (!company) {
    throw new NotFoundError("Company not found");
  }
  company.isActive = true;
  company.updatedBy = new mongoose.Types.ObjectId(updatedByUserId);
  await company.save();
  return company;
};

export const listDueItemsForCompany = async (
  companyId: string,
  requestingUser: JwtPayload,
  filters: { status?: string; type?: string; year?: number },
  page: number,
  limit: number
): Promise<{ dueItems: IDueItemDocument[]; total: number }> => {
  const company = await Company.findById(companyId);
  if (!company) {
    throw new NotFoundError("Company not found");
  }
  await assertCompanyVisibleToUser(company, requestingUser);

  const query: Record<string, unknown> = { companyId: company._id };

  if (filters.status !== undefined) {
    query.status = filters.status;
  }
  if (filters.type !== undefined) {
    query.type = filters.type;
  }
  if (filters.year !== undefined) {
    query.year = filters.year;
  }

  const skip = (page - 1) * limit;

  const [dueItems, total] = await Promise.all([
    DueItem.find(query).sort({ dueDate: 1 }).skip(skip).limit(limit).exec(),
    DueItem.countDocuments(query)
  ]);

  return { dueItems, total };
};
