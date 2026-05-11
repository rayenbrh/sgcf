import { constants as fsConstants } from "node:fs";
import { access, mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

import mongoose from "mongoose";
import { v4 as uuidv4 } from "uuid";

import { Client } from "../models/Client";
import { Company } from "../models/Company";
import type { ICompanyDocument } from "../models/Company";
import { Document, IDocumentDocument } from "../models/Document";
import { getExtensionFromMime } from "../middleware/upload.middleware";
import { config } from "../config/env";
import { JwtPayload } from "../types";
import {
  AppError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError
} from "../utils/errors";
import { logger } from "../utils/logger";
import * as notificationService from "./notification.service";

const DEFAULT_FOLDERS = ["Comptabilité", "Déclarations", "Bilans", "Contrats", "Correspondance"] as const;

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

const assertPathUnderUploadRoot = (fullPath: string): void => {
  const base = path.resolve(config.upload.dir);
  const resolved = path.resolve(fullPath);
  const relative = path.relative(base, resolved);
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new ForbiddenError("Invalid file path");
  }
};

const assertCompanyAccess = async (company: { clientId: mongoose.Types.ObjectId }, requestingUser: JwtPayload): Promise<void> => {
  if (requestingUser.role === "client") {
    const cid = await resolveClientObjectIdForPortalUser(requestingUser.userId);
    if (!cid || company.clientId.toString() !== cid.toString()) {
      throw new ForbiddenError("Insufficient permissions");
    }
  }
};

export const createDefaultFolders = async (
  companyId: string,
  clientId: string,
  uploadedByUserId: string
): Promise<IDocumentDocument[]> => {
  const created: IDocumentDocument[] = [];
  const companyOid = new mongoose.Types.ObjectId(companyId);
  const clientOid = new mongoose.Types.ObjectId(clientId);
  const uploadedByOid = new mongoose.Types.ObjectId(uploadedByUserId);

  for (const name of DEFAULT_FOLDERS) {
    const exists = await Document.findOne({
      companyId: companyOid,
      parentId: null,
      name: { $regex: new RegExp(`^${escapeRegex(name)}$`, "i") },
      type: "folder"
    }).exec();

    if (exists) {
      continue;
    }

    const doc = await Document.create({
      name,
      type: "folder",
      companyId: companyOid,
      clientId: clientOid,
      parentId: null,
      uploadedBy: uploadedByOid
    });
    created.push(doc);
  }

  return created;
};

export const listNodes = async (
  requestingUser: JwtPayload,
  companyId: string,
  parentId: string | null
): Promise<IDocumentDocument[]> => {
  const companyDoc = await Company.findById(companyId);
  if (!companyDoc) {
    throw new NotFoundError("Company not found");
  }
  const company = companyDoc as ICompanyDocument;
  await assertCompanyAccess(company, requestingUser);

  const parentFilter =
    parentId === null ? null : new mongoose.Types.ObjectId(parentId);

  const nodes = await Document.find({
    companyId: company._id,
    parentId: parentFilter
  })
    .sort({ type: -1, name: 1 })
    .exec();

  return nodes;
};

export const getNodeById = async (id: string, requestingUser: JwtPayload): Promise<IDocumentDocument> => {
  const node = await Document.findById(id);
  if (!node) {
    throw new NotFoundError("Document not found");
  }
  const companyDoc = await Company.findById(node.companyId);
  if (!companyDoc) {
    throw new NotFoundError("Company not found");
  }
  const company = companyDoc as ICompanyDocument;
  await assertCompanyAccess(company, requestingUser);
  return node;
};

export const getNodePath = async (id: string, requestingUser: JwtPayload): Promise<IDocumentDocument[]> => {
  const node = await Document.findById(id);
  if (!node) {
    throw new NotFoundError("Document not found");
  }
  const companyDoc = await Company.findById(node.companyId);
  if (!companyDoc) {
    throw new NotFoundError("Company not found");
  }
  const company = companyDoc as ICompanyDocument;
  await assertCompanyAccess(company, requestingUser);

  const trail: IDocumentDocument[] = [];
  let current: IDocumentDocument | null = node;

  let depth = 0;
  while (current !== null && depth < 100) {
    trail.unshift(current);
    if (!current.parentId) {
      break;
    }
    const parent: IDocumentDocument | null = await Document.findById(current.parentId);
    if (!parent) {
      break;
    }
    if (parent.companyId.toString() !== node.companyId.toString()) {
      throw new BadRequestError("Invalid document hierarchy");
    }
    current = parent;
    depth += 1;
  }

  return trail;
};

