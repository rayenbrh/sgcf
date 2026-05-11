import mongoose from "mongoose";

import { Client } from "../models/Client";
import { DueItem, IDueItemDocument } from "../models/DueItem";
import { Task, ITaskDocument } from "../models/Task";
import { CalendarEvent, DueItemStatus, JwtPayload, TaskStatus } from "../types";
import { BadRequestError } from "../utils/errors";

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const MAX_RANGE_MS = 366 * MS_PER_DAY;

export const DUE_ITEM_COLORS: Record<DueItemStatus, string> = {
  pending: "#3B82F6",
  overdue: "#EF4444",
  ready: "#F59E0B",
  invoiced: "#8B5CF6",
  paid: "#10B981"
};

export const TASK_COLORS: Record<TaskStatus, string> = {
  todo: "#6B7280",
  in_progress: "#F97316",
  done: "#10B981"
};

/** Duplicated from task.service buildVisibilityFilter — avoid circular imports. */
const buildTaskVisibilityMatch = (requestingUser: JwtPayload): Record<string, unknown> | null => {
  if (requestingUser.role === "client") {
    return null;
  }
  if (requestingUser.role === "admin" || requestingUser.role === "manager") {
    return {};
  }
  const uid = new mongoose.Types.ObjectId(requestingUser.userId);
  return {
    $or: [{ assignedTo: uid }, { createdBy: uid }]
  };
};

const resolveClientObjectIdForPortalUser = async (userId: string): Promise<mongoose.Types.ObjectId | null> => {
  const client = await Client.findOne({ userId });
  if (!client) {
    return null;
  }
  return client._id as mongoose.Types.ObjectId;
};

type LeanCompany = { _id: mongoose.Types.ObjectId; name: string };
type LeanClient = { _id: mongoose.Types.ObjectId; firstName: string; lastName: string };

const clientDisplayName = (c: LeanClient | null | undefined): string | undefined => {
  if (!c) {
    return undefined;
  }
  return `${c.firstName} ${c.lastName}`.trim();
};

const mapDueItemToEvent = (item: IDueItemDocument & { companyId?: LeanCompany | mongoose.Types.ObjectId; clientId?: LeanClient | mongoose.Types.ObjectId }): CalendarEvent => {
  const company = item.companyId as LeanCompany | undefined;
  const client = item.clientId as LeanClient | undefined;
  const companyPopulated = company && "name" in company ? company : undefined;
  const clientPopulated = client && "firstName" in client ? client : undefined;

  return {
    id: String(item._id),
    type: "due_item",
    title: item.label,
    date: item.dueDate,
    status: item.status,
    color: DUE_ITEM_COLORS[item.status],
    companyId: companyPopulated ? companyPopulated._id.toString() : item.companyId?.toString(),
    clientId: clientPopulated ? clientPopulated._id.toString() : item.clientId?.toString(),
    companyName: companyPopulated?.name,
    clientName: clientDisplayName(clientPopulated ?? null),
    metadata: {
      type: item.type,
      amount: item.amount,
      invoiceId: item.invoiceId ? item.invoiceId.toString() : null,
      year: item.year,
      month: item.month
    }
  };
};

const mapTaskToEvent = (
  task: ITaskDocument & {
    companyId?: LeanCompany | mongoose.Types.ObjectId;
    clientId?: LeanClient | mongoose.Types.ObjectId;
    assignedTo?: Array<{ _id: mongoose.Types.ObjectId; name?: string }>;
  }
): CalendarEvent | null => {
  if (!task.dueDate) {
    return null;
  }
  const company = task.companyId as LeanCompany | undefined;
  const client = task.clientId as LeanClient | undefined;
  const companyPopulated = company && "name" in company ? company : undefined;
  const clientPopulated = client && "firstName" in client ? client : undefined;

  return {
    id: String(task._id),
    type: "task",
    title: task.title,
    date: task.dueDate,
    status: task.status,
    priority: task.priority,
    color: TASK_COLORS[task.status],
    companyId: companyPopulated ? companyPopulated._id.toString() : task.companyId?.toString(),
    clientId: clientPopulated ? clientPopulated._id.toString() : task.clientId?.toString(),
    companyName: companyPopulated?.name,
    clientName: clientDisplayName(clientPopulated ?? null),
    metadata: {
      priority: task.priority,
      assignedTo: task.assignedTo,
      estimatedHours: task.estimatedHours ?? null,
      tags: task.tags
    }
  };
};

