import mongoose from "mongoose";

import { CompanyType, ICompanyTypeDocument } from "../models/CompanyType";
import {
  BadRequestError,
  ConflictError,
  NotFoundError
} from "../utils/errors";

/** Escapes special regex characters in a user-provided search string. */
const escapeRegex = (value: string): string => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

/**
 * Counts active companies linked to this type. When the Company model is not
 * registered yet (Part 3 standalone), returns 0 so types remain manageable.
 */
async function getCompanyCount(typeId: string): Promise<number> {
  try {
    const Company = mongoose.model("Company");
    return await Company.countDocuments({
      typeId: new mongoose.Types.ObjectId(typeId),
      isActive: true
    });
  } catch {
    return 0;
  }
}

export type CompanyTypeWithCount = ICompanyTypeDocument & { companiesCount: number };

export const createCompanyType = async (
  data: {
    name: string;
    description?: string;
    declarationAmount: number;
    balanceAmount: number;
  },
  createdByUserId: string
): Promise<ICompanyTypeDocument> => {
  const trimmedName = data.name.trim();
  const escaped = escapeRegex(trimmedName);
  const existing = await CompanyType.findOne({
    name: { $regex: new RegExp(`^${escaped}$`, "i") }
  });
  if (existing) {
    throw new ConflictError("A company type with this name already exists");
  }

  return CompanyType.create({
    name: trimmedName,
    description: data.description?.trim(),
    fiscalCalendar: {
      declarationAmount: data.declarationAmount,
      balanceAmount: data.balanceAmount
    },
    createdBy: new mongoose.Types.ObjectId(createdByUserId)
  });
};

export const listCompanyTypes = async (
  filters: { isActive?: boolean; search?: string },
  page: number,
  limit: number
): Promise<{ types: CompanyTypeWithCount[]; total: number }> => {
  const query: Record<string, unknown> = {};

  if (filters.isActive !== undefined) {
    query.isActive = filters.isActive;
  }

  if (filters.search !== undefined && filters.search.trim().length > 0) {
    const term = escapeRegex(filters.search.trim());
    query.name = { $regex: term, $options: "i" };
  }

  const skip = (page - 1) * limit;

  const [docs, total] = await Promise.all([
    CompanyType.find(query).sort({ name: 1 }).skip(skip).limit(limit).exec(),
    CompanyType.countDocuments(query)
  ]);

  const counts = await Promise.all(docs.map((doc) => getCompanyCount(doc.id)));

  const types: CompanyTypeWithCount[] = docs.map((doc, index) => {
    const plain = doc.toObject();
    const withCount: CompanyTypeWithCount = Object.assign(plain, {
      companiesCount: counts[index]
    }) as CompanyTypeWithCount;
    return withCount;
  });

  return { types, total };
};

export const getCompanyTypeById = async (id: string): Promise<CompanyTypeWithCount> => {
  if (!mongoose.isValidObjectId(id)) {
    throw new BadRequestError("Invalid ID format");
  }

  const doc = await CompanyType.findById(id);
  if (!doc) {
    throw new NotFoundError("Company type not found");
  }

  const companiesCount = await getCompanyCount(doc.id);
  const plain = doc.toObject();
  return Object.assign(plain, { companiesCount }) as CompanyTypeWithCount;
};

export const updateCompanyType = async (
  id: string,
  data: Partial<{
    name: string;
    description: string;
    declarationAmount: number;
    balanceAmount: number;
    isActive: boolean;
  }>,
  updatedByUserId: string
): Promise<ICompanyTypeDocument> => {
  const type = await CompanyType.findById(id);
  if (!type) {
    throw new NotFoundError("Company type not found");
  }

  if (data.name !== undefined) {
    const trimmedName = data.name.trim();
    const escaped = escapeRegex(trimmedName);
    const taken = await CompanyType.findOne({
      name: { $regex: new RegExp(`^${escaped}$`, "i") },
      _id: { $ne: type._id }
    });
    if (taken) {
      throw new ConflictError("A company type with this name already exists");
    }
    type.name = trimmedName;
  }

  if (data.description !== undefined) {
    type.description = data.description.trim();
  }

  if (data.declarationAmount !== undefined) {
    type.fiscalCalendar.declarationAmount = data.declarationAmount;
  }

  if (data.balanceAmount !== undefined) {
    type.fiscalCalendar.balanceAmount = data.balanceAmount;
  }

  if (data.isActive !== undefined) {
    type.isActive = data.isActive;
  }

  type.updatedBy = new mongoose.Types.ObjectId(updatedByUserId);
  type.markModified("fiscalCalendar");

  // NOTE: Changing amounts does NOT retroactively update
  // DueItems already generated for existing companies.
  // Changes apply only to companies created after this update.

  await type.save();
  return type;
};

export const deleteCompanyType = async (id: string): Promise<void> => {
  const type = await CompanyType.findById(id);
  if (!type) {
    throw new NotFoundError("Company type not found");
  }

  const count = await getCompanyCount(id);
  if (count > 0) {
    throw new ConflictError(
      `Cannot delete type: ${count} ${count === 1 ? "company is" : "companies are"} using it`
    );
  }

  await CompanyType.findByIdAndDelete(id);
};

export const getCompanyTypeStats = async (): Promise<{
  total: number;
  active: number;
  inactive: number;
  totalCompaniesLinked: number;
}> => {
  const total = await CompanyType.countDocuments();
  const active = await CompanyType.countDocuments({ isActive: true });
  const inactive = total - active;

  const ids = await CompanyType.find().select("_id").lean().exec();
  const counts = await Promise.all(ids.map((row) => getCompanyCount(String(row._id))));
  const totalCompaniesLinked = counts.reduce((sum, n) => sum + n, 0);

  return { total, active, inactive, totalCompaniesLinked };
};
