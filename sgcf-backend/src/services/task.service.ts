import mongoose from "mongoose";

import { Client } from "../models/Client";
import { Company } from "../models/Company";
import { Task, ITaskCommentEmbedded, ITaskDocument } from "../models/Task";

/** Mongoose DocumentArray methods used for embedded comments (no public DocumentArray export in typings). */
type TaskCommentArray = {
  id: (cid: string | mongoose.Types.ObjectId) => (ITaskCommentEmbedded & mongoose.Document) | null;
  pull: (filter: { _id: mongoose.Types.ObjectId }) => void;
  push: (doc: Partial<ITaskCommentEmbedded>) => void;
};

type TaskAttachmentArray = {
  pull: (oid: mongoose.Types.ObjectId) => void;
};
import { User } from "../models/User";
import * as documentService from "./document.service";
import { JwtPayload, TaskPriority, TaskStatus } from "../types";
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError
} from "../utils/errors";
import { logger } from "../utils/logger";
import * as notificationService from "./notification.service";

const POPULATE_TASK = [
  { path: "assignedTo", select: "name email role" },
  { path: "companyId", select: "name" },
  { path: "clientId", select: "firstName lastName email" },
  { path: "createdBy", select: "name email" },
  { path: "updatedBy", select: "name email" }
] as const;

const POPULATE_TASK_FULL = [
  ...POPULATE_TASK,
  { path: "comments.userId", select: "name email" },
  { path: "attachments", select: "name type mimeType fileSize" }
] as const;

export const buildVisibilityFilter = (requestingUser: JwtPayload): Record<string, unknown> => {
  if (requestingUser.role === "client") {
    throw new ForbiddenError("Clients do not have access to tasks");
  }
  if (requestingUser.role === "admin" || requestingUser.role === "manager") {
    return {};
  }
  const uid = new mongoose.Types.ObjectId(requestingUser.userId);
  return {
    $or: [{ assignedTo: uid }, { createdBy: uid }]
  };
};

const assertEmployeeCanSeeTask = (task: ITaskDocument, requestingUser: JwtPayload): void => {
  if (requestingUser.role !== "employee") {
    return;
  }
  const uid = requestingUser.userId;
  const assigned = task.assignedTo.some((a) => a.toString() === uid);
  const created = task.createdBy.toString() === uid;
  if (!assigned && !created) {
    throw new ForbiddenError("Insufficient permissions");
  }
};

const loadTaskVisible = async (id: string, requestingUser: JwtPayload): Promise<ITaskDocument> => {
  const task = await Task.findOne({ _id: id, isDeleted: false });
  if (!task) {
    throw new NotFoundError("Task not found");
  }
  assertEmployeeCanSeeTask(task, requestingUser);
  return task;
};

const populateTask = async (task: ITaskDocument): Promise<ITaskDocument> => {
  await task.populate([...POPULATE_TASK]);
  return task;
};

const populateTaskFull = async (task: ITaskDocument): Promise<ITaskDocument> => {
  await task.populate([...POPULATE_TASK_FULL]);
  return task;
};

