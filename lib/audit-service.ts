import "server-only";

import connectDB from "@/lib/mongodb";
import AuditLog from "@/models/AuditLog";

interface CreateAuditLogInput {
  eventId?: string | null;

  adminId: string;

  action: string;

  resourceType: string;

  resourceId?: string;

  description: string;

  metadata?: Record<string, unknown>;

  ipAddress?: string | null;

  userAgent?: string | null;
}

export async function createAuditLog(data: CreateAuditLogInput) {
  await connectDB();

  return AuditLog.create({
    eventId: data.eventId || undefined,

    adminId: data.adminId,

    action: data.action,

    resourceType: data.resourceType,

    resourceId: data.resourceId,

    description: data.description,

    metadata: data.metadata || {},

    ipAddress: data.ipAddress || undefined,

    userAgent: data.userAgent || undefined,
  });
}
