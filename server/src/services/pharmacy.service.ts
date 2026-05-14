import { prisma } from "../lib/prisma.js";
import { logActivity } from "../utils/activity.js";

export async function listMedicines(params: { q?: string; page: number; pageSize: number }) {
  const skip = (params.page - 1) * params.pageSize;
  const where = params.q
    ? { OR: [{ name: { contains: params.q } }, { sku: { contains: params.q } }, { barcode: { contains: params.q } }] }
    : {};
  const [items, total] = await Promise.all([
    prisma.medicine.findMany({ where, orderBy: { name: "asc" }, skip, take: params.pageSize }),
    prisma.medicine.count({ where }),
  ]);
  return { items, total, page: params.page, pageSize: params.pageSize };
}

export async function upsertMedicine(
  data: {
    id?: string;
    sku: string;
    name: string;
    form?: string;
    strength?: string;
    unitPriceCents?: number;
    stockQty?: number;
    reorderLevel?: number;
    barcode?: string | null;
  },
  actorId: string
) {
  if (data.id) {
    const m = await prisma.medicine.update({
      where: { id: data.id },
      data: {
        sku: data.sku,
        name: data.name,
        form: data.form,
        strength: data.strength,
        unitPriceCents: data.unitPriceCents,
        stockQty: data.stockQty,
        reorderLevel: data.reorderLevel,
        barcode: data.barcode,
      },
    });
    await logActivity({ actorId, action: "medicine.update", entityType: "Medicine", entityId: m.id });
    return m;
  }
  const m = await prisma.medicine.create({
    data: {
      sku: data.sku,
      name: data.name,
      form: data.form,
      strength: data.strength,
      unitPriceCents: data.unitPriceCents ?? 0,
      stockQty: data.stockQty ?? 0,
      reorderLevel: data.reorderLevel ?? 10,
      barcode: data.barcode ?? undefined,
    },
  });
  await logActivity({ actorId, action: "medicine.create", entityType: "Medicine", entityId: m.id });
  return m;
}

export async function adjustStock(medicineId: string, deltaQty: number, reason: string | undefined, actorId: string) {
  const mov = await prisma.$transaction(async (tx) => {
    const m = await tx.medicine.update({
      where: { id: medicineId },
      data: { stockQty: { increment: deltaQty } },
    });
    const movement = await tx.inventoryMovement.create({
      data: { medicineId, deltaQty, reason },
    });
    return { medicine: m, movement };
  });
  await logActivity({ actorId, action: "inventory.adjust", entityType: "Medicine", entityId: medicineId });
  return mov;
}

export async function recordSale(medicineId: string, quantity: number, actorId: string) {
  const med = await prisma.medicine.findUnique({ where: { id: medicineId } });
  if (!med) throw new Error("Medicine not found");
  if (med.stockQty < quantity) throw new Error("Insufficient stock");
  const totalCents = quantity * med.unitPriceCents;
  const sale = await prisma.$transaction(async (tx) => {
    await tx.medicine.update({
      where: { id: medicineId },
      data: { stockQty: { decrement: quantity } },
    });
    return tx.pharmacySale.create({
      data: { medicineId, quantity, totalCents },
    });
  });
  await logActivity({ actorId, action: "pharmacy.sale", entityType: "PharmacySale", entityId: sale.id });
  return sale;
}

export async function lowStockAlerts() {
  const meds = await prisma.medicine.findMany();
  return meds.filter((m) => m.stockQty <= m.reorderLevel);
}