export const createTask = async (
  data: {
    title: string;
    description?: string;
    priority?: TaskPriority;
    assignedTo?: string[];
    companyId?: string;
    clientId?: string;
    dueDate?: Date;
    tags?: string[];
    estimatedHours?: number;
  },
  requestingUser: JwtPayload
): Promise<ITaskDocument> => {
  if (requestingUser.role === "client") {
    throw new ForbiddenError("Clients do not have access to tasks");
  }

  let assignedOids: mongoose.Types.ObjectId[] = [];
  if (data.assignedTo !== undefined && data.assignedTo.length > 0) {
    const users = await User.find({ _id: { $in: data.assignedTo.map((id) => new mongoose.Types.ObjectId(id)) } });
    if (users.length !== data.assignedTo.length) {
      throw new BadRequestError("Invalid user IDs in assignedTo");
    }
    assignedOids = data.assignedTo.map((id) => new mongoose.Types.ObjectId(id));
  }

  let companyOid: mongoose.Types.ObjectId | undefined;
  let clientOid: mongoose.Types.ObjectId | undefined;

  if (data.companyId !== undefined) {
    const company = await Company.findById(data.companyId);
    if (!company) {
      throw new NotFoundError("Company not found");
    }
    companyOid = company._id as mongoose.Types.ObjectId;
    if (data.clientId === undefined) {
      clientOid = company.clientId as mongoose.Types.ObjectId;
    }
  }

  if (data.clientId !== undefined) {
    const client = await Client.findById(data.clientId);
    if (!client) {
      throw new NotFoundError("Client not found");
    }
    clientOid = client._id as mongoose.Types.ObjectId;
  }

  const task = await Task.create({
    title: data.title.trim(),
    description: data.description?.trim(),
    priority: data.priority ?? "medium",
    assignedTo: assignedOids,
    companyId: companyOid,
    clientId: clientOid,
    dueDate: data.dueDate,
    tags: data.tags ?? [],
    estimatedHours: data.estimatedHours,
    createdBy: new mongoose.Types.ObjectId(requestingUser.userId)
  });

  const populatedNew = await populateTask(task);
  if (assignedOids.length > 0) {
    void notificationService
      .onTaskAssigned(
        {
          _id: populatedNew._id as mongoose.Types.ObjectId,
          title: populatedNew.title,
          priority: populatedNew.priority,
          dueDate: populatedNew.dueDate,
          companyId: populatedNew.companyId
        },
        assignedOids.map((oid) => oid.toString())
      )
      .catch((err: unknown) => {
        logger.error("onTaskAssigned failed", { err });
      });
  }

  return populatedNew;
};

const buildListMatch = (
  requestingUser: JwtPayload,
  filters: {
    status?: TaskStatus | TaskStatus[];
    priority?: TaskPriority;
    assignedTo?: string;
    companyId?: string;
    clientId?: string;
    tags?: string[];
    search?: string;
    dueBefore?: Date;
    dueAfter?: Date;
    overdue?: boolean;
  }
): Record<string, unknown> => {
  const vis = buildVisibilityFilter(requestingUser);
  const parts: Record<string, unknown>[] = [{ isDeleted: false }];

  if ("$or" in vis && Array.isArray(vis.$or)) {
    parts.push({ $or: vis.$or });
  }

  if (filters.status !== undefined) {
    if (Array.isArray(filters.status)) {
      parts.push({ status: { $in: filters.status } });
    } else {
      parts.push({ status: filters.status });
    }
  }

  if (filters.priority !== undefined) {
    parts.push({ priority: filters.priority });
  }

  if (filters.assignedTo !== undefined) {
    parts.push({ assignedTo: new mongoose.Types.ObjectId(filters.assignedTo) });
  }

  if (filters.companyId !== undefined) {
    parts.push({ companyId: new mongoose.Types.ObjectId(filters.companyId) });
  }

  if (filters.clientId !== undefined) {
    parts.push({ clientId: new mongoose.Types.ObjectId(filters.clientId) });
  }

  if (filters.tags !== undefined && filters.tags.length > 0) {
    const lowered = filters.tags.map((t) => t.toLowerCase().trim());
    parts.push({ tags: { $all: lowered } });
  }

  if (filters.search !== undefined && filters.search.trim().length > 0) {
    const term = filters.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    parts.push({
      $or: [{ title: { $regex: term, $options: "i" } }, { description: { $regex: term, $options: "i" } }]
    });
  }

  if (filters.overdue === true) {
    parts.push({ dueDate: { $lt: new Date() } });
    parts.push({ status: { $ne: "done" } });
  } else if (filters.dueBefore !== undefined || filters.dueAfter !== undefined) {
    const range: { $lte?: Date; $gte?: Date } = {};
    if (filters.dueBefore !== undefined) {
      range.$lte = filters.dueBefore;
    }
    if (filters.dueAfter !== undefined) {
      range.$gte = filters.dueAfter;
    }
    parts.push({ dueDate: range });
  }

  if (parts.length === 1) {
    return parts[0] as Record<string, unknown>;
  }
  return { $and: parts };
};

