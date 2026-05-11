import { Router } from "express";
import type { Request } from "express";
import mongoose from "mongoose";
import { z } from "zod";

import { requireAuth } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/rbac.middleware";
import { validate, validateQuery } from "../middleware/validate.middleware";
import * as taskService from "../services/task.service";
import { TaskPriority, TaskStatus } from "../types";
import { asyncHandler } from "../utils/asyncHandler";
import { BadRequestError, ForbiddenError } from "../utils/errors";
import { sendCreated, sendNoContent, sendPaginated, sendSuccess } from "../utils/response";

const getRouteParamId = (req: Request, key: string): string => {
  const value = req.params[key];
  return Array.isArray(value) ? value[0] : value;
};

const isValidObjectId = (v: string): boolean => mongoose.isValidObjectId(v);

const listTasksQuerySchema = z
  .object({
    status: z.string().optional(),
    priority: z.enum(["low", "medium", "high"]).optional(),
    assignedTo: z.string().optional(),
    companyId: z.string().optional(),
    clientId: z.string().optional(),
    tags: z.string().optional(),
    search: z.string().optional(),
    dueBefore: z.string().optional(),
    dueAfter: z.string().optional(),
    overdue: z.enum(["true", "false"]).optional(),
    sortBy: z.enum(["dueDate", "priority", "createdAt", "status"]).optional(),
    sortOrder: z.enum(["asc", "desc"]).optional(),
    page: z.string().regex(/^\d+$/).optional().default("1"),
    limit: z.string().regex(/^\d+$/).optional().default("20")
  })
  .refine(
    (data) => {
      const lim = parseInt(data.limit, 10);
      return lim >= 1 && lim <= 100;
    },
    { message: "limit must be between 1 and 100" }
  );

const taskStatsQuerySchema = z.object({
  companyId: z.string().optional(),
  assignedTo: z.string().optional()
});

const createTaskBodySchema = z.object({
  title: z.string().min(1).max(300).trim(),
  description: z.string().max(5000).optional(),
  priority: z.enum(["low", "medium", "high"]).optional(),
  assignedTo: z.array(z.string()).max(10).optional(),
  companyId: z.string().refine(isValidObjectId, { message: "Invalid company id" }).optional(),
  clientId: z.string().refine(isValidObjectId, { message: "Invalid client id" }).optional(),
  dueDate: z.string().optional(),
  tags: z.array(z.string().max(50)).max(10).optional(),
  estimatedHours: z.number().min(0.5).max(1000).optional()
});

const updateTaskBodySchema = createTaskBodySchema.partial();

const updateStatusBodySchema = z.object({
  status: z.enum(["todo", "in_progress", "done"])
});

const commentBodySchema = z.object({
  content: z.string().min(1).max(2000).trim()
});

const attachmentBodySchema = z.object({
  documentId: z.string().refine(isValidObjectId, { message: "Invalid document id" })
});

export const tasksRouter = Router();

tasksRouter.use(
  requireAuth,
  (req, _res, next) => {
    if (req.user?.role === "client") {
      next(new ForbiddenError("Clients cannot access tasks"));
      return;
    }
    next();
  }
);

tasksRouter.get(
  "/stats",
  validateQuery(taskStatsQuerySchema),
  asyncHandler(async (req, res) => {
    const q = req.query as z.infer<typeof taskStatsQuerySchema>;
    const stats = await taskService.getTaskStats(req.user!, {
      companyId: q.companyId,
      assignedTo: q.assignedTo
    });
    sendSuccess(res, stats);
  })
);

tasksRouter.get(
  "/",
  validateQuery(listTasksQuerySchema),
  asyncHandler(async (req, res) => {
    const q = req.query as z.infer<typeof listTasksQuerySchema>;
    const page = Math.max(1, parseInt(q.page, 10));
    const limit = Math.min(100, Math.max(1, parseInt(q.limit, 10)));

    let statusFilter: TaskStatus | TaskStatus[] | undefined;
    if (q.status !== undefined) {
      const parts = q.status.split(",").map((s) => s.trim());
      const valid: TaskStatus[] = [];
      for (const p of parts) {
        if (p === "todo" || p === "in_progress" || p === "done") {
          valid.push(p);
        }
      }
      if (valid.length === 1) {
        statusFilter = valid[0];
      } else if (valid.length > 1) {
        statusFilter = valid;
      }
    }

    let dueBefore: Date | undefined;
    let dueAfter: Date | undefined;
    if (q.dueBefore !== undefined) {
      const d = new Date(q.dueBefore);
      if (Number.isNaN(d.getTime())) {
        throw new BadRequestError("Invalid dueBefore");
      }
      dueBefore = d;
    }
    if (q.dueAfter !== undefined) {
      const d = new Date(q.dueAfter);
      if (Number.isNaN(d.getTime())) {
        throw new BadRequestError("Invalid dueAfter");
      }
      dueAfter = d;
    }

    let tags: string[] | undefined;
    if (q.tags !== undefined) {
      tags = q.tags.split(",").map((t) => t.trim()).filter((t) => t.length > 0);
    }

    const { tasks, total } = await taskService.listTasks(
      req.user!,
      {
        status: statusFilter,
        priority: q.priority as TaskPriority | undefined,
        assignedTo: q.assignedTo,
        companyId: q.companyId,
        clientId: q.clientId,
        tags,
        search: q.search,
        dueBefore,
        dueAfter,
        overdue: q.overdue === "true",
        sortBy: q.sortBy,
        sortOrder: q.sortOrder
      },
      page,
      limit
    );

    sendPaginated(res, tasks, page, limit, total);
  })
);

