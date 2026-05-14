import { prisma } from "../lib/prisma.js";

export async function adminStats() {
  const [
    patients,
    appointmentsToday,
    invoicesOpen,
    queueWaiting,
    lowStock,
    revenueMonth,
  ] = await Promise.all([
    prisma.patient.count(),
    prisma.appointment.count({
      where: {
        startAt: {
          gte: new Date(new Date().setHours(0, 0, 0, 0)),
          lt: new Date(new Date().setHours(23, 59, 59, 999)),
        },
      },
    }),
    prisma.invoice.count({ where: { status: { in: ["DRAFT", "SENT", "PARTIAL"] } } }),
    prisma.queueEntry.count({ where: { status: "WAITING" } }),
    prisma.medicine.findMany({}).then((m) => m.filter((x) => x.stockQty <= x.reorderLevel).length),
    prisma.payment.aggregate({
      where: { paidAt: { gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) } },
      _sum: { amountCents: true },
    }),
  ]);
  return {
    patients,
    appointmentsToday,
    invoicesOpen,
    queueWaiting,
    lowStockCount: lowStock,
    revenueMonthCents: revenueMonth._sum.amountCents ?? 0,
  };
}
