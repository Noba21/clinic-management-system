import { Router } from "express";
import { z } from "zod";
import { authMiddleware, type AuthedRequest } from "../middleware/auth.js";
import { requirePermission } from "../middleware/rbac.js";
import * as pharmacyService from "../services/pharmacy.service.js";

export const pharmacyRouter = Router();
pharmacyRouter.use(authMiddleware);

pharmacyRouter.get("/medicines", requirePermission("pharmacy.read"), async (req, res, next) => {
  try {
    const q = z
      .object({ q: z.string().optional(), page: z.coerce.number().optional(), pageSize: z.coerce.number().optional() })
      .parse(req.query);
    const out = await pharmacyService.listMedicines({
      q: q.q,
      page: q.page ?? 1,
      pageSize: Math.min(q.pageSize ?? 50, 200),
    });
    res.json(out);
  } catch (e) {
    next(e);
  }
});

pharmacyRouter.post("/medicines", requirePermission("pharmacy.write"), async (req: AuthedRequest, res, next) => {
  try {
    const body = z
      .object({
        id: z.string().optional(),
        sku: z.string(),
        name: z.string(),
        form: z.string().optional(),
        strength: z.string().optional(),
        unitPriceCents: z.number().optional(),
        stockQty: z.number().optional(),
        reorderLevel: z.number().optional(),
        barcode: z.string().nullable().optional(),
      })
      .parse(req.body);
    const m = await pharmacyService.upsertMedicine(body, req.user!.id);
    res.status(201).json(m);
  } catch (e) {
    next(e);
  }
});

pharmacyRouter.post("/medicines/:id/stock", requirePermission("pharmacy.write"), async (req: AuthedRequest, res, next) => {
  try {
    const body = z.object({ deltaQty: z.number().int(), reason: z.string().optional() }).parse(req.body);
    const out = await pharmacyService.adjustStock((req.params as { id: string }).id, body.deltaQty, body.reason, req.user!.id);
    res.json(out);
  } catch (e) {
    next(e);
  }
});

pharmacyRouter.post("/sales", requirePermission("pharmacy.write"), async (req: AuthedRequest, res, next) => {
  try {
    const body = z.object({ medicineId: z.string(), quantity: z.number().int().positive() }).parse(req.body);
    const sale = await pharmacyService.recordSale(body.medicineId, body.quantity, req.user!.id);
    res.status(201).json(sale);
  } catch (e) {
    next(e);
  }
});

pharmacyRouter.get("/alerts/low-stock", requirePermission("pharmacy.read"), async (_req, res, next) => {
  try {
    const rows = await pharmacyService.lowStockAlerts();
    res.json(rows);
  } catch (e) {
    next(e);
  }
});
