import { prisma } from "../lib/prisma.js";
import { emitToRoom } from "../lib/socket.js";

export async function listThreadsForPatient(patientId: string) {
  return prisma.messageThread.findMany({
    where: { patientId },
    orderBy: { updatedAt: "desc" },
    include: { messages: { orderBy: { createdAt: "asc" }, take: 50 } },
  });
}

export async function ensureThread(patientId: string, subject?: string) {
  const existing = await prisma.messageThread.findFirst({ where: { patientId } });
  if (existing) return existing;
  return prisma.messageThread.create({ data: { patientId, subject } });
}

export async function postMessage(threadId: string, senderId: string, patientId: string, body: string) {
  const msg = await prisma.message.create({
    data: { threadId, senderId, patientId, body },
  });
  await prisma.messageThread.update({
    where: { id: threadId },
    data: { updatedAt: new Date() },
  });
  emitToRoom(`patient:${patientId}`, "message:new", { threadId });
  emitToRoom("staff:messaging", "message:new", { threadId, patientId });
  return msg;
}

export async function listNotifications(userId: string, unreadOnly?: boolean) {
  return prisma.notification.findMany({
    where: { userId, readAt: unreadOnly ? null : undefined },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
}

export async function markNotificationRead(id: string, userId: string) {
  return prisma.notification.updateMany({
    where: { id, userId },
    data: { readAt: new Date() },
  });
}
