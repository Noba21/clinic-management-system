import { Router } from "express";
import { z } from "zod";
import { authMiddleware, type AuthedRequest } from "../middleware/auth.js";
import { requirePermission } from "../middleware/rbac.js";
import { prisma } from "../lib/prisma.js";
import * as patientService from "../services/patient.service.js";
import * as apptService from "../services/appointment.service.js";
import * as billingService from "../services/billing.service.js";
import * as consultationService from "../services/consultation.service.js";

export const portalRouter = Router();
portalRouter.use(authMiddleware);
portalRouter.use(requirePermission("portal.self"));

portalRouter.get("/me", async (req: AuthedRequest, res, next) => {
  try {
    if (!req.user?.patientId) return res.status(400).json({ error: "No linked patient" });
    const p = await patientService.getPatient(req.user.patientId);
    res.json(p);
  } catch (e) {
    next(e);
  }
});

portalRouter.get("/appointments", async (req: AuthedRequest, res, next) => {
  try {
    if (!req.user?.patientId) return res.status(400).json({ error: "No linked patient" });
    const q = z.object({ page: z.coerce.number().optional(), pageSize: z.coerce.number().optional() }).parse(req.query);
    const out = await apptService.listAppointments({
      patientId: req.user.patientId,
      page: q.page ?? 1,
      pageSize: Math.min(q.pageSize ?? 20, 50),
    });
    res.json(out);
  } catch (e) {
    next(e);
  }
});

portalRouter.post("/appointments", async (req: AuthedRequest, res, next) => {
  try {
    if (!req.user?.patientId) return res.status(400).json({ error: "No linked patient" });
    const body = z
      .object({
        doctorId: z.string().optional().nullable(),
        startAt: z.coerce.date(),
        endAt: z.coerce.date(),
        reason: z.string().optional(),
      })
      .parse(req.body);
    const appt = await apptService.createAppointment(
      { patientId: req.user.patientId, ...body },
      req.user.id
    );
    res.status(201).json(appt);
  } catch (e) {
    next(e);
  }
});

portalRouter.get("/labs", async (req: AuthedRequest, res, next) => {
  try {
    if (!req.user?.patientId) return res.status(400).json({ error: "No linked patient" });
    const q = z.object({ page: z.coerce.number().optional(), pageSize: z.coerce.number().optional() }).parse(req.query);
    const skip = ((q.page ?? 1) - 1) * Math.min(q.pageSize ?? 20, 50);
    const take = Math.min(q.pageSize ?? 20, 50);
    const [items, total] = await Promise.all([
      prisma.labOrder.findMany({
        where: { patientId: req.user.patientId },
        include: { results: true },
        orderBy: { createdAt: "desc" },
        skip,
        take,
      }),
      prisma.labOrder.count({ where: { patientId: req.user.patientId } }),
    ]);
    res.json({ items, total, page: q.page ?? 1, pageSize: take });
  } catch (e) {
    next(e);
  }
});

portalRouter.get("/prescriptions", async (req: AuthedRequest, res, next) => {
  try {
    if (!req.user?.patientId) return res.status(400).json({ error: "No linked patient" });
    const rows = await prisma.prescription.findMany({
      where: { patientId: req.user.patientId },
      orderBy: { prescribedAt: "desc" },
      take: 50,
    });
    res.json(rows);
  } catch (e) {
    next(e);
  }
});

portalRouter.get("/invoices", async (req: AuthedRequest, res, next) => {
  try {
    if (!req.user?.patientId) return res.status(400).json({ error: "No linked patient" });
    const q = z.object({ page: z.coerce.number().optional(), pageSize: z.coerce.number().optional() }).parse(req.query);
    const out = await billingService.listInvoices({
      patientId: req.user.patientId,
      page: q.page ?? 1,
      pageSize: Math.min(q.pageSize ?? 20, 50),
    });
    res.json(out);
  } catch (e) {
    next(e);
  }
});

portalRouter.get("/consultations/:id", async (req: AuthedRequest, res, next) => {
  try {
    if (!req.user?.patientId) return res.status(400).json({ error: "No linked patient" });
    const c = await consultationService.getConsultation((req.params as { id: string }).id);
    if (!c || c.patientId !== req.user.patientId) return res.status(404).json({ error: "Not found" });
    res.json(c);
  } catch (e) {
    next(e);
  }
});