export const createFolder = async (
  data: { name: string; companyId: string; parentId: string | null },
  requestingUser: JwtPayload
): Promise<IDocumentDocument> => {
  const companyDoc = await Company.findById(data.companyId);
  if (!companyDoc) {
    throw new NotFoundError("Company not found");
  }
  const company = companyDoc as ICompanyDocument;
  await assertCompanyAccess(company, requestingUser);

  let parentFilter: mongoose.Types.ObjectId | null = null;
  if (data.parentId !== null) {
    const parent: IDocumentDocument | null = await Document.findById(data.parentId);
    if (!parent || parent.companyId.toString() !== company.id) {
      throw new BadRequestError("Parent folder not found");
    }
    if (parent.type !== "folder") {
      throw new BadRequestError("Parent must be a folder");
    }
    parentFilter = parent._id as mongoose.Types.ObjectId;
  }

  const trimmed = data.name.trim();
  const taken = await Document.findOne({
    companyId: company._id,
    parentId: parentFilter,
    name: { $regex: new RegExp(`^${escapeRegex(trimmed)}$`, "i") },
    type: "folder"
  }).exec();

  if (taken) {
    throw new ConflictError("A folder with this name already exists here");
  }

  return Document.create({
    name: trimmed,
    type: "folder",
    companyId: company._id,
    clientId: company.clientId,
    parentId: parentFilter,
    uploadedBy: new mongoose.Types.ObjectId(requestingUser.userId)
  });
};

export const uploadFile = async (
  data: {
    companyId: string;
    clientId: string;
    parentId: string | null;
    originalName: string;
    mimeType: string;
    buffer: Buffer;
    fileSize: number;
  },
  requestingUser: JwtPayload
): Promise<IDocumentDocument> => {
  const companyDoc = await Company.findById(data.companyId);
  if (!companyDoc) {
    throw new NotFoundError("Company not found");
  }
  const company = companyDoc as ICompanyDocument;
  await assertCompanyAccess(company, requestingUser);

  if (company.clientId.toString() !== data.clientId) {
    throw new ForbiddenError("Insufficient permissions");
  }

  let parentFilter: mongoose.Types.ObjectId | null = null;
  if (data.parentId !== null) {
    const parentDoc: IDocumentDocument | null = await Document.findById(data.parentId);
    if (!parentDoc || parentDoc.companyId.toString() !== company.id) {
      throw new BadRequestError("Parent folder not found");
    }
    if (parentDoc.type !== "folder") {
      throw new BadRequestError("Parent must be a folder");
    }
    parentFilter = parentDoc._id as mongoose.Types.ObjectId;
  }

  const nameTrim = data.originalName.trim();
  const dup = await Document.findOne({
    companyId: company._id,
    parentId: parentFilter,
    name: nameTrim,
    type: "file"
  }).exec();

  if (dup) {
    throw new ConflictError("A file with this name already exists in this folder");
  }

  const dir = path.resolve(config.upload.dir, data.clientId, data.companyId);
  assertPathUnderUploadRoot(dir);

  await mkdir(dir, { recursive: true });

  const ext = getExtensionFromMime(data.mimeType);
  const filename = `${uuidv4()}.${ext}`;
  const filePath = path.join(dir, filename);
  assertPathUnderUploadRoot(filePath);

  await writeFile(filePath, data.buffer);

  const created = await Document.create({
    name: nameTrim,
    type: "file",
    companyId: company._id,
    clientId: company.clientId,
    parentId: parentFilter,
    filePath,
    fileSize: data.fileSize,
    mimeType: data.mimeType,
    uploadedBy: new mongoose.Types.ObjectId(requestingUser.userId)
  });

  void notificationService
    .onDocumentUploaded(
      {
        _id: created._id as mongoose.Types.ObjectId,
        name: created.name,
        companyId: created.companyId as mongoose.Types.ObjectId,
        clientId: created.clientId as mongoose.Types.ObjectId
      },
      requestingUser
    )
    .catch((err: unknown) => {
      logger.error("onDocumentUploaded failed", { err });
    });

  return created;
};

