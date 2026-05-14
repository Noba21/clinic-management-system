import { prisma } from "../lib/prisma.js";
import { logActivity } from "../utils/activity.js";
import { emitToRoom } from "../lib/socket.js";
import type { QueueStatus } from "@prisma/client";

export async function listQueue(status?: QueueStatus) {
  return prisma.queueEntry.findMany({
    where: status ? { status } : undefined,
    orderBy: { position: "asc" },
    include: {
      patient: { select: { id: true, firstName: true, lastName: true, mrn: true } },
      appointment: { select: { id: true, startAt: true, reason: true } },
    },
  });
}

export async function enqueueWalkIn(patientId: string, actorId: string) {
  const max = await prisma.queueEntry.aggregate({ _max: { position: true } });
  const position = (max._max.position ?? 0) + 1;
  const entry = await prisma.queueEntry.create({
    data: { patientId, position, status: "WAITING" },
  });
  await logActivity({ actorId, action: "queue.enqueue_walkin", entityType: "QueueEntry", entityId: entry.id });
  emitToRoom("reception", "queue:updated", { id: entry.id });
  emitToRoom("doctors", "queue:updated", { id: entry.id });
  return entry;
}

export async function enqueueFromAppointment(appointmentId: string, actorId: string) {
  const appt = await prisma.appointment.findUnique({ where: { id: appointmentId } });
  if (!appt) throw new Error("Appointment not found");
  const max = await prisma.queueEntry.aggregate({ _max: { position: true } });
  const position = (max._max.position ?? 0) + 1;
  const entry = await prisma.queueEntry.create({
    data: {
      patientId: appt.patientId,
      appointmentId: appt.id,
      position,
      status: "WAITING",
    },
  });
  await prisma.appointment.update({
    where: { id: appointmentId },
    data: { status: "CHECKED_IN" },
  });
  await logActivity({ actorId, action: "queue.enqueue_appt", entityType: "QueueEntry", entityId: entry.id });
  emitToRoom("reception", "queue:updated", { id: entry.id });
  emitToRoom("doctors", "queue:updated", { id: entry.id });
  return entry;
}

export async function updateQueueEntry(
  id: string,
  data: Partial<{ status: QueueStatus; station: string | null; position: number }>,
  actorId: string
) {
  const entry = await prisma.queueEntry.update({ where: { id }, data });
  await logActivity({ actorId, action: "queue.update", entityType: "QueueEntry", entityId: id });
  emitToRoom("reception", "queue:updated", { id });
  emitToRoom("doctors", "queue:updated", { id });
  return entry;
}
