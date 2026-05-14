import { Router } from "express";
import { z } from "zod";
import { authMiddleware, type AuthedRequest } from "../middleware/auth.js";
import { requirePermission } from "../middleware/rbac.js";
import * as consultationService from "../services/consultation.service.js";

export const consultationsRouter = Router();
consultationsRouter.use(authMiddleware);

consultationsRouter.get("/:id", requirePermission("consultations.read"), async (req, res, next) => {
  try {
    const c = await consultationService.getConsultation((req.params as { id: string }).id);
    if (!c) return res.status(404).json({ error: "Not found" });
    res.json(c);
  } catch (e) {
    next(e);
  }
});

consultationsRouter.post("/", requirePermission("consultations.write"), async (req: AuthedRequest, res, next) => {
  try {
    const body = z
      .object({
        patientId: z.string(),
        doctorId: z.string(),
        appointmentId: z.string().optional().nullable(),
      })
      .parse(req.body);
    const c = await consultationService.createConsultation(body, req.user!.id);
    res.status(201).json(c);
  } catch (e) {
    next(e);
  }
});

consultationsRouter.patch("/:id/draft", requirePermission("consultations.write"), async (req: AuthedRequest, res, next) => {
  try {
    const body = z
      .object({
        subjective: z.string().nullable().optional(),
        objective: z.string().nullable().optional(),
        assessment: z.string().nullable().optional(),
        plan: z.string().nullable().optional(),
        draftJson: z.record(z.unknown()).optional().nullable(),
      })
      .parse(req.body);
    const c = await consultationService.saveConsultationDraft((req.params as { id: string }).id, body, req.user!.id);
    res.json(c);
  } catch (e) {
    next(e);
  }
});

consultationsRouter.post("/:id/finalize", requirePermission("consultations.write"), async (req: AuthedRequest, res, next) => {
  try {
    const c = await consultationService.finalizeConsultation((req.params as { id: string }).id, req.user!.id);
    res.json(c);
  } catch (e) {
    next(e);
  }
});

consultationsRouter.post("/:id/diagnoses", requirePermission("consultations.write"), async (req: AuthedRequest, res, next) => {
  try {
    const body = z.object({ icdCode: z.string(), description: z.string() }).parse(req.body);
    const c = await consultationService.getConsultation((req.params as { id: string }).id);
    if (!c) return res.status(404).json({ error: "Not found" });
    const d = await consultationService.addDiagnosis((req.params as { id: string }).id, c.patientId, body, req.user!.id);
    res.status(201).json(d);
  } catch (e) {
    next(e);
  }
});

consultationsRouter.post("/:id/lab-orders", requirePermission("consultations.write"), async (req: AuthedRequest, res, next) => {
  try {
    const body = z
      .object({ testCode: z.string(), testName: z.string(), instructions: z.string().optional() })
      .parse(req.body);
    const c = await consultationService.getConsultation((req.params as { id: string }).id);
    if (!c) return res.status(404).json({ error: "Not found" });
    const o = await consultationService.createLabOrder(
      { patientId: c.patientId, consultationId: c.id, ...body },
      req.user!.id
    );
    res.status(201).json(o);
  } catch (e) {
    next(e);
  }
});

consultationsRouter.post("/:id/prescriptions", requirePermission("consultations.write", "prescriptions.write"), async (req: AuthedRequest, res, next) => {
  try {
    const body = z
      .object({
        medicineName: z.string(),
        dosage: z.string(),
        frequency: z.string(),
        duration: z.string().optional().nullable(),
        notes: z.string().optional().nullable(),
      })
      .parse(req.body);
    const c = await consultationService.getConsultation((req.params as { id: string }).id);
    if (!c) return res.status(404).json({ error: "Not found" });
    const p = await consultationService.addPrescription(
      { patientId: c.patientId, consultationId: c.id, ...body },
      req.user!.id
    );
    res.status(201).json(p);
  } catch (e) {
    next(e);
  }
});

consultationsRouter.post("/:id/attachments", requirePermission("consultations.write"), async (req: AuthedRequest, res, next) => {
  try {
    const body = z.object({ title: z.string(), storageKey: z.string(), mimeType: z.string().optional() }).parse(req.body);
    const a = await consultationService.addConsultationAttachment((req.params as { id: string }).id, body, req.user!.id);
    res.status(201).json(a);
  } catch (e) {
    next(e);
  }
});
