import { Router } from "express";
import { z } from "zod";
import { authMiddleware, type AuthedRequest } from "../middleware/auth.js";
import { requirePermission } from "../middleware/rbac.js";
import * as messagingService from "../services/messaging.service.js";

export const messagesRouter = Router();
messagesRouter.use(authMiddleware);

messagesRouter.get("/threads", requirePermission("messages.read"), async (req: AuthedRequest, res, next) => {
  try {
    const patientId = z.object({ patientId: z.string() }).parse(req.query).patientId;
    const portalOnly =
      req.user!.permissions.includes("portal.self") && !req.user!.permissions.includes("patients.read");
    if (portalOnly && patientId !== req.user!.patientId) {
      return res.status(403).json({ error: "Forbidden" });
    }
    const rows = await messagingService.listThreadsForPatient(patientId);
    res.json(rows);
  } catch (e) {
    next(e);
  }
});

messagesRouter.post("/threads", requirePermission("messages.write"), async (req: AuthedRequest, res, next) => {
  try {
    const body = z.object({ patientId: z.string(), subject: z.string().optional() }).parse(req.body);
    const portalOnly =
      req.user!.permissions.includes("portal.self") && !req.user!.permissions.includes("patients.read");
    if (portalOnly && body.patientId !== req.user!.patientId) {
      return res.status(403).json({ error: "Forbidden" });
    }
    const t = await messagingService.ensureThread(body.patientId, body.subject);
    res.status(201).json(t);
  } catch (e) {
    next(e);
  }
});

messagesRouter.post("/threads/:threadId/messages", requirePermission("messages.write"), async (req: AuthedRequest, res, next) => {
  try {
    const body = z.object({ body: z.string().min(1), patientId: z.string() }).parse(req.body);
    const portalOnly =
      req.user!.permissions.includes("portal.self") && !req.user!.permissions.includes("patients.read");
    if (portalOnly && body.patientId !== req.user!.patientId) {
      return res.status(403).json({ error: "Forbidden" });
    }
    const msg = await messagingService.postMessage(
      (req.params as { threadId: string }).threadId,
      req.user!.id,
      body.patientId,
      body.body
    );
    res.status(201).json(msg);
  } catch (e) {
    next(e);
  }
});

messagesRouter.get("/notifications", async (req: AuthedRequest, res, next) => {
  try {
    const unread = z.object({ unread: z.coerce.boolean().optional() }).parse(req.query).unread;
    const rows = await messagingService.listNotifications(req.user!.id, unread);
    res.json(rows);
  } catch (e) {
    next(e);
  }
});

messagesRouter.post("/notifications/:id/read", async (req: AuthedRequest, res, next) => {
  try {
    await messagingService.markNotificationRead((req.params as { id: string }).id, req.user!.id);
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});