export const downloadFile = async (
  id: string,
  requestingUser: JwtPayload
): Promise<{ filePath: string; document: IDocumentDocument }> => {
  const fileDoc = await Document.findById(id);
  if (!fileDoc) {
    throw new NotFoundError("Document not found");
  }
  if (fileDoc.type !== "file") {
    throw new BadRequestError("Cannot download a folder");
  }
  const companyDoc = await Company.findById(fileDoc.companyId);
  if (!companyDoc) {
    throw new NotFoundError("Company not found");
  }
  const company = companyDoc as ICompanyDocument;
  await assertCompanyAccess(company, requestingUser);

  const fp = fileDoc.filePath;
  if (!fp) {
    throw new NotFoundError("File not found on server");
  }

  assertPathUnderUploadRoot(fp);

  try {
    await access(fp, fsConstants.R_OK);
  } catch {
    throw new NotFoundError("File not found on server");
  }

  return { filePath: fp, document: fileDoc };
};

export const renameNode = async (id: string, newName: string, requestingUser: JwtPayload): Promise<IDocumentDocument> => {
  if (requestingUser.role === "client") {
    throw new ForbiddenError("Insufficient permissions");
  }

  const node = await Document.findById(id);
  if (!node) {
    throw new NotFoundError("Document not found");
  }

  if (requestingUser.role === "employee") {
    if (node.uploadedBy.toString() !== requestingUser.userId) {
      throw new ForbiddenError("Insufficient permissions");
    }
  }

  const companyDoc = await Company.findById(node.companyId);
  if (!companyDoc) {
    throw new NotFoundError("Company not found");
  }
  const company = companyDoc as ICompanyDocument;
  await assertCompanyAccess(company, requestingUser);

  const trimmed = newName.trim();
  const parentFilter = node.parentId;

  const taken = await Document.findOne({
    companyId: node.companyId,
    parentId: parentFilter,
    type: node.type,
    name: node.type === "folder" ? { $regex: new RegExp(`^${escapeRegex(trimmed)}$`, "i") } : trimmed,
    _id: { $ne: node._id }
  }).exec();

  if (taken) {
    throw new ConflictError("This name is already used in this folder");
  }

  node.name = trimmed;
  await node.save();
  return node;
};

export async function isDescendant(targetId: string, ancestorId: string): Promise<boolean> {
  let current: string | null = targetId;
  let depth = 0;
  while (current !== null && depth < 50) {
    if (current === ancestorId) {
      return true;
    }
    const leanParent: {
      parentId?: mongoose.Types.ObjectId | null;
    } | null = await Document.findById(current).select("parentId").lean();
    if (!leanParent) {
      return false;
    }
    current = leanParent.parentId ? leanParent.parentId.toString() : null;
    depth += 1;
  }
  if (depth >= 50) {
    throw new AppError("Folder structure too deep", 400);
  }
  return false;
}

export const moveNode = async (
  id: string,
  newParentId: string | null,
  requestingUser: JwtPayload
): Promise<IDocumentDocument> => {
  if (requestingUser.role !== "admin" && requestingUser.role !== "manager") {
    throw new ForbiddenError("Insufficient permissions");
  }

  const node = await Document.findById(id);
  if (!node) {
    throw new NotFoundError("Document not found");
  }

  const companyDoc = await Company.findById(node.companyId);
  if (!companyDoc) {
    throw new NotFoundError("Company not found");
  }
  const company = companyDoc as ICompanyDocument;
  await assertCompanyAccess(company, requestingUser);

  if (newParentId !== null) {
    const parent = await Document.findById(newParentId);
    if (!parent || parent.companyId.toString() !== node.companyId.toString()) {
      throw new BadRequestError("Target folder not found");
    }
    if (parent.type !== "folder") {
      throw new BadRequestError("Target must be a folder");
    }

    if (node.type === "folder") {
      const circular = await isDescendant(newParentId, String(node._id));
      if (circular) {
        throw new BadRequestError("Cannot move a folder into its own subfolder");
      }
    }
  }

  const destParent = newParentId === null ? null : new mongoose.Types.ObjectId(newParentId);

  const conflicting = await Document.findOne({
    companyId: node.companyId,
    parentId: destParent,
    name:
      node.type === "folder"
        ? { $regex: new RegExp(`^${escapeRegex(node.name)}$`, "i") }
        : node.name,
    type: node.type,
    _id: { $ne: node._id }
  }).exec();

  if (conflicting) {
    throw new ConflictError("A node with this name already exists in the destination folder");
  }

  node.parentId = destParent;
  await node.save();
  return node;
};

