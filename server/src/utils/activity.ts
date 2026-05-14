import { prisma } from "../lib/prisma.js";

export async function logActivity(params: {
  actorId?: string | null;
  action: string;
  entityType?: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
  ip?: string | null;
}) {
  await prisma.activityLog.create({
    data: {
      actorId: params.actorId ?? undefined,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      metadata: params.metadata as object | undefined,
      ip: params.ip ?? undefined,
    },
  });
}