tasksRouter.post(
  "/",
  validate(createTaskBodySchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof createTaskBodySchema>;
    let dueDate: Date | undefined;
    if (body.dueDate !== undefined && body.dueDate !== "") {
      dueDate = new Date(body.dueDate);
      if (Number.isNaN(dueDate.getTime())) {
        throw new BadRequestError("Invalid dueDate");
      }
    }
    const task = await taskService.createTask(
      {
        title: body.title,
        description: body.description,
        priority: body.priority,
        assignedTo: body.assignedTo,
        companyId: body.companyId,
        clientId: body.clientId,
        dueDate,
        tags: body.tags,
        estimatedHours: body.estimatedHours
      },
      req.user!
    );
    sendCreated(res, task);
  })
);

tasksRouter.patch(
  "/:id/status",
  validate(updateStatusBodySchema),
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const body = req.body as z.infer<typeof updateStatusBodySchema>;
    const task = await taskService.updateTaskStatus(id, body.status, req.user!);
    sendSuccess(res, task);
  })
);

tasksRouter.post(
  "/:id/comments",
  validate(commentBodySchema),
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const body = req.body as z.infer<typeof commentBodySchema>;
    const task = await taskService.addComment(id, body.content, req.user!);
    sendCreated(res, task);
  })
);

tasksRouter.patch(
  "/:id/comments/:commentId",
  validate(commentBodySchema),
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    const commentId = getRouteParamId(req, "commentId");
    if (!mongoose.isValidObjectId(id) || !mongoose.isValidObjectId(commentId)) {
      throw new BadRequestError("Invalid ID format");
    }
    const body = req.body as z.infer<typeof commentBodySchema>;
    const task = await taskService.updateComment(id, commentId, body.content, req.user!);
    sendSuccess(res, task);
  })
);

tasksRouter.delete(
  "/:id/comments/:commentId",
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    const commentId = getRouteParamId(req, "commentId");
    if (!mongoose.isValidObjectId(id) || !mongoose.isValidObjectId(commentId)) {
      throw new BadRequestError("Invalid ID format");
    }
    const task = await taskService.deleteComment(id, commentId, req.user!);
    sendSuccess(res, task);
  })
);

tasksRouter.post(
  "/:id/attachments",
  validate(attachmentBodySchema),
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const body = req.body as z.infer<typeof attachmentBodySchema>;
    const task = await taskService.addAttachment(id, body.documentId, req.user!);
    sendSuccess(res, task);
  })
);

tasksRouter.delete(
  "/:id/attachments/:documentId",
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    const documentId = getRouteParamId(req, "documentId");
    if (!mongoose.isValidObjectId(id) || !mongoose.isValidObjectId(documentId)) {
      throw new BadRequestError("Invalid ID format");
    }
    const task = await taskService.removeAttachment(id, documentId, req.user!);
    sendSuccess(res, task);
  })
);

tasksRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const task = await taskService.getTaskById(id, req.user!);
    sendSuccess(res, task);
  })
);

tasksRouter.patch(
  "/:id",
  validate(updateTaskBodySchema),
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    const body = req.body as z.infer<typeof updateTaskBodySchema>;
    let dueDate: Date | undefined | null = undefined;
    if (body.dueDate !== undefined) {
      if (body.dueDate === "") {
        dueDate = null;
      } else {
        const d = new Date(body.dueDate);
        if (Number.isNaN(d.getTime())) {
          throw new BadRequestError("Invalid dueDate");
        }
        dueDate = d;
      }
    }
    const task = await taskService.updateTask(
      id,
      {
        title: body.title,
        description: body.description,
        priority: body.priority,
        assignedTo: body.assignedTo,
        companyId: body.companyId,
        clientId: body.clientId,
        dueDate,
        tags: body.tags,
        estimatedHours: body.estimatedHours
      },
      req.user!
    );
    sendSuccess(res, task);
  })
);

tasksRouter.delete(
  "/:id",
  requireRole("admin", "manager"),
  asyncHandler(async (req, res) => {
    const id = getRouteParamId(req, "id");
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestError("Invalid ID format");
    }
    await taskService.deleteTask(id, req.user!);
    sendNoContent(res);
  })
);
