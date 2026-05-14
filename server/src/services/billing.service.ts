import { prisma } from "../lib/prisma.js";
import { logActivity } from "../utils/activity.js";

export async function listInvoices(params: { patientId?: string; status?: string; page: number; pageSize: number }) {
  const skip = (params.page - 1) * params.pageSize;
  const where: Record<string, unknown> = {};
  if (params.patientId) where.patientId = params.patientId;
  if (params.status) where.status = params.status;
  const [items, total] = await Promise.all([
    prisma.invoice.findMany({
      where,
      include: { lineItems: true, payments: true, patient: { select: { id: true, firstName: true, lastName: true, mrn: true } } },
      orderBy: { createdAt: "desc" },
      skip,
      take: params.pageSize,
    }),
    prisma.invoice.count({ where }),
  ]);
  return { items, total, page: params.page, pageSize: params.pageSize };
}

function nextInvoiceNumber() {
  return `INV-${Date.now()}`;
}

export async function createInvoice(
  data: {
    patientId: string;
    lineItems: { description: string; quantity: number; unitCents: number }[];
  },
  actorId: string
) {
  let totalCents = 0;
  const lines = data.lineItems.map((l) => {
    const total = l.quantity * l.unitCents;
    totalCents += total;
    return { description: l.description, quantity: l.quantity, unitCents: l.unitCents, totalCents: total };
  });
  const inv = await prisma.invoice.create({
    data: {
      patientId: data.patientId,
      number: nextInvoiceNumber(),
      status: "DRAFT",
      totalCents,
      lineItems: { create: lines },
    },
    include: { lineItems: true },
  });
  await logActivity({ actorId, action: "invoice.create", entityType: "Invoice", entityId: inv.id });
  return inv;
}

export async function updateInvoiceStatus(id: string, status: "DRAFT" | "SENT" | "PARTIAL" | "PAID" | "VOID", actorId: string) {
  const inv = await prisma.invoice.update({ where: { id }, data: { status } });
  await logActivity({ actorId, action: "invoice.status", entityType: "Invoice", entityId: id });
  return inv;
}

export async function recordPayment(
  invoiceId: string,
  data: { amountCents: number; method: "CASH" | "CARD" | "TRANSFER" | "INSURANCE" | "OTHER"; reference?: string },
  actorId: string
) {
  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: { payments: true },
  });
  if (!invoice) throw new Error("Invoice not found");
  const paid = invoice.payments.reduce((s, p) => s + p.amountCents, 0);
  const newPaid = paid + data.amountCents;
  let status = invoice.status;
  if (newPaid >= invoice.totalCents) status = "PAID";
  else if (newPaid > 0) status = "PARTIAL";
  const payment = await prisma.$transaction(async (tx) => {
    const p = await tx.payment.create({
      data: {
        invoiceId,
        amountCents: data.amountCents,
        method: data.method,
        reference: data.reference,
      },
    });
    await tx.invoice.update({ where: { id: invoiceId }, data: { status } });
    return p;
  });
  await logActivity({ actorId, action: "payment.record", entityType: "Invoice", entityId: invoiceId });
  return payment;
}

export async function listExpenses(params: { page: number; pageSize: number }) {
  const skip = (params.page - 1) * params.pageSize;
  const [items, total] = await Promise.all([
    prisma.expense.findMany({ orderBy: { incurredAt: "desc" }, skip, take: params.pageSize }),
    prisma.expense.count(),
  ]);
  return { items, total, page: params.page, pageSize: params.pageSize };
}

export async function createExpense(
  data: { description: string; amountCents: number; category?: string; incurredAt?: Date },
  actorId: string
) {
  const e = await prisma.expense.create({
    data: {
      description: data.description,
      amountCents: data.amountCents,
      category: data.category,
      incurredAt: data.incurredAt ?? new Date(),
    },
  });
  await logActivity({ actorId, action: "expense.create", entityType: "Expense", entityId: e.id });
  return e;
}