const priorityOrderStage = {
  $addFields: {
    priorityOrder: {
      $switch: {
        branches: [
          { case: { $eq: ["$priority", "high"] }, then: 3 },
          { case: { $eq: ["$priority", "medium"] }, then: 2 },
          { case: { $eq: ["$priority", "low"] }, then: 1 }
        ],
        default: 0
      }
    }
  }
};

const statusOrderStage = {
  $addFields: {
    statusOrder: {
      $switch: {
        branches: [
          { case: { $eq: ["$status", "todo"] }, then: 1 },
          { case: { $eq: ["$status", "in_progress"] }, then: 2 },
          { case: { $eq: ["$status", "done"] }, then: 3 }
        ],
        default: 0
      }
    }
  }
};

export const listTasks = async (
  requestingUser: JwtPayload,
  filters: {
    status?: TaskStatus | TaskStatus[];
    priority?: TaskPriority;
    assignedTo?: string;
    companyId?: string;
    clientId?: string;
    tags?: string[];
    search?: string;
    dueBefore?: Date;
    dueAfter?: Date;
    overdue?: boolean;
    sortBy?: "dueDate" | "priority" | "createdAt" | "status";
    sortOrder?: "asc" | "desc";
  },
  page: number,
  limit: number
): Promise<{ tasks: ITaskDocument[]; total: number }> => {
  if (requestingUser.role === "client") {
    throw new ForbiddenError("Clients do not have access to tasks");
  }

  const match = buildListMatch(requestingUser, filters);
  const sortBy = filters.sortBy ?? "createdAt";
  const sortOrder = filters.sortOrder === "asc" ? 1 : -1;
  const skip = (page - 1) * limit;

  const total = await Task.countDocuments(match);

  if (sortBy === "priority") {
    const pipeline: mongoose.PipelineStage[] = [
      { $match: match },
      priorityOrderStage,
      { $sort: { priorityOrder: sortOrder } },
      { $skip: skip },
      { $limit: limit }
    ];
    const rows = await Task.aggregate<{ _id: mongoose.Types.ObjectId }>(pipeline);
    const ids = rows.map((r) => r._id);
    if (ids.length === 0) {
      return { tasks: [], total };
    }
    const found = await Task.find({ _id: { $in: ids } }).populate([...POPULATE_TASK]);
    const order = new Map(ids.map((id, i) => [id.toString(), i]));
    found.sort((a, b) => (order.get(String(a._id)) ?? 0) - (order.get(String(b._id)) ?? 0));
    return { tasks: found, total };
  }

  if (sortBy === "status") {
    const pipeline: mongoose.PipelineStage[] = [
      { $match: match },
      statusOrderStage,
      { $sort: { statusOrder: sortOrder } },
      { $skip: skip },
      { $limit: limit }
    ];
    const rows = await Task.aggregate<{ _id: mongoose.Types.ObjectId }>(pipeline);
    const ids = rows.map((r) => r._id);
    if (ids.length === 0) {
      return { tasks: [], total };
    }
    const found = await Task.find({ _id: { $in: ids } }).populate([...POPULATE_TASK]);
    const order = new Map(ids.map((id, i) => [id.toString(), i]));
    found.sort((a, b) => (order.get(String(a._id)) ?? 0) - (order.get(String(b._id)) ?? 0));
    return { tasks: found, total };
  }

  const sortKey = sortBy === "dueDate" ? "dueDate" : "createdAt";
  const tasks = await Task.find(match)
    .sort({ [sortKey]: sortOrder })
    .skip(skip)
    .limit(limit)
    .populate([...POPULATE_TASK])
    .exec();

  return { tasks, total };
};

export const getTaskById = async (id: string, requestingUser: JwtPayload): Promise<ITaskDocument> => {
  if (requestingUser.role === "client") {
    throw new ForbiddenError("Clients do not have access to tasks");
  }
  const task = await Task.findOne({ _id: id, isDeleted: false });
  if (!task) {
    throw new NotFoundError("Task not found");
  }
  assertEmployeeCanSeeTask(task, requestingUser);
  return populateTaskFull(task);
};

