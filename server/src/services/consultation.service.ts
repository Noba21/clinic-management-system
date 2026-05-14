import { prisma } from "../lib/prisma.js";
import { logActivity } from "../utils/activity.js";
import { emitToRoom } from "../lib/socket.js";

export async function getConsultation(id: string) {
  return prisma.consultation.findUnique({
    where: { id },
    include: {
      diagnoses: true,
      labOrders: { include: { results: true } },
      prescriptions: true,
      attachments: true,
      patient: true,
      doctor: { select: { id: true, firstName: true, lastName: true } },
    },
  });
}

export async function createConsultation(
  data: { patientId: string; doctorId: string; appointmentId?: string | null },
  actorId: string
) {
  const c = await prisma.consultation.create({
    data: {
      patientId: data.patientId,
      doctorId: data.doctorId,
      appointmentId: data.appointmentId ?? undefined,
    },
  });
  await logActivity({ actorId, action: "consultation.create", entityType: "Consultation", entityId: c.id });
  return c;
}

export async function saveConsultationDraft(
  id: string,
  data: {
    subjective?: string | null;
    objective?: string | null;
    assessment?: string | null;
    plan?: string | null;
    draftJson?: object | null;
  },
  actorId: string
) {
  const c = await prisma.consultation.update({
    where: { id },
    data: {
      ...data,
      draftJson: data.draftJson as object | undefined,
      autosavedAt: new Date(),
    },
  });
  await logActivity({ actorId, action: "consultation.autosave", entityType: "Consultation", entityId: id });
  return c;
}

export async function finalizeConsultation(id: string, actorId: string) {
  const c = await prisma.consultation.update({
    where: { id },
    data: { finalizedAt: new Date() },
  });
  await logActivity({ actorId, action: "consultation.finalize", entityType: "Consultation", entityId: id });
  return c;
}

export async function addDiagnosis(
  consultationId: string,
  patientId: string,
  data: { icdCode: string; description: string },
  actorId: string
) {
  const d = await prisma.diagnosis.create({
    data: {
      consultationId,
      patientId,
      icdCode: data.icdCode,
      description: data.description,
    },
  });
  await logActivity({ actorId, action: "diagnosis.add", entityType: "Diagnosis", entityId: d.id });
  return d;
}

export async function createLabOrder(
  data: { patientId: string; consultationId?: string | null; testCode: string; testName: string; instructions?: string },
  actorId: string
) {
  const order = await prisma.labOrder.create({
    data: {
      patientId: data.patientId,
      consultationId: data.consultationId ?? undefined,
      testCode: data.testCode,
      testName: data.testName,
      instructions: data.instructions,
    },
  });
  await logActivity({ actorId, action: "lab.order_create", entityType: "LabOrder", entityId: order.id });
  emitToRoom("lab", "lab:order_new", { id: order.id });
  return order;
}

export async function addPrescription(
  data: {
    patientId: string;
    consultationId?: string | null;
    medicineName: string;
    dosage: string;
    frequency: string;
    duration?: string | null;
    notes?: string | null;
  },
  actorId: string
) {
  const p = await prisma.prescription.create({
    data: {
      patientId: data.patientId,
      consultationId: data.consultationId ?? undefined,
      medicineName: data.medicineName,
      dosage: data.dosage,
      frequency: data.frequency,
      duration: data.duration,
      notes: data.notes,
    },
  });
  await logActivity({ actorId, action: "prescription.add", entityType: "Prescription", entityId: p.id });
  return p;
}

export async function addConsultationAttachment(
  consultationId: string,
  data: { title: string; storageKey: string; mimeType?: string },
  actorId: string
) {
  const a = await prisma.consultationAttachment.create({
    data: { consultationId, ...data },
  });
  await logActivity({ actorId, action: "consultation.attachment", entityType: "Consultation", entityId: consultationId });
  return a;
}
