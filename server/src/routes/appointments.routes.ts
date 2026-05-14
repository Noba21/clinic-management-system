import { Router } from "express";
import { z } from "zod";
import { authMiddleware, type AuthedRequest } from "../middleware/auth.js";
import { requirePermission } from "../middleware/rbac.js";
import * as apptService from "../services/appointment.service.js";

export const appointmentsRouter = Router();
appointmentsRouter.use(authMiddleware);

appointmentsRouter.get("/", requirePermission("appointments.read"), async (req, res, next) => {
  try {
    const q = z
      .object({
        from: z.coerce.date().optional(),
        to: z.coerce.date().optional(),
        doctorId: z.string().optional(),
        patientId: z.string().optional(),
        page: z.coerce.number().optional(),
        pageSize: z.coerce.number().optional(),
      })
      .parse(req.query);
    const out = await apptService.listAppointments({
      from: q.from,
      to: q.to,
      doctorId: q.doctorId,
      patientId: q.patientId,
      page: q.page ?? 1,
      pageSize: Math.min(q.pageSize ?? 50, 200),
    });
    res.json(out);
  } catch (e) {
    next(e);
  }
});

appointmentsRouter.post("/", requirePermission("appointments.write"), async (req: AuthedRequest, res, next) => {
  try {
    const body = z
      .object({
        patientId: z.string(),
        doctorId: z.string().optional().nullable(),
        startAt: z.coerce.date(),
        endAt: z.coerce.date(),
        reason: z.string().optional(),
        mode: z.enum(["IN_PERSON", "TELEHEALTH"]).optional(),
        telehealthUrl: z.string().optional().nullable(),
      })
      .parse(req.body);
    const appt = await apptService.createAppointment(body, req.user!.id);
    res.status(201).json(appt);
  } catch (e) {
    next(e);
  }
});

appointmentsRouter.patch("/:id", requirePermission("appointments.write"), async (req: AuthedRequest, res, next) => {
  try {
    const body = z
      .object({
        doctorId: z.string().nullable().optional(),
        startAt: z.coerce.date().optional(),
        endAt: z.coerce.date().optional(),
        status: z
          .enum(["SCHEDULED", "CONFIRMED", "CHECKED_IN", "IN_PROGRESS", "COMPLETED", "CANCELLED", "NO_SHOW"])
          .optional(),
        reason: z.string().nullable().optional(),
        notes: z.string().nullable().optional(),
        mode: z.enum(["IN_PERSON", "TELEHEALTH"]).optional(),
        telehealthUrl: z.string().nullable().optional(),
      })
      .parse(req.body);
    const appt = await apptService.updateAppointment((req.params as { id: string }).id, body, req.user!.id);
    res.json(appt);
  } catch (e) {
    next(e);
  }
});

appointmentsRouter.get("/schedules/:doctorId", requirePermission("appointments.read"), async (req, res, next) => {
  try {
    const rows = await apptService.listSchedules((req.params as { doctorId: string }).doctorId);
    res.json(rows);
  } catch (e) {
    next(e);
  }
});

appointmentsRouter.post("/schedules/:doctorId", requirePermission("appointments.write"), async (req: AuthedRequest, res, next) => {
  try {
    const body = z
      .object({
        id: z.string().optional(),
        startAt: z.coerce.date(),
        endAt: z.coerce.date(),
        recurrenceJson: z.record(z.unknown()).optional().nullable(),
      })
      .parse(req.body);
    const s = await apptService.upsertScheduleBlock((req.params as { doctorId: string }).doctorId, body, req.user!.id);
    res.status(201).json(s);
  } catch (e) {
    next(e);
  }
});
