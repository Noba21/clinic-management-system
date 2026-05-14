import { prisma } from "../lib/prisma.js";
import { logActivity } from "../utils/activity.js";
import { randomBytes } from "crypto";

function nextMrn() {
  return `MRN-${Date.now().toString(36).toUpperCase()}-${randomBytes(2).toString("hex").toUpperCase()}`;
}

export async function listPatients(params: { q?: string; page: number; pageSize: number }) {
  const skip = (params.page - 1) * params.pageSize;
  const where = params.q
    ? {
        OR: [
          { firstName: { contains: params.q } },
          { lastName: { contains: params.q } },
          { mrn: { contains: params.q } },
          { phone: { contains: params.q } },
        ],
      }
    : {};
  const [items, total] = await Promise.all([
    prisma.patient.findMany({
      where,
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
      skip,
      take: params.pageSize,
    }),
    prisma.patient.count({ where }),
  ]);
  return { items, total, page: params.page, pageSize: params.pageSize };
}

export async function getPatient(id: string) {
  return prisma.patient.findUnique({
    where: { id },
    include: {
      allergies: true,
      vitals: { orderBy: { takenAt: "desc" }, take: 20 },
      emergencyContacts: true,
      history: { orderBy: { recordedAt: "desc" }, take: 50 },
      documents: { orderBy: { uploadedAt: "desc" } },
      appointments: { orderBy: { startAt: "desc" }, take: 20 },
      consultations: { orderBy: { createdAt: "desc" }, take: 20 },
    },
  });
}

export async function createPatient(
  data: {
    firstName: string;
    lastName: string;
    dateOfBirth: Date;
    gender?: string;
    phone?: string;
    email?: string;
    address?: string;
  },
  actorId: string
) {
  const patient = await prisma.patient.create({
    data: { ...data, mrn: nextMrn() },
  });
  await logActivity({ actorId, action: "patient.create", entityType: "Patient", entityId: patient.id });
  return patient;
}

export async function updatePatient(
  id: string,
  data: Partial<{
    firstName: string;
    lastName: string;
    dateOfBirth: Date;
    gender: string | null;
    phone: string | null;
    email: string | null;
    address: string | null;
  }>,
  actorId: string
) {
  const patient = await prisma.patient.update({ where: { id }, data });
  await logActivity({ actorId, action: "patient.update", entityType: "Patient", entityId: id });
  return patient;
}

export async function addHistory(patientId: string, summary: string, actorId: string) {
  const row = await prisma.patientHistory.create({ data: { patientId, summary } });
  await logActivity({ actorId, action: "patient.history_add", entityType: "Patient", entityId: patientId });
  return row;
}

export async function addAllergy(
  patientId: string,
  data: { substance: string; reaction?: string; severity?: string },
  actorId: string
) {
  const row = await prisma.allergy.create({ data: { patientId, ...data } });
  await logActivity({ actorId, action: "patient.allergy_add", entityType: "Patient", entityId: patientId });
  return row;
}

export async function addVital(
  patientId: string,
  data: { type: string; value: string; unit?: string; recordedBy?: string },
  actorId: string
) {
  const row = await prisma.vital.create({ data: { patientId, ...data } });
  await logActivity({ actorId, action: "patient.vital_add", entityType: "Patient", entityId: patientId });
  return row;
}

export async function addEmergencyContact(
  patientId: string,
  data: { name: string; relationship?: string; phone: string },
  actorId: string
) {
  const row = await prisma.emergencyContact.create({ data: { patientId, ...data } });
  await logActivity({ actorId, action: "patient.emergency_add", entityType: "Patient", entityId: patientId });
  return row;
}

export async function registerDocument(
  patientId: string,
  data: { title: string; storageKey: string; mimeType?: string; sizeBytes?: number },
  actorId: string
) {
  const row = await prisma.patientDocument.create({ data: { patientId, ...data } });
  await logActivity({ actorId, action: "patient.document_add", entityType: "Patient", entityId: patientId });
  return row;
}
