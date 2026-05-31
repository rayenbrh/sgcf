/**
 * Tâches supplémentaires pour le Kanban — idempotent par titre unique.
 */
import mongoose from "mongoose";

import { AuditLog } from "../models/AuditLog";
import { Company } from "../models/Company";
import { Task } from "../models/Task";
import { IUserDocument, User } from "../models/User";
import { logger } from "./logger";

export const EXTRA_TASKS_MARKER = "sgcf-seed-extra-tasks-v1";

const EXTRA_TASKS: Array<{
  title: string;
  priority: "low" | "medium" | "high";
  status: "todo" | "in_progress" | "done";
  daysOffset: number;
  tags: string[];
  description: string;
  assignRole: "manager" | "employee" | "admin";
}> = [
  {
    title: "Contrôle déclaration TVA mars 2026",
    priority: "high",
    status: "todo",
    daysOffset: 2,
    tags: ["tva", "urgent"],
    description: "Vérifier bases et crédit TVA avant télédéclaration Tejari.",
    assignRole: "employee"
  },
  {
    title: "Rédiger note de synthèse mensuelle client",
    priority: "medium",
    status: "in_progress",
    daysOffset: 4,
    tags: ["reporting", "client"],
    description: "Synthèse trésorerie et échéances du mois pour envoi au dirigeant.",
    assignRole: "employee"
  },
  {
    title: "Valider dossier bilan 2025",
    priority: "high",
    status: "in_progress",
    daysOffset: 12,
    tags: ["bilan", "validation"],
    description: "Relecture liasse et annexes avant signature client.",
    assignRole: "manager"
  },
  {
    title: "Mettre à jour fiche client portail SGCF",
    priority: "low",
    status: "todo",
    daysOffset: 7,
    tags: ["portail", "client"],
    description: "Vérifier coordonnées et accès portail client.",
    assignRole: "employee"
  },
  {
    title: "Préparer convocation AG ordinaire",
    priority: "medium",
    status: "todo",
    daysOffset: 20,
    tags: ["ag", "juridique"],
    description: "Modèle PV et ordre du jour pour assemblée annuelle.",
    assignRole: "manager"
  },
  {
    title: "Rapprochement compte 411 clients",
    priority: "high",
    status: "in_progress",
    daysOffset: 3,
    tags: ["comptabilité", "411"],
    description: "Lettrage créances et relances impayés > 90 jours.",
    assignRole: "employee"
  },
  {
    title: "Saisie paie mars — vérification CNSS",
    priority: "high",
    status: "todo",
    daysOffset: 1,
    tags: ["paie", "cnss"],
    description: "Contrôle cotisations et déclaration employeur.",
    assignRole: "employee"
  },
  {
    title: "Archiver factures fournisseurs T1",
    priority: "low",
    status: "done",
    daysOffset: -5,
    tags: ["archivage", "fournisseurs"],
    description: "Classement PDF dans arborescence SGCF.",
    assignRole: "employee"
  },
  {
    title: "Point hebdo équipe comptable",
    priority: "medium",
    status: "todo",
    daysOffset: 1,
    tags: ["réunion", "équipe"],
    description: "Revue charge et priorités de la semaine.",
    assignRole: "manager"
  },
  {
    title: "Relance client pièces manquantes",
    priority: "high",
    status: "in_progress",
    daysOffset: 0,
    tags: ["relance", "urgent"],
    description: "Email + appel pour relevés bancaires et factures achats.",
    assignRole: "employee"
  },
  {
    title: "Contrôle retenue à la source loyers",
    priority: "medium",
    status: "todo",
    daysOffset: 9,
    tags: ["irpp", "loyer"],
    description: "Vérifier certificats retenue bailleurs.",
    assignRole: "employee"
  },
  {
    title: "Préparer facturation honoraires trimestre",
    priority: "high",
    status: "todo",
    daysOffset: 6,
    tags: ["facturation", "honoraires"],
    description: "Générer factures cabinet depuis échéances prêtes.",
    assignRole: "manager"
  },
  {
    title: "Mise à jour tableau amortissements",
    priority: "medium",
    status: "in_progress",
    daysOffset: 11,
    tags: ["immobilisations"],
    description: "Dotations et cessions immobilisations N.",
    assignRole: "employee"
  },
  {
    title: "Répondre demande contrôle fiscal",
    priority: "high",
    status: "in_progress",
    daysOffset: 5,
    tags: ["contrôle", "urgent"],
    description: "Compiler pièces demandées par l'administration.",
    assignRole: "manager"
  },
  {
    title: "Formation interne facturation électronique",
    priority: "low",
    status: "done",
    daysOffset: -14,
    tags: ["formation"],
    description: "Session équipe sur nouvelles obligations TTN.",
    assignRole: "manager"
  },
  {
    title: "Export balance auxiliaire fournisseurs",
    priority: "low",
    status: "done",
    daysOffset: -2,
    tags: ["export", "401"],
    description: "Balance âgée pour revue manager.",
    assignRole: "employee"
  },
  {
    title: "Vérifier échéances impayées du mois",
    priority: "high",
    status: "todo",
    daysOffset: 2,
    tags: ["échéances", "recouvrement"],
    description: "Liste échéances en retard et plan de relance.",
    assignRole: "manager"
  },
  {
    title: "Clôturer dossier import-export",
    priority: "medium",
    status: "todo",
    daysOffset: 15,
    tags: ["clôture", "dossier"],
    description: "Dernières écritures et archivage dossier annuel.",
    assignRole: "employee"
  },
  {
    title: "Préparer déclaration IRPP dirigeant",
    priority: "high",
    status: "in_progress",
    daysOffset: 18,
    tags: ["irpp", "dirigeant"],
    description: "Simulation et pièces justificatives revenus.",
    assignRole: "manager"
  },
  {
    title: "Nettoyer doublons documents SGCF",
    priority: "low",
    status: "todo",
    daysOffset: 10,
    tags: ["documents", "qualité"],
    description: "Fusionner fichiers dupliqués dans l'explorateur.",
    assignRole: "employee"
  },
  {
    title: "Suivi trésorerie prévisionnelle 90 jours",
    priority: "medium",
    status: "in_progress",
    daysOffset: 8,
    tags: ["trésorerie"],
    description: "Cash-flow prévisionnel pour client prioritaire.",
    assignRole: "manager"
  },
  {
    title: "Envoyer rappel échéances portail client",
    priority: "medium",
    status: "todo",
    daysOffset: 3,
    tags: ["portail", "échéances"],
    description: "Notification automatique échéances à 7 jours.",
    assignRole: "employee"
  },
  {
    title: "Révision contrat de mission 2026",
    priority: "low",
    status: "done",
    daysOffset: -20,
    tags: ["contrat"],
    description: "Mise à jour tarifs et périmètre prestations.",
    assignRole: "manager"
  },
  {
    title: "Inventaire physique vs comptable",
    priority: "high",
    status: "todo",
    daysOffset: 14,
    tags: ["inventaire", "stock"],
    description: "Écarts stock et régularisations à passer.",
    assignRole: "employee"
  },
  {
    title: "Préparer dossier crédit bancaire client",
    priority: "medium",
    status: "in_progress",
    daysOffset: 7,
    tags: ["banque", "dossier"],
    description: "États financiers et prévisionnel pour banque.",
    assignRole: "manager"
  }
];