export const updateTask = async (
  id: string,
  data: Partial<{
    title: string;
    description: string;
    priority: TaskPriority;
    assignedTo: string[];
    companyId: string;
    clientId: string;
    dueDate: Date | null;
    tags: string[];
    estimatedHours: number | null;
  }>,
  requestingUser: JwtPayload
): Promise<ITaskDocument> => {
  if (requestingUser.role === "client") {
    throw new ForbiddenError("Clients do not have access to tasks");
  }

  const task = await loadTaskVisible(id, requestingUser);

  const previousAssigneeIds = new Set(task.assignedTo.map((a) => a.toString()));

  if (requestingUser.role === "employee" && data.assignedTo !== undefined) {
    throw new BadRequestError("Employees cannot reassign tasks");
  }

  if (data.assignedTo !== undefined) {
    if (data.assignedTo.length > 0) {
      const users = await User.find({
        _id: { $in: data.assignedTo.map((x) => new mongoose.Types.ObjectId(x)) }
      });
      if (users.length !== data.assignedTo.length) {
        throw new BadRequestError("Invalid user IDs in assignedTo");
      }
      task.assignedTo = data.assignedTo.map((x) => new mongoose.Types.ObjectId(x));
    } else {
      task.assignedTo = [];
    }
  }

  if (data.title !== undefined) {
    task.title = data.title.trim();
  }
  if (data.description !== undefined) {
    task.description = data.description.trim();
  }
  if (data.priority !== undefined) {
    task.priority = data.priority;
  }
  if (data.companyId !== undefined) {
    if (data.companyId === "") {
      task.companyId = undefined;
    } else {
      const company = await Company.findById(data.companyId);
      if (!company) {
        throw new NotFoundError("Company not found");
      }
      task.companyId = company._id as mongoose.Types.ObjectId;
      if (data.clientId === undefined) {
        task.clientId = company.clientId as mongoose.Types.ObjectId;
      }
    }
  }
  if (data.clientId !== undefined) {
    if (data.clientId === "") {
      task.clientId = undefined;
    } else {
      const client = await Client.findById(data.clientId);
      if (!client) {
        throw new NotFoundError("Client not found");
      }
      task.clientId = client._id as mongoose.Types.ObjectId;
    }
  }
  if (data.dueDate !== undefined) {
    task.dueDate = data.dueDate === null ? undefined : data.dueDate;
  }
  if (data.tags !== undefined) {
    task.tags = data.tags;
  }
  if (data.estimatedHours !== undefined) {
    task.estimatedHours = data.estimatedHours === null ? undefined : data.estimatedHours;
  }

  task.updatedBy = new mongoose.Types.ObjectId(requestingUser.userId);
  await task.save();
  const populatedUp = await populateTask(task);

  if (data.assignedTo !== undefined) {
    const newIds = populatedUp.assignedTo.map((a) => {
      if (a instanceof mongoose.Types.ObjectId) {
        return a.toString();
      }
      return String((a as { _id: mongoose.Types.ObjectId })._id);
    });
    const added = newIds.filter((uid) => !previousAssigneeIds.has(uid));
    if (added.length > 0) {
      void notificationService
        .onTaskAssigned(
          {
            _id: populatedUp._id as mongoose.Types.ObjectId,
            title: populatedUp.title,
            priority: populatedUp.priority,
            dueDate: populatedUp.dueDate,
            companyId: populatedUp.companyId
          },
          added
        )
        .catch((err: unknown) => {
          logger.error("onTaskAssigned failed", { err });
        });
    }
  }

  return populatedUp;
};

