import { Router } from "express";
import { z } from "zod";
import { authMiddleware, type AuthedRequest } from "../middleware/auth.js";
import { requirePermission } from "../middleware/rbac.js";
import { env } from "../config/env.js";
import { draftSoapFromNotes } from "../services/ai.service.js";
import { prisma } from "../lib/prisma.js";
import { logActivity } from "../utils/activity.js";

export const aiRouter = Router();
aiRouter.use(authMiddleware);

aiRouter.post("/soap-draft", requirePermission("consultations.write"), async (req: AuthedRequest, res, next) => {
  try {
    if (!env.FEATURE_AI_SOAP && !env.OPENAI_API_KEY) {
      /* allow stub path */
    }
    const body = z.object({ consultationId: z.string(), notes: z.string().min(1) }).parse(req.body);
    const raw = await draftSoapFromNotes(body.notes);
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      parsed = { raw };
    }
    await prisma.consultation.update({
      where: { id: body.consultationId },
      data: {
        draftJson: parsed as object,
        autosavedAt: new Date(),
      },
    });
    await logActivity({
      actorId: req.user!.id,
      action: "ai.soap_draft",
      entityType: "Consultation",
      entityId: body.consultationId,
      metadata: { feature: env.FEATURE_AI_SOAP },
    });
    res.json({ draft: parsed });
  } catch (e) {
    next(e);
  }
});
