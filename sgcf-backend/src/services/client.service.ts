import mongoose from "mongoose";

import { Client, IClientDocument } from "../models/Client";
import { Company } from "../models/Company";
import { DueItem } from "../models/DueItem";
import { User } from "../models/User";
import { JwtPayload } from "../types";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError
} from "../utils/errors";

const escapeRegex = (value: string): string => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

export const createClient = async (
  data: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    address?: string;
    city?: string;
    postalCode?: string;
    notes?: string;
    userId?: string;
  },
  createdByUserId: string
): Promise<IClientDocument> => {
  const normalizedEmail = data.email.toLowerCase().trim();
  const existing = await Client.findOne({ email: normalizedEmail });
  if (existing) {
    throw new ConflictError("Email already exists");
  }

  if (data.userId !== undefined) {
    const user = await User.findById(data.userId);
    if (!user) {
      throw new BadRequestError("User not found");
    }
    if (user.role !== "client") {
      throw new BadRequestError("Linked user must have role client");
    }
    const linked = await Client.findOne({ userId: data.userId });
    if (linked) {
      throw new ConflictError("This user is already linked to another client");
    }
  }

  const created = await Client.create({
    firstName: data.firstName.trim(),
    lastName: data.lastName.trim(),
    email: normalizedEmail,
    phone: data.phone?.trim(),
    address: data.address?.trim(),
    city: data.city?.trim(),
    postalCode: data.postalCode?.trim(),
    notes: data.notes?.trim(),
    userId: data.userId ? new mongoose.Types.ObjectId(data.userId) : null,
    createdBy: new mongoose.Types.ObjectId(createdByUserId)
  });

  if (data.userId !== undefined) {
    await User.findByIdAndUpdate(data.userId, { clientId: created._id });
  }

  return created;
};

export const listClients = async (
  requestingUser: JwtPayload,
  filters: { search?: string; isActive?: boolean; city?: string },
  page: number,
  limit: number
): Promise<{ clients: IClientDocument[]; total: number }> => {
  if (requestingUser.role === "client") {
    const client = await Client.findOne({ userId: requestingUser.userId });
    if (!client) {
      return { clients: [], total: 0 };
    }
    return { clients: [client], total: 1 };
  }

  const query: Record<string, unknown> = {};

  if (filters.isActive !== undefined) {
    query.isActive = filters.isActive;
  } else {
    query.isActive = true;
  }

  if (requestingUser.role === "employee") {
    query.createdBy = new mongoose.Types.ObjectId(requestingUser.userId);
  }

  if (filters.city !== undefined && filters.city.trim().length > 0) {
    query.city = filters.city.trim();
  }

  if (filters.search !== undefined && filters.search.trim().length > 0) {
    const term = escapeRegex(filters.search.trim());
    query.$or = [
      { firstName: { $regex: term, $options: "i" } },
      { lastName: { $regex: term, $options: "i" } },
      { email: { $regex: term, $options: "i" } }
    ];
  }

  const skip = (page - 1) * limit;

  const [clients, total] = await Promise.all([
    Client.find(query).sort({ lastName: 1, firstName: 1 }).skip(skip).limit(limit).exec(),
    Client.countDocuments(query)
  ]);

  return { clients, total };
};

export const getClientById = async (id: string, requestingUser: JwtPayload): Promise<IClientDocument> => {
  const client = await Client.findById(id);
  if (!client) {
    throw new NotFoundError("Client not found");
  }

  if (requestingUser.role === "client") {
    if (!client.userId || client.userId.toString() !== requestingUser.userId) {
      throw new ForbiddenError("Insufficient permissions");
    }
  }

  return client;
};