export const updateTaskStatus = async (
  id: string,
  newStatus: TaskStatus,
  requestingUser: JwtPayload
): Promise<ITaskDocument> => {
  if (requestingUser.role === "client") {
    throw new ForbiddenError("Clients do not have access to tasks");
  }

  const task = await loadTaskVisible(id, requestingUser);

  if (task.status === "done" && newStatus === "in_progress") {
    throw new BadRequestError("Task must be reopened to todo before moving to in_progress");
  }

  task.status = newStatus;
  task.updatedBy = new mongoose.Types.ObjectId(requestingUser.userId);
  await task.save();
  return populateTask(task);
};

export const deleteTask = async (id: string, requestingUser: JwtPayload): Promise<void> => {
  if (requestingUser.role !== "admin" && requestingUser.role !== "manager") {
    throw new ForbiddenError("Insufficient permissions");
  }

  const task = await Task.findById(id);
  if (!task || task.isDeleted) {
    throw new NotFoundError("Task not found");
  }

  task.isDeleted = true;
  task.deletedAt = new Date();
  task.updatedBy = new mongoose.Types.ObjectId(requestingUser.userId);
  await task.save();
};

export const addComment = async (
  taskId: string,
  content: string,
  requestingUser: JwtPayload
): Promise<ITaskDocument> => {
  if (requestingUser.role === "client") {
    throw new ForbiddenError("Clients do not have access to tasks");
  }

  const task = await loadTaskVisible(taskId, requestingUser);
  const arr = task.comments as unknown as TaskCommentArray;
  arr.push({
    userId: new mongoose.Types.ObjectId(requestingUser.userId),
    content: content.trim(),
    createdAt: new Date(),
    updatedAt: new Date()
  });
  task.updatedBy = new mongoose.Types.ObjectId(requestingUser.userId);
  await task.save();
  return populateTaskFull(task);
};

export const updateComment = async (
  taskId: string,
  commentId: string,
  content: string,
  requestingUser: JwtPayload
): Promise<ITaskDocument> => {
  if (requestingUser.role === "client") {
    throw new ForbiddenError("Clients do not have access to tasks");
  }

  const task = await loadTaskVisible(taskId, requestingUser);
  const commentsArrUp = task.comments as unknown as TaskCommentArray;
  const sub = commentsArrUp.id(commentId);
  if (!sub) {
    throw new NotFoundError("Comment not found");
  }

  const isAdmin = requestingUser.role === "admin" || requestingUser.role === "manager";
  if (!isAdmin && sub.userId.toString() !== requestingUser.userId) {
    throw new ForbiddenError("Insufficient permissions");
  }

  sub.content = content.trim();
  sub.updatedAt = new Date();
  task.markModified("comments");
  task.updatedBy = new mongoose.Types.ObjectId(requestingUser.userId);
  await task.save();
  return populateTaskFull(task);
};

export const deleteComment = async (
  taskId: string,
  commentId: string,
  requestingUser: JwtPayload
): Promise<ITaskDocument> => {
  if (requestingUser.role === "client") {
    throw new ForbiddenError("Clients do not have access to tasks");
  }

  const task = await loadTaskVisible(taskId, requestingUser);
  const commentsArrDel = task.comments as unknown as TaskCommentArray;
  const sub = commentsArrDel.id(commentId);
  if (!sub) {
    throw new NotFoundError("Comment not found");
  }

  const isAdmin = requestingUser.role === "admin" || requestingUser.role === "manager";
  if (!isAdmin && sub.userId.toString() !== requestingUser.userId) {
    throw new ForbiddenError("Insufficient permissions");
  }

  commentsArrDel.pull({ _id: new mongoose.Types.ObjectId(commentId) });
  task.updatedBy = new mongoose.Types.ObjectId(requestingUser.userId);
  await task.save();
  return populateTaskFull(task);
};

export const addAttachment = async (
  taskId: string,
  documentId: string,
  requestingUser: JwtPayload
): Promise<ITaskDocument> => {
  if (requestingUser.role === "client") {
    throw new ForbiddenError("Clients do not have access to tasks");
  }

  const task = await loadTaskVisible(taskId, requestingUser);

  await documentService.getNodeById(documentId, requestingUser);

  if (task.attachments.length >= 20) {
    throw new BadRequestError("Maximum 20 attachments per task");
  }

  const docOid = new mongoose.Types.ObjectId(documentId);
  if (task.attachments.some((a) => a.toString() === documentId)) {
    return populateTaskFull(task);
  }

  task.attachments.push(docOid);
  task.updatedBy = new mongoose.Types.ObjectId(requestingUser.userId);
  await task.save();
  return populateTaskFull(task);
};

