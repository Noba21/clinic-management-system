import { Router } from "express";
import { z } from "zod";
import { authMiddleware, type AuthedRequest } from "../middleware/auth.js";
import { requirePermission } from "../middleware/rbac.js";
import * as labService from "../services/lab.service.js";

export const labsRouter = Router();
labsRouter.use(authMiddleware);

labsRouter.get("/orders", requirePermission("labs.read"), async (req, res, next) => {
  try {
    const q = z
      .object({
        status: z.string().optional(),
        patientId: z.string().optional(),
        page: z.coerce.number().optional(),
        pageSize: z.coerce.number().optional(),
      })
      .parse(req.query);
    const out = await labService.listLabOrders({
      status: q.status,
      patientId: q.patientId,
      page: q.page ?? 1,
      pageSize: Math.min(q.pageSize ?? 20, 100),
    });
    res.json(out);
  } catch (e) {
    next(e);
  }
});

labsRouter.patch("/orders/:id/status", requirePermission("labs.write"), async (req: AuthedRequest, res, next) => {
  try {
    const body = z.object({ status: z.enum(["PENDING", "IN_PROGRESS", "COMPLETED", "CANCELLED"]) }).parse(req.body);
    const o = await labService.updateLabOrderStatus((req.params as { id: string }).id, body.status, req.user!.id);
    res.json(o);
  } catch (e) {
    next(e);
  }
});

labsRouter.post("/orders/:id/results", requirePermission("labs.write"), async (req: AuthedRequest, res, next) => {
  try {
    const body = z.object({ findings: z.string().min(1) }).parse(req.body);
    const out = await labService.addLabResult((req.params as { id: string }).id, body.findings, req.user!.id);
    res.status(201).json(out);
  } catch (e) {
    next(e);
  }
});
