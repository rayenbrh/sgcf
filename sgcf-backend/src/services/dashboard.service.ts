import { AIRequest } from "../models/AIRequest";
import { AuditLog } from "../models/AuditLog";
import { Client } from "../models/Client";
import { Company } from "../models/Company";
import { CompanyType } from "../models/CompanyType";
import { Document } from "../models/Document";
import { DueItem } from "../models/DueItem";
import { Invoice } from "../models/Invoice";
import { Payment } from "../models/Payment";
import { Task } from "../models/Task";
import { logger } from "../utils/logger";

export interface RecentActivityItem {
  action: string;
  userEmail: string;
  resourceType: string;
  resourceId: string;
  createdAt: Date;
}

export interface DashboardData {
  clients: {
    total: number;
    active: number;
    newThisMonth: number;
  };
  companies: {
    total: number;
    active: number;
    byType: Array<{ typeId: string; typeName: string; count: number }>;
  };
  dueItems: {
    pending: number;
    overdue: number;
    ready: number;
    invoiced: number;
    paid: number;
    totalOverdueAmount: number;
    totalReadyAmount: number;
  };
  invoices: {
    draft: number;
    sent: number;
    paid: number;
    cancelled: number;
    totalRevenue: number;
    revenueThisMonth: number;
    overdueInvoices: number;
    averageInvoiceValue: number;
  };
  payments: {
    totalRecorded: number;
    totalAmount: number;
    thisMonthAmount: number;
  };
  tasks: {
    todo: number;
    inProgress: number;
    done: number;
    overdue: number;
  };
  documents: {
    totalFiles: number;
    totalFolders: number;
    totalSizeBytes: number;
  };
  aiStudio: {
    totalGenerations: number;
    generationsThisMonth: number;
    successRate: number;
    totalTokensUsed: number;
  };
  recentActivity: RecentActivityItem[];
  generatedAt: Date;
  period: { from: Date; to: Date };
}

let dashboardCache: { data: DashboardData; expiresAt: number } | null = null;

export function invalidateDashboardCache(): void {
  dashboardCache = null;
}

async function safeQuery<T>(label: string, fn: () => Promise<T>, defaultValue: T): Promise<T> {
  try {
    return await fn();
  } catch (err: unknown) {
    logger.error("Dashboard query failed", { err, label });
    return defaultValue;
  }
}