const deleteSubtree = async (
  folderId: mongoose.Types.ObjectId,
  companyId: mongoose.Types.ObjectId
): Promise<{ deletedNodes: number; deletedFiles: number }> => {
  const queue: string[] = [folderId.toString()];
  const fileEntries: { id: mongoose.Types.ObjectId; filePath?: string }[] = [];
  const folderVisitOrder: string[] = [];

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) {
      break;
    }
    folderVisitOrder.push(current);

    const children = await Document.find({
      parentId: new mongoose.Types.ObjectId(current),
      companyId
    }).exec();

    for (const ch of children) {
      const childId = String(ch._id);
      if (ch.type === "file") {
        fileEntries.push({ id: new mongoose.Types.ObjectId(childId), filePath: ch.filePath });
      } else {
        queue.push(childId);
      }
    }
  }

  let deletedFiles = 0;
  for (const f of fileEntries) {
    if (f.filePath) {
      try {
        assertPathUnderUploadRoot(f.filePath);
        await unlink(f.filePath);
      } catch {
        // ignore missing file
      }
    }
    await Document.findByIdAndDelete(f.id);
    deletedFiles += 1;
  }

  const folderIdsReversed = [...folderVisitOrder].reverse();
  for (const fid of folderIdsReversed) {
    await Document.findByIdAndDelete(fid);
  }

  return {
    deletedNodes: fileEntries.length + folderIdsReversed.length,
    deletedFiles
  };
};

export const deleteNode = async (
  id: string,
  requestingUser: JwtPayload
): Promise<{ deletedNodes: number; deletedFiles: number }> => {
  if (requestingUser.role === "client") {
    throw new ForbiddenError("Insufficient permissions");
  }

  const node = await Document.findById(id);
  if (!node) {
    throw new NotFoundError("Document not found");
  }

  const companyDoc = await Company.findById(node.companyId);
  if (!companyDoc) {
    throw new NotFoundError("Company not found");
  }
  const company = companyDoc as ICompanyDocument;
  await assertCompanyAccess(company, requestingUser);

  const role = requestingUser.role;

  if (role === "employee") {
    if (node.type === "folder") {
      const childCount = await Document.countDocuments({ parentId: node._id, companyId: node.companyId });
      if (childCount > 0) {
        throw new ForbiddenError("Insufficient permissions");
      }
    } else if (node.uploadedBy.toString() !== requestingUser.userId) {
      throw new ForbiddenError("Insufficient permissions");
    }
  }

  logger.warn("Document node deletion", { nodeId: id, type: node.type });

  if (node.type === "file") {
    if (node.filePath) {
      try {
        assertPathUnderUploadRoot(node.filePath);
        await unlink(node.filePath);
      } catch {
        // ignore missing file
      }
    }
    await Document.findByIdAndDelete(node._id);
    return { deletedNodes: 1, deletedFiles: 1 };
  }

  return deleteSubtree(node._id as mongoose.Types.ObjectId, node.companyId as mongoose.Types.ObjectId);
};

export const getCompanyStorageStats = async (
  companyId: string
): Promise<{
  totalFiles: number;
  totalFolders: number;
  totalSize: number;
  largestFile: { name: string; fileSize: number } | null;
}> => {
  const companyDoc = await Company.findById(companyId);
  if (!companyDoc) {
    throw new NotFoundError("Company not found");
  }

  const oid = (companyDoc as ICompanyDocument)._id;

  const agg = await Document.aggregate<{ total: number; sum: number }>([
    { $match: { companyId: oid, type: "file" } },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        sum: { $sum: "$fileSize" }
      }
    }
  ]).exec();
  const fileAgg = agg[0];

  const totalFiles = fileAgg?.total ?? 0;
  const totalSize = fileAgg?.sum ?? 0;

  const totalFolders = await Document.countDocuments({ companyId: oid, type: "folder" });

  const largest = await Document.findOne({ companyId: oid, type: "file" })
    .sort({ fileSize: -1 })
    .select("name fileSize")
    .lean()
    .exec();

  const largestFile =
    largest !== null && largest.fileSize !== undefined
      ? { name: largest.name, fileSize: largest.fileSize }
      : null;

  return {
    totalFiles,
    totalFolders,
    totalSize,
    largestFile
  };
};