export const updateClient = async (
  id: string,
  data: Partial<{
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    address: string;
    city: string;
    postalCode: string;
    notes: string;
    userId: string | null;
  }>,
  updatedByUserId: string
): Promise<IClientDocument> => {
  const client = await Client.findById(id);
  if (!client) {
    throw new NotFoundError("Client not found");
  }

  if (data.email !== undefined) {
    const normalizedEmail = data.email.toLowerCase().trim();
    const taken = await Client.findOne({
      email: normalizedEmail,
      _id: { $ne: client._id }
    });
    if (taken) {
      throw new ConflictError("Email already exists");
    }
    client.email = normalizedEmail;
  }

  if (data.firstName !== undefined) {
    client.firstName = data.firstName.trim();
  }
  if (data.lastName !== undefined) {
    client.lastName = data.lastName.trim();
  }
  if (data.phone !== undefined) {
    client.phone = data.phone.trim();
  }
  if (data.address !== undefined) {
    client.address = data.address.trim();
  }
  if (data.city !== undefined) {
    client.city = data.city.trim();
  }
  if (data.postalCode !== undefined) {
    client.postalCode = data.postalCode.trim();
  }
  if (data.notes !== undefined) {
    client.notes = data.notes.trim();
  }

  if (data.userId !== undefined) {
    if (data.userId === null) {
      if (client.userId) {
        await User.findByIdAndUpdate(client.userId, { clientId: null });
      }
      client.userId = null;
    } else {
      const user = await User.findById(data.userId);
      if (!user) {
        throw new BadRequestError("User not found");
      }
      if (user.role !== "client") {
        throw new BadRequestError("Linked user must have role client");
      }
      const linked = await Client.findOne({
        userId: data.userId,
        _id: { $ne: client._id }
      });
      if (linked) {
        throw new ConflictError("This user is already linked to another client");
      }
      if (client.userId && client.userId.toString() !== data.userId) {
        await User.findByIdAndUpdate(client.userId, { clientId: null });
      }
      client.userId = new mongoose.Types.ObjectId(data.userId);
      await User.findByIdAndUpdate(data.userId, { clientId: client._id });
    }
  }

  client.updatedBy = new mongoose.Types.ObjectId(updatedByUserId);
  await client.save();
  return client;
};

export const deleteClient = async (id: string): Promise<void> => {
  const client = await Client.findById(id);
  if (!client) {
    throw new NotFoundError("Client not found");
  }

  const count = await Company.countDocuments({
    clientId: id,
    isActive: true
  });

  if (count > 0) {
    throw new ConflictError(
      `Cannot delete client: ${count} active ${count === 1 ? "company" : "companies"} exist`
    );
  }

  await Client.findByIdAndDelete(id);
};

export const archiveClient = async (id: string, updatedByUserId: string): Promise<IClientDocument> => {
  const client = await Client.findById(id);
  if (!client) {
    throw new NotFoundError("Client not found");
  }

  client.isActive = false;
  client.updatedBy = new mongoose.Types.ObjectId(updatedByUserId);
  await client.save();
  return client;
};

async function countUnpaidInvoicesForClient(clientId: string): Promise<number> {
  try {
    const Invoice = mongoose.model("Invoice");
    return await Invoice.countDocuments({
      clientId: new mongoose.Types.ObjectId(clientId),
      status: { $nin: ["paid", "cancelled"] }
    });
  } catch {
    return 0;
  }
}

export const getClientStats = async (
  id: string
): Promise<{
  companiesCount: number;
  activeCompanies: number;
  pendingDueItems: number;
  unpaidInvoices: number;
}> => {
  const client = await Client.findById(id);
  if (!client) {
    throw new NotFoundError("Client not found");
  }

  const clientOid = new mongoose.Types.ObjectId(id);

  const [companiesCount, activeCompanies, pendingDueItems, unpaidInvoices] = await Promise.all([
    Company.countDocuments({ clientId: clientOid }),
    Company.countDocuments({ clientId: clientOid, isActive: true }),
    DueItem.countDocuments({
      clientId: clientOid,
      status: { $in: ["pending", "overdue"] }
    }),
    countUnpaidInvoicesForClient(id)
  ]);

  return { companiesCount, activeCompanies, pendingDueItems, unpaidInvoices };
};
