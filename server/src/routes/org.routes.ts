import { Router } from "express";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { authMiddleware, type AuthedRequest } from "../middleware/auth.js";
import { requirePermission } from "../middleware/rbac.js";
import { prisma } from "../lib/prisma.js";
import { logActivity } from "../utils/activity.js";

export const orgRouter = Router();
orgRouter.use(authMiddleware);

orgRouter.get("/", requirePermission("org.settings", "users.manage"), async (_req, res, next) => {
  try {
    const org = await prisma.organization.findFirst();
    res.json(org);
  } catch (e) {
    next(e);
  }
});

orgRouter.patch("/:id", requirePermission("org.settings"), async (req: AuthedRequest, res, next) => {
  try {
    const body = z
      .object({
        name: z.string().optional(),
        timezone: z.string().optional(),
        brandingJson: z.record(z.unknown()).optional().nullable(),
      })
      .parse(req.body);
    const org = await prisma.organization.update({
      where: { id: (req.params as { id: string }).id },
      data: {
        name: body.name,
        timezone: body.timezone,
        brandingJson:
          body.brandingJson === null
            ? Prisma.JsonNull
            : body.brandingJson === undefined
              ? undefined
              : (body.brandingJson as Prisma.InputJsonValue),
      },
    });
    await logActivity({ actorId: req.user!.id, action: "org.update", entityId: org.id });
    res.json(org);
  } catch (e) {
    next(e);
  }
});
