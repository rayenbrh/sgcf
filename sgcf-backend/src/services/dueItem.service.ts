import mongoose from "mongoose";

import { Client } from "../models/Client";
import { DueItem, IDueItemDocument } from "../models/DueItem";
import { DueItemStatus, DueItemType, JwtPayload } from "../types";
import { BadRequestError, ForbiddenError, NotFoundError } from "../utils/errors";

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

const assertDueItemVisibleToClient = async (
  dueItem: IDueItemDocument,
  requestingUser: JwtPayload
): Promise<void> => {
  if (requestingUser.role === "client") {
    const cid = await resolveClientObjectIdForPortalUser(requestingUser.userId);
    if (!cid || dueItem.clientId.toString() !== cid.toString()) {
      throw new ForbiddenError("Insufficient permissions");
    }
  }
};

export const listDueItems = async (
  requestingUser: JwtPayload,
  filters: {
    companyId?: string;
    clientId?: string;
    status?: DueItemStatus | DueItemStatus[];
    type?: DueItemType;
    year?: number;
    month?: number;
    dateFrom?: Date;
    dateTo?: Date;
    search?: string;
    sortBy?: "dueDate" | "amount" | "status";
    sortOrder?: "asc" | "desc";
  },
  page: number,
  limit: number
): Promise<{ items: IDueItemDocument[]; total: number }> => {
  const query: Record<string, unknown> = {};

  if (requestingUser.role === "client") {
    const cid = await resolveClientObjectIdForPortalUser(requestingUser.userId);
    if (!cid) {
      return { items: [], total: 0 };
    }
    query.clientId = cid;
  } else {
    if (filters.clientId !== undefined) {
      query.clientId = new mongoose.Types.ObjectId(filters.clientId);
    }
  }

  if (filters.companyId !== undefined) {
    query.companyId = new mongoose.Types.ObjectId(filters.companyId);
  }

  if (filters.status !== undefined) {
    if (Array.isArray(filters.status)) {
      query.status = { $in: filters.status };
    } else {
      query.status = filters.status;
    }
  }

  if (filters.type !== undefined) {
    query.type = filters.type;
  }

  if (filters.year !== undefined) {
    query.year = filters.year;
  }

  if (filters.month !== undefined) {
    query.month = filters.month;
  }

  if (filters.dateFrom !== undefined || filters.dateTo !== undefined) {
    const range: { $gte?: Date; $lte?: Date } = {};
    if (filters.dateFrom !== undefined) {
      range.$gte = filters.dateFrom;
    }
    if (filters.dateTo !== undefined) {
      range.$lte = filters.dateTo;
    }
    query.dueDate = range;
  }

  if (filters.search !== undefined && filters.search.trim().length > 0) {
    const term = escapeRegex(filters.search.trim());
    query.label = { $regex: term, $options: "i" };
  }

  const sortField = filters.sortBy ?? "dueDate";
  const order = filters.sortOrder === "desc" ? -1 : 1;
  const sort: Record<string, 1 | -1> = { [sortField]: order };

  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    DueItem.find(query)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate([
        { path: "companyId", select: "name" },
        { path: "clientId", select: "firstName lastName email" }
      ])
      .exec(),
    DueItem.countDocuments(query)
  ]);

  return { items, total };
};

export const getDueItemById = async (id: string, requestingUser: JwtPayload): Promise<IDueItemDocument> => {
  const dueItem = await DueItem.findById(id).populate([
    { path: "companyId", select: "name" },
    { path: "clientId", select: "firstName lastName email" }
  ]);
  if (!dueItem) {
    throw new NotFoundError("Due item not found");
  }
  await assertDueItemVisibleToClient(dueItem, requestingUser);
  return dueItem;
};

export const markReady = async (id: string, requestingUser: JwtPayload): Promise<IDueItemDocument> => {
  const dueItem = await DueItem.findById(id);
  if (!dueItem) {
    throw new NotFoundError("Due item not found");
  }
  await assertDueItemVisibleToClient(dueItem, requestingUser);

  if (dueItem.status !== "pending" && dueItem.status !== "overdue") {
    throw new BadRequestError("Due item must be pending or overdue to mark as ready");
  }

  dueItem.status = "ready";
  await dueItem.save();
  return dueItem;
};

export const bulkMarkReady = async (
  ids: string[],
  requestingUser: JwtPayload
): Promise<{ updated: number; skipped: number; total: number }> => {
  const total = ids.length;

  for (const id of ids) {
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid due item id in list");
    }
  }

  const objectIds = ids.map((id) => new mongoose.Types.ObjectId(id));

  const query: Record<string, unknown> = {
    _id: { $in: objectIds },
    status: { $in: ["pending", "overdue"] }
  };

  if (requestingUser.role === "client") {
    const cid = await resolveClientObjectIdForPortalUser(requestingUser.userId);
    if (!cid) {
      return { updated: 0, skipped: total, total };
    }
    query.clientId = cid;
  }

  const result = await DueItem.updateMany(query, { $set: { status: "ready" } });
  const updated = result.modifiedCount;
  const skipped = total - updated;

  return { updated, skipped, total };
};

export const markOverdueDueItems = async (): Promise<number> => {
  const result = await DueItem.updateMany(
    { status: "pending", dueDate: { $lt: new Date() } },
    { $set: { status: "overdue" } }
  );
  return result.modifiedCount;
};

export const getDueItemSummary = async (
  requestingUser: JwtPayload,
  clientId?: string,
  companyId?: string
): Promise<{
  pending: number;
  ready: number;
  overdue: number;
  invoiced: number;
  paid: number;
  totalPendingAmount: number;
  totalOverdueAmount: number;
  totalReadyAmount: number;
}> => {
  const match: Record<string, unknown> = {};

  if (requestingUser.role === "client") {
    const cid = await resolveClientObjectIdForPortalUser(requestingUser.userId);
    if (!cid) {
      return {
        pending: 0,
        ready: 0,
        overdue: 0,
        invoiced: 0,
        paid: 0,
        totalPendingAmount: 0,
        totalOverdueAmount: 0,
        totalReadyAmount: 0
      };
    }
    match.clientId = cid;
  } else {
    if (clientId !== undefined) {
      match.clientId = new mongoose.Types.ObjectId(clientId);
    }
  }

  if (companyId !== undefined) {
    match.companyId = new mongoose.Types.ObjectId(companyId);
  }

  const rows = await DueItem.aggregate<{
    _id: DueItemStatus;
    count: number;
    totalAmount: number;
  }>([
    { $match: match },
    {
      $group: {
        _id: "$status",
        count: { $sum: 1 },
        totalAmount: { $sum: "$amount" }
      }
    }
  ]);

  const byStatus = new Map<DueItemStatus, { count: number; totalAmount: number }>();
  for (const row of rows) {
    byStatus.set(row._id, { count: row.count, totalAmount: row.totalAmount });
  }

  const get = (s: DueItemStatus): { count: number; totalAmount: number } => {
    return byStatus.get(s) ?? { count: 0, totalAmount: 0 };
  };

  const pending = get("pending");
  const ready = get("ready");
  const overdue = get("overdue");
  const invoiced = get("invoiced");
  const paid = get("paid");

  return {
    pending: pending.count,
    ready: ready.count,
    overdue: overdue.count,
    invoiced: invoiced.count,
    paid: paid.count,
    totalPendingAmount: pending.totalAmount,
    totalOverdueAmount: overdue.totalAmount,
    totalReadyAmount: ready.totalAmount
  };
};
