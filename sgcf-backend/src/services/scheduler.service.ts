import mongoose from "mongoose";

import { AIRequest } from "../models/AIRequest";
import { Company } from "../models/Company";
import { CompanyType, type ICompanyTypeDocument } from "../models/CompanyType";
import { DueItem } from "../models/DueItem";
import { Invoice } from "../models/Invoice";
import { buildDueItemsForYear } from "../utils/fiscalCalendar";
import { logger } from "../utils/logger";

export async function markOverdueInvoices(): Promise<number> {
  const result = await Invoice.updateMany(
    {
      status: "sent",
      dueAt: { $lt: new Date() },
      isOverdue: { $ne: true }
    },
    { $set: { isOverdue: true } }
  );
  return result.modifiedCount;
}

export async function generateNewYearDueItems(): Promise<{
  companiesProcessed: number;
  dueItemsGenerated: number;
}> {
  const now = new Date();
  const targetYear = now.getFullYear();

  const companies = await Company.find({ isActive: true }).populate("typeId");

  let companiesProcessed = 0;
  let dueItemsGenerated = 0;

  for (const company of companies) {
    const existing = await DueItem.countDocuments({
      companyId: company._id,
      year: targetYear
    });
    if (existing > 0) {
      continue;
    }

    let typeDoc: ICompanyTypeDocument | null = null;
    const rawType = company.typeId;
    if (rawType !== null && typeof rawType === "object" && "fiscalCalendar" in rawType) {
      typeDoc = rawType as unknown as ICompanyTypeDocument;
    } else {
      typeDoc = await CompanyType.findById(rawType as mongoose.Types.ObjectId);
    }
    if (typeDoc === null) {
      logger.warn("Company type missing for fiscal rollover", { companyId: String(company._id) });
      continue;
    }

    const defaultDecl = typeDoc.fiscalCalendar.declarationAmount;
    const defaultBal = typeDoc.fiscalCalendar.balanceAmount;

    let items;
    try {
      items = buildDueItemsForYear({
        companyId: company.id,
        clientId: company.clientId.toString(),
        year: targetYear,
        fiscalYearStart: company.fiscalYearStart,
        pricingOverride: company.pricingOverride,
        defaultDeclarationAmount: defaultDecl,
        defaultBalanceAmount: defaultBal
      });
    } catch (err: unknown) {
      logger.error("buildDueItemsForYear failed in fiscal rollover", {
        companyId: String(company._id),
        err
      });
      continue;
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

    try {
      await DueItem.insertMany(payloads, { ordered: false });
    } catch (err: unknown) {
      logger.error("DueItem.insertMany failed in fiscal rollover", { companyId: String(company._id), err });
      continue;
    }

    companiesProcessed += 1;
    dueItemsGenerated += payloads.length;
  }

  logger.info("Fiscal year rollover complete", { targetYear, companiesProcessed, dueItemsGenerated });
  return { companiesProcessed, dueItemsGenerated };
}

export async function cleanupStaleAIRequests(): Promise<number> {
  const oneHourAgo = new Date(Date.now() - 3600000);
  const result = await AIRequest.deleteMany({
    status: "pending",
    createdAt: { $lt: oneHourAgo }
  });
  return result.deletedCount;
}
