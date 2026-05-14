import { prisma } from "../lib/prisma.js";
import { logActivity } from "../utils/activity.js";
import { emitToRoom } from "../lib/socket.js";
import type { AppointmentMode, AppointmentStatus } from "@prisma/client";

export async function listAppointments(params: {
  from?: Date;
  to?: Date;
  doctorId?: string;
  patientId?: string;
  page: number;
  pageSize: number;
}) {
  const skip = (params.page - 1) * params.pageSize;
  const where: Record<string, unknown> = {};
  if (params.from || params.to) {
    where.startAt = {};
    if (params.from) (where.startAt as { gte?: Date }).gte = params.from;
    if (params.to) (where.startAt as { lte?: Date }).lte = params.to;
  }
  if (params.doctorId) where.doctorId = params.doctorId;
  if (params.patientId) where.patientId = params.patientId;
  const [items, total] = await Promise.all([
    prisma.appointment.findMany({
      where,
      include: { patient: true, doctor: { select: { id: true, firstName: true, lastName: true, email: true } } },
      orderBy: { startAt: "asc" },
      skip,
      take: params.pageSize,
    }),
    prisma.appointment.count({ where }),
  ]);
  return { items, total, page: params.page, pageSize: params.pageSize };
}

export async function createAppointment(
  data: {
    patientId: string;
    doctorId?: string | null;
    startAt: Date;
    endAt: Date;
    reason?: string;
    mode?: AppointmentMode;
    telehealthUrl?: string | null;
  },
  actorId: string
) {
  const appt = await prisma.appointment.create({
    data: {
      patientId: data.patientId,
      doctorId: data.doctorId ?? undefined,
      startAt: data.startAt,
      endAt: data.endAt,
      reason: data.reason,
      mode: data.mode ?? "IN_PERSON",
      telehealthUrl: data.telehealthUrl,
    },
  });
  await logActivity({ actorId, action: "appointment.create", entityType: "Appointment", entityId: appt.id });
  emitToRoom("reception", "appointment:changed", { id: appt.id });
  return appt;
}

export async function updateAppointment(
  id: string,
  data: Partial<{
    doctorId: string | null;
    startAt: Date;
    endAt: Date;
    status: AppointmentStatus;
    reason: string | null;
    notes: string | null;
    mode: AppointmentMode;
    telehealthUrl: string | null;
  }>,
  actorId: string
) {
  const appt = await prisma.appointment.update({ where: { id }, data });
  await logActivity({ actorId, action: "appointment.update", entityType: "Appointment", entityId: id });
  emitToRoom("reception", "appointment:changed", { id });
  if (appt.doctorId) emitToRoom(`doctor:${appt.doctorId}`, "appointment:changed", { id });
  return appt;
}

export async function listSchedules(doctorId: string) {
  return prisma.schedule.findMany({
    where: { doctorId },
    orderBy: { startAt: "asc" },
  });
}

export async function upsertScheduleBlock(
  doctorId: string,
  data: { id?: string; startAt: Date; endAt: Date; recurrenceJson?: object | null },
  actorId: string
) {
  if (data.id) {
    const s = await prisma.schedule.update({
      where: { id: data.id },
      data: { startAt: data.startAt, endAt: data.endAt, recurrenceJson: data.recurrenceJson as object | undefined },
    });
    await logActivity({ actorId, action: "schedule.update", entityId: s.id });
    return s;
  }
  const s = await prisma.schedule.create({
    data: {
      doctorId,
      startAt: data.startAt,
      endAt: data.endAt,
      recurrenceJson: data.recurrenceJson as object | undefined,
    },
  });
  await logActivity({ actorId, action: "schedule.create", entityId: s.id });
  return s;
}