export const removeAttachment = async (
  taskId: string,
  documentId: string,
  requestingUser: JwtPayload
): Promise<ITaskDocument> => {
  if (requestingUser.role === "client") {
    throw new ForbiddenError("Clients do not have access to tasks");
  }

  const task = await loadTaskVisible(taskId, requestingUser);
  const att = task.attachments as unknown as TaskAttachmentArray;
  att.pull(new mongoose.Types.ObjectId(documentId));
  task.updatedBy = new mongoose.Types.ObjectId(requestingUser.userId);
  await task.save();
  return populateTaskFull(task);
};

export const getTaskStats = async (
  requestingUser: JwtPayload,
  filters?: { companyId?: string; assignedTo?: string }
): Promise<{
  total: number;
  byStatus: { todo: number; in_progress: number; done: number };
  byPriority: { low: number; medium: number; high: number };
  overdue: number;
  byAssignee: Array<{ userId: string; name: string; count: number }>;
}> => {
  if (requestingUser.role === "client") {
    throw new ForbiddenError("Clients do not have access to tasks");
  }

  const base: Record<string, unknown> = { isDeleted: false, ...buildVisibilityFilter(requestingUser) };
  if (filters?.companyId !== undefined) {
    base.companyId = new mongoose.Types.ObjectId(filters.companyId);
  }
  if (filters?.assignedTo !== undefined) {
    base.assignedTo = new mongoose.Types.ObjectId(filters.assignedTo);
  }

  const [facet] = await Task.aggregate<{
    byStatus: Array<{ _id: string; c: number }>;
    byPriority: Array<{ _id: string; c: number }>;
    overdue: Array<{ c: number }>;
    total: Array<{ c: number }>;
  }>([
    { $match: base },
    {
      $facet: {
        byStatus: [{ $group: { _id: "$status", c: { $sum: 1 } } }],
        byPriority: [{ $group: { _id: "$priority", c: { $sum: 1 } } }],
        overdue: [
          {
            $match: {
              dueDate: { $lt: new Date() },
              status: { $ne: "done" }
            }
          },
          { $count: "c" }
        ],
        total: [{ $count: "c" }]
      }
    }
  ]);

  const statusMap = new Map<string, number>();
  for (const row of facet.byStatus) {
    statusMap.set(row._id, row.c);
  }
  const priMap = new Map<string, number>();
  for (const row of facet.byPriority) {
    priMap.set(row._id, row.c);
  }

  const assigneeRows = await Task.aggregate<{ _id: mongoose.Types.ObjectId; count: number }>([
    { $match: base },
    { $unwind: "$assignedTo" },
    { $group: { _id: "$assignedTo", count: { $sum: 1 } } }
  ]);

  const userIds = assigneeRows.map((r) => r._id);
  const users = await User.find({ _id: { $in: userIds } }).select("name").lean();
  const nameById = new Map(users.map((u) => [u._id.toString(), u.name]));

  const byAssignee = assigneeRows.map((r) => ({
    userId: r._id.toString(),
    name: nameById.get(r._id.toString()) ?? "Unknown",
    count: r.count
  }));

  return {
    total: facet.total[0]?.c ?? 0,
    byStatus: {
      todo: statusMap.get("todo") ?? 0,
      in_progress: statusMap.get("in_progress") ?? 0,
      done: statusMap.get("done") ?? 0
    },
    byPriority: {
      low: priMap.get("low") ?? 0,
      medium: priMap.get("medium") ?? 0,
      high: priMap.get("high") ?? 0
    },
    overdue: facet.overdue[0]?.c ?? 0,
    byAssignee
  };
};
