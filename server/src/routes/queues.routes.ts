import { Router } from "express";
import { z } from "zod";
import { authMiddleware, type AuthedRequest } from "../middleware/auth.js";
import { requirePermission } from "../middleware/rbac.js";
import * as queueService from "../services/queue.service.js";

export const queuesRouter = Router();
queuesRouter.use(authMiddleware);

queuesRouter.get("/", requirePermission("queue.manage", "consultations.read"), async (req, res, next) => {
  try {
    const status = z
      .object({ status: z.enum(["WAITING", "CALLED", "IN_SERVICE", "DONE", "SKIPPED"]).optional() })
      .parse(req.query).status;
    const rows = await queueService.listQueue(status);
    res.json(rows);
  } catch (e) {
    next(e);
  }
});

queuesRouter.post("/walk-in", requirePermission("queue.manage"), async (req: AuthedRequest, res, next) => {
  try {
    const body = z.object({ patientId: z.string() }).parse(req.body);
    const row = await queueService.enqueueWalkIn(body.patientId, req.user!.id);
    res.status(201).json(row);
  } catch (e) {
    next(e);
  }
});

queuesRouter.post("/from-appointment", requirePermission("queue.manage"), async (req: AuthedRequest, res, next) => {
  try {
    const body = z.object({ appointmentId: z.string() }).parse(req.body);
    const row = await queueService.enqueueFromAppointment(body.appointmentId, req.user!.id);
    res.status(201).json(row);
  } catch (e) {
    next(e);
  }
});

queuesRouter.patch("/:id", requirePermission("queue.manage"), async (req: AuthedRequest, res, next) => {
  try {
    const body = z
      .object({
        status: z.enum(["WAITING", "CALLED", "IN_SERVICE", "DONE", "SKIPPED"]).optional(),
        station: z.string().nullable().optional(),
        position: z.number().optional(),
      })
      .parse(req.body);
    const row = await queueService.updateQueueEntry((req.params as { id: string }).id, body, req.user!.id);
    res.json(row);
  } catch (e) {
    next(e);
  }
});