export const getCalendarEvents = async (
  requestingUser: JwtPayload,
  filters: {
    dateFrom: Date;
    dateTo: Date;
    companyId?: string;
    clientId?: string;
    types?: ("due_item" | "task")[];
    statuses?: string[];
    assignedToMe?: boolean;
  }
): Promise<CalendarEvent[]> => {
  const { dateFrom, dateTo } = filters;
  if (dateTo.getTime() < dateFrom.getTime()) {
    throw new BadRequestError("dateTo must be after dateFrom");
  }
  if (dateTo.getTime() - dateFrom.getTime() > MAX_RANGE_MS) {
    throw new BadRequestError("Date range cannot exceed 366 days");
  }

  const typeSet = filters.types !== undefined && filters.types.length > 0 ? new Set(filters.types) : null;
  const includeDue = typeSet === null || typeSet.has("due_item");
  const includeTasks = (typeSet === null || typeSet.has("task")) && requestingUser.role !== "client";

  const statusFilter = filters.statuses !== undefined && filters.statuses.length > 0 ? filters.statuses : null;

  const dueMatch: Record<string, unknown> = {
    dueDate: { $gte: dateFrom, $lte: dateTo }
  };

  if (filters.companyId !== undefined) {
    dueMatch.companyId = new mongoose.Types.ObjectId(filters.companyId);
  }

  if (requestingUser.role === "client") {
    const cid = await resolveClientObjectIdForPortalUser(requestingUser.userId);
    if (!cid) {
      return [];
    }
    dueMatch.clientId = cid;
  } else if (filters.clientId !== undefined) {
    dueMatch.clientId = new mongoose.Types.ObjectId(filters.clientId);
  }

  if (statusFilter !== null) {
    dueMatch.status = { $in: statusFilter };
  }

  const taskMatchParts: Record<string, unknown>[] = [
    { isDeleted: false },
    { dueDate: { $gte: dateFrom, $lte: dateTo } }
  ];

  const vis = buildTaskVisibilityMatch(requestingUser);
  if (vis && Object.keys(vis).length > 0) {
    taskMatchParts.push(vis);
  }

  if (filters.companyId !== undefined) {
    taskMatchParts.push({ companyId: new mongoose.Types.ObjectId(filters.companyId) });
  }
  if (filters.clientId !== undefined) {
    taskMatchParts.push({ clientId: new mongoose.Types.ObjectId(filters.clientId) });
  }
  if (statusFilter !== null) {
    taskMatchParts.push({ status: { $in: statusFilter } });
  }
  if (filters.assignedToMe === true) {
    taskMatchParts.push({ assignedTo: new mongoose.Types.ObjectId(requestingUser.userId) });
  }

  const taskMatch: Record<string, unknown> =
    taskMatchParts.length === 1 ? taskMatchParts[0] as Record<string, unknown> : { $and: taskMatchParts };

  const [dueItems, tasks] = await Promise.all([
    includeDue
      ? DueItem.find(dueMatch)
          .populate([{ path: "companyId", select: "name" }, { path: "clientId", select: "firstName lastName" }])
          .exec()
      : Promise.resolve([]),
    includeTasks
      ? Task.find(taskMatch)
          .populate([
            { path: "companyId", select: "name" },
            { path: "clientId", select: "firstName lastName" },
            { path: "assignedTo", select: "name" }
          ])
          .exec()
      : Promise.resolve([])
  ]);

  const events: CalendarEvent[] = [];

  for (const d of dueItems) {
    events.push(mapDueItemToEvent(d));
  }

  for (const t of tasks) {
    const ev = mapTaskToEvent(t);
    if (ev) {
      events.push(ev);
    }
  }

  events.sort((a, b) => a.date.getTime() - b.date.getTime());
  return events;
};

export const getCalendarStats = async (
  requestingUser: JwtPayload,
  year: number,
  month: number,
  companyId?: string,
  clientId?: string
): Promise<{
  year: number;
  month: number;
  days: Record<string, number>;
}> => {
  const start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));

  const dueMatch: Record<string, unknown> = {
    dueDate: { $gte: start, $lte: end }
  };
  if (companyId !== undefined) {
    dueMatch.companyId = new mongoose.Types.ObjectId(companyId);
  }

  if (requestingUser.role === "client") {
    const cid = await resolveClientObjectIdForPortalUser(requestingUser.userId);
    if (!cid) {
      return { year, month, days: {} };
    }
    dueMatch.clientId = cid;
  } else if (clientId !== undefined) {
    dueMatch.clientId = new mongoose.Types.ObjectId(clientId);
  }

  const taskParts: Record<string, unknown>[] = [
    { isDeleted: false },
    { dueDate: { $gte: start, $lte: end } }
  ];
  const vis = buildTaskVisibilityMatch(requestingUser);
  if (vis && Object.keys(vis).length > 0) {
    taskParts.push(vis);
  }
  if (companyId !== undefined) {
    taskParts.push({ companyId: new mongoose.Types.ObjectId(companyId) });
  }
  if (clientId !== undefined && requestingUser.role !== "client") {
    taskParts.push({ clientId: new mongoose.Types.ObjectId(clientId) });
  }

  const taskMatch: Record<string, unknown> =
    taskParts.length === 1 ? (taskParts[0] as Record<string, unknown>) : { $and: taskParts };

  const includeTasks = requestingUser.role !== "client";

  const [dueAgg, taskAgg] = await Promise.all([
    DueItem.aggregate<{ d: number; c: number }>([
      { $match: dueMatch },
      { $group: { _id: { $dayOfMonth: "$dueDate" }, c: { $sum: 1 } } },
      { $project: { d: "$_id", c: 1, _id: 0 } }
    ]),
    includeTasks
      ? Task.aggregate<{ d: number; c: number }>([
          { $match: taskMatch },
          { $group: { _id: { $dayOfMonth: "$dueDate" }, c: { $sum: 1 } } },
          { $project: { d: "$_id", c: 1, _id: 0 } }
        ])
      : Promise.resolve([])
  ]);

  const days: Record<string, number> = {};

  const add = (d: number, c: number): void => {
    const key = String(d);
    days[key] = (days[key] ?? 0) + c;
  };

  for (const row of dueAgg) {
    add(row.d, row.c);
  }
  for (const row of taskAgg) {
    add(row.d, row.c);
  }

  return { year, month, days };
};