export async function getDashboardData(): Promise<DashboardData> {
  if (dashboardCache !== null && dashboardCache.expiresAt > Date.now()) {
    return dashboardCache.data;
  }

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
  const period = { from: monthStart, to: monthEnd };

  const companyTypeColl = CompanyType.collection.collectionName;

  const [
    clientsTotal,
    clientsActive,
    clientsNew,
    companiesTotal,
    companiesActive,
    companiesByType,
    dueAgg,
    invoiceFacet,
    paymentFacet,
    taskFacet,
    docFacet,
    aiFacet,
    recentRaw
  ] = await Promise.all([
    safeQuery("clients.total", () => Client.countDocuments(), 0),
    safeQuery("clients.active", () => Client.countDocuments({ isActive: true }), 0),
    safeQuery("clients.newThisMonth", () => Client.countDocuments({ createdAt: { $gte: monthStart, $lte: monthEnd } }), 0),
    safeQuery("companies.total", () => Company.countDocuments(), 0),
    safeQuery("companies.active", () => Company.countDocuments({ isActive: true }), 0),
    safeQuery(
      "companies.byType",
      () =>
        Company.aggregate<{ typeId: string; typeName: string; count: number }>([
          { $match: { isActive: true } },
          { $group: { _id: "$typeId", count: { $sum: 1 } } },
          {
            $lookup: {
              from: companyTypeColl,
              localField: "_id",
              foreignField: "_id",
              as: "type"
            }
          },
          { $unwind: "$type" },
          {
            $project: {
              typeId: { $toString: "$_id" },
              typeName: "$type.name",
              count: 1,
              _id: 0
            }
          }
        ]),
      []
    ),
    safeQuery(
      "dueItems.aggregate",
      () =>
        DueItem.aggregate<{
          _id: string;
          count: number;
          totalAmount: number;
        }>([
          {
            $group: {
              _id: "$status",
              count: { $sum: 1 },
              totalAmount: { $sum: "$amount" }
            }
          }
        ]),
      []
    ),
    safeQuery(
      "invoices.facet",
      () =>
        Invoice.aggregate<{
          byStatus: Array<{ _id: string; count: number; total: number }>;
          revenueThisMonth: Array<{ sum: number }>;
          overdueInvoices: Array<{ count: number }>;
          average: Array<{ avg: number }>;
        }>([
          {
            $facet: {
              byStatus: [
                {
                  $group: {
                    _id: "$status",
                    count: { $sum: 1 },
                    total: { $sum: "$total" }
                  }
                }
              ],
              revenueThisMonth: [
                {
                  $match: {
                    status: "paid",
                    paidAt: { $gte: monthStart, $lte: monthEnd }
                  }
                },
                { $group: { _id: null, sum: { $sum: "$total" } } }
              ],
              overdueInvoices: [{ $match: { status: "sent", isOverdue: true } }, { $count: "count" }],
              average: [{ $match: { status: "paid" } }, { $group: { _id: null, avg: { $avg: "$total" } } }]
            }
          }
        ]).then((r) => r[0]),
      {
        byStatus: [],
        revenueThisMonth: [],
        overdueInvoices: [],
        average: []
      }
    ),
    safeQuery(
      "payments.facet",
      () =>
        Payment.aggregate<{
          total: Array<{ count: number; amount: number }>;
          thisMonth: Array<{ amount: number }>;
        }>([
          {
            $facet: {
              total: [{ $group: { _id: null, count: { $sum: 1 }, amount: { $sum: "$amount" } } }],
              thisMonth: [
                { $match: { paidAt: { $gte: monthStart, $lte: monthEnd } } },
                { $group: { _id: null, amount: { $sum: "$amount" } } }
              ]
            }
          }
        ]).then((r) => r[0]),
      { total: [], thisMonth: [] }
    ),
    safeQuery(
      "tasks.facet",
      () =>
        Task.aggregate<{
          byStatus: Array<{ _id: string; count: number }>;
          overdue: Array<{ count: number }>;
        }>([
          { $match: { isDeleted: false } },
          {
            $facet: {
              byStatus: [{ $group: { _id: "$status", count: { $sum: 1 } } }],
              overdue: [
                {
                  $match: {
                    dueDate: { $lt: now },
                    status: { $ne: "done" }
                  }
                },
                { $count: "count" }
              ]
            }
          }
        ]).then((r) => r[0]),
      { byStatus: [], overdue: [] }
    ),
    safeQuery(
      "documents.facet",
      () =>
        Document.aggregate<{
          files: Array<{ count: number; size: number }>;
          folders: Array<{ count: number }>;
        }>([
          {
            $facet: {
              files: [
                { $match: { type: "file" } },
                {
                  $group: {
                    _id: null,
                    count: { $sum: 1 },
                    size: { $sum: { $ifNull: ["$fileSize", 0] } }
                  }
                }
              ],
              folders: [{ $match: { type: "folder" } }, { $count: "count" }]
            }
          }
        ]).then((r) => r[0]),
      { files: [], folders: [] }
    ),
    safeQuery(
      "ai.facet",
      () =>
        AIRequest.aggregate<{
          total: Array<{ count: number; tokens: number }>;
          thisMonth: Array<{ count: number }>;
          failed: Array<{ count: number }>;
        }>([
          {
            $facet: {
              total: [
                {
                  $group: {
                    _id: null,
                    count: { $sum: 1 },
                    tokens: { $sum: { $ifNull: ["$tokensUsed", 0] } }
                  }
                }
              ],
              thisMonth: [{ $match: { createdAt: { $gte: monthStart, $lte: monthEnd } } }, { $count: "count" }],
              failed: [{ $match: { status: "failed" } }, { $count: "count" }]
            }
          }
        ]).then((r) => r[0]),
      { total: [], thisMonth: [], failed: [] }
    ),
    safeQuery(
      "audit.recent",
      () =>
        AuditLog.find()
          .sort({ createdAt: -1 })
          .limit(20)
          .select("action userEmail resourceType resourceId createdAt")
          .lean()
          .exec(),
      [] as Array<{
        action: string;
        userEmail?: string;
        resourceType: string;
        resourceId?: string;
        createdAt: Date;
      }>
    )
  ]);

  const dueMap = new Map<string, { count: number; totalAmount: number }>();
  for (const row of dueAgg) {
    dueMap.set(row._id, { count: row.count, totalAmount: row.totalAmount });
  }

  const dueItems = {
    pending: dueMap.get("pending")?.count ?? 0,
    overdue: dueMap.get("overdue")?.count ?? 0,
    ready: dueMap.get("ready")?.count ?? 0,
    invoiced: dueMap.get("invoiced")?.count ?? 0,
    paid: dueMap.get("paid")?.count ?? 0,
    totalOverdueAmount: dueMap.get("overdue")?.totalAmount ?? 0,
    totalReadyAmount: dueMap.get("ready")?.totalAmount ?? 0
  };

  const invBy = new Map<string, { count: number; total: number }>();
  for (const row of invoiceFacet.byStatus) {
    invBy.set(row._id, { count: row.count, total: row.total });
  }

  const totalRevenue = invBy.get("paid")?.total ?? 0;
  const revenueThisMonth = invoiceFacet.revenueThisMonth[0]?.sum ?? 0;
  const overdueInvoices = invoiceFacet.overdueInvoices[0]?.count ?? 0;
  const averageInvoiceValue = invoiceFacet.average[0]?.avg ?? 0;

  const payTotal = paymentFacet.total[0];
  const payMonth = paymentFacet.thisMonth[0];

  const taskBy = new Map<string, number>();
  for (const row of taskFacet.byStatus) {
    taskBy.set(row._id, row.count);
  }

  const filesRow = docFacet.files[0];
  const foldersCount = docFacet.folders[0]?.count ?? 0;

  const aiTotal = aiFacet.total[0];
  const aiGenMonth = aiFacet.thisMonth[0]?.count ?? 0;
  const aiFailed = aiFacet.failed[0]?.count ?? 0;
  const totalGen = aiTotal?.count ?? 0;
  const successRate = totalGen === 0 ? 0 : ((totalGen - aiFailed) / totalGen) * 100;

  const recentActivity: RecentActivityItem[] = recentRaw.map((row) => ({
    action: row.action,
    userEmail: row.userEmail ?? "",
    resourceType: row.resourceType,
    resourceId: row.resourceId ?? "",
    createdAt: row.createdAt
  }));

  const data: DashboardData = {
    clients: {
      total: clientsTotal,
      active: clientsActive,
      newThisMonth: clientsNew
    },
    companies: {
      total: companiesTotal,
      active: companiesActive,
      byType: companiesByType
    },
    dueItems,
    invoices: {
      draft: invBy.get("draft")?.count ?? 0,
      sent: invBy.get("sent")?.count ?? 0,
      paid: invBy.get("paid")?.count ?? 0,
      cancelled: invBy.get("cancelled")?.count ?? 0,
      totalRevenue,
      revenueThisMonth,
      overdueInvoices,
      averageInvoiceValue
    },
    payments: {
      totalRecorded: payTotal?.count ?? 0,
      totalAmount: payTotal?.amount ?? 0,
      thisMonthAmount: payMonth?.amount ?? 0
    },
    tasks: {
      todo: taskBy.get("todo") ?? 0,
      inProgress: taskBy.get("in_progress") ?? 0,
      done: taskBy.get("done") ?? 0,
      overdue: taskFacet.overdue[0]?.count ?? 0
    },
    documents: {
      totalFiles: filesRow?.count ?? 0,
      totalFolders: foldersCount,
      totalSizeBytes: filesRow?.size ?? 0
    },
    aiStudio: {
      totalGenerations: totalGen,
      generationsThisMonth: aiGenMonth,
      successRate,
      totalTokensUsed: aiTotal?.tokens ?? 0
    },
    recentActivity,
    generatedAt: new Date(),
    period
  };

  dashboardCache = {
    data,
    expiresAt: Date.now() + 60000
  };

  return data;
}
