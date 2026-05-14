import { Router } from "express";
import { z } from "zod";
import { authMiddleware, type AuthedRequest } from "../middleware/auth.js";
import { requirePermission } from "../middleware/rbac.js";
import * as patientService from "../services/patient.service.js";

export const patientsRouter = Router();
patientsRouter.use(authMiddleware);

patientsRouter.get("/", requirePermission("patients.read"), async (req, res, next) => {
  try {
    const q = z
      .object({ q: z.string().optional(), page: z.coerce.number().optional(), pageSize: z.coerce.number().optional() })
      .parse(req.query);
    const out = await patientService.listPatients({
      q: q.q,
      page: q.page ?? 1,
      pageSize: Math.min(q.pageSize ?? 20, 100),
    });
    res.json(out);
  } catch (e) {
    next(e);
  }
});

patientsRouter.get("/:id", requirePermission("patients.read"), async (req, res, next) => {
  try {
    const p = await patientService.getPatient((req.params as { id: string }).id);
    if (!p) return res.status(404).json({ error: "Not found" });
    res.json(p);
  } catch (e) {
    next(e);
  }
});

patientsRouter.post("/", requirePermission("patients.write"), async (req: AuthedRequest, res, next) => {
  try {
    const body = z
      .object({
        firstName: z.string(),
        lastName: z.string(),
        dateOfBirth: z.coerce.date(),
        gender: z.string().optional(),
        phone: z.string().optional(),
        email: z.string().email().optional(),
        address: z.string().optional(),
      })
      .parse(req.body);
    const p = await patientService.createPatient(body, req.user!.id);
    res.status(201).json(p);
  } catch (e) {
    next(e);
  }
});

patientsRouter.patch("/:id", requirePermission("patients.write"), async (req: AuthedRequest, res, next) => {
  try {
    const body = z
      .object({
        firstName: z.string().optional(),
        lastName: z.string().optional(),
        dateOfBirth: z.coerce.date().optional(),
        gender: z.string().nullable().optional(),
        phone: z.string().nullable().optional(),
        email: z.string().email().nullable().optional(),
        address: z.string().nullable().optional(),
      })
      .parse(req.body);
    const p = await patientService.updatePatient((req.params as { id: string }).id, body, req.user!.id);
    res.json(p);
  } catch (e) {
    next(e);
  }
});

patientsRouter.post("/:id/history", requirePermission("patients.write"), async (req: AuthedRequest, res, next) => {
  try {
    const body = z.object({ summary: z.string().min(1) }).parse(req.body);
    const row = await patientService.addHistory((req.params as { id: string }).id, body.summary, req.user!.id);
    res.status(201).json(row);
  } catch (e) {
    next(e);
  }
});

patientsRouter.post("/:id/allergies", requirePermission("patients.write"), async (req: AuthedRequest, res, next) => {
  try {
    const body = z
      .object({ substance: z.string(), reaction: z.string().optional(), severity: z.string().optional() })
      .parse(req.body);
    const row = await patientService.addAllergy((req.params as { id: string }).id, body, req.user!.id);
    res.status(201).json(row);
  } catch (e) {
    next(e);
  }
});

patientsRouter.post("/:id/vitals", requirePermission("patients.write", "vitals.write"), async (req: AuthedRequest, res, next) => {
  try {
    const body = z
      .object({
        type: z.string(),
        value: z.string(),
        unit: z.string().optional(),
        recordedBy: z.string().optional(),
      })
      .parse(req.body);
    const row = await patientService.addVital((req.params as { id: string }).id, body, req.user!.id);
    res.status(201).json(row);
  } catch (e) {
    next(e);
  }
});

patientsRouter.post("/:id/emergency-contacts", requirePermission("patients.write"), async (req: AuthedRequest, res, next) => {
  try {
    const body = z.object({ name: z.string(), relationship: z.string().optional(), phone: z.string() }).parse(req.body);
    const row = await patientService.addEmergencyContact((req.params as { id: string }).id, body, req.user!.id);
    res.status(201).json(row);
  } catch (e) {
    next(e);
  }
});

patientsRouter.post("/:id/documents", requirePermission("patients.write"), async (req: AuthedRequest, res, next) => {
  try {
    const body = z
      .object({ title: z.string(), storageKey: z.string(), mimeType: z.string().optional(), sizeBytes: z.number().optional() })
      .parse(req.body);
    const row = await patientService.registerDocument((req.params as { id: string }).id, body, req.user!.id);
    res.status(201).json(row);
  } catch (e) {
    next(e);
  }
});