function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

function pickUserByRole(staff: IUserDocument[], role: "manager" | "employee" | "admin"): IUserDocument | null {
  const pool = staff.filter((u) => u.role === role);
  if (pool.length === 0) {
    return staff[0] ?? null;
  }
  return pool[Math.floor(Math.random() * pool.length)]!;
}

export async function runExtraTasksSeed(admin: IUserDocument, force = false): Promise<number> {
  if (!force) {
    const done = await AuditLog.findOne({ action: "seed.extraTasks", resourceId: EXTRA_TASKS_MARKER }).lean();
    if (done) {
      logger.info("✓ Tâches extra déjà seedées — skip (npm run seed:tasks -- --force)");
      return 0;
    }
  }

  const companies = await Company.find({}).sort({ name: 1 });
  const staff = await User.find({ role: { $in: ["admin", "manager", "employee"] }, isActive: { $ne: false } });
  const now = new Date();
  let created = 0;

  for (let i = 0; i < EXTRA_TASKS.length; i++) {
    const tpl = EXTRA_TASKS[i]!;
    const company = companies[i % companies.length];
    if (!company) {
      continue;
    }

    const title = `${tpl.title} — ${company.name}`;
    const exists = await Task.findOne({ title, isDeleted: false });
    if (exists) {
      continue;
    }

    const assignee = pickUserByRole(staff, tpl.assignRole) ?? admin;
    const dueDate = addDays(now, tpl.daysOffset);

    await Task.create({
      title,
      description: tpl.description,
      status: tpl.status,
      priority: tpl.priority,
      assignedTo: [assignee._id as mongoose.Types.ObjectId],
      companyId: company._id,
      clientId: company.clientId,
      dueDate,
      tags: tpl.tags,
      estimatedHours: 2 + (i % 5),
      createdBy: admin._id,
      updatedBy: admin._id,
      comments:
        tpl.status !== "todo"
          ? [
              {
                userId: assignee._id as mongoose.Types.ObjectId,
                content: "Tâche créée via seed — en cours de traitement.",
                createdAt: addDays(now, tpl.daysOffset - 1),
                updatedAt: addDays(now, tpl.daysOffset - 1)
              }
            ]
          : []
    });
    created++;
  }

  if (!force) {
    await AuditLog.create({
      userId: admin._id,
      action: "seed.extraTasks",
      resourceType: "system",
      resourceId: EXTRA_TASKS_MARKER,
      details: { count: created },
      ip: "127.0.0.1"
    });
  }

  logger.info(`✓ [tasks] ${created} tâches ajoutées (total: ${await Task.countDocuments({ isDeleted: false })})`);
  return created;
}
