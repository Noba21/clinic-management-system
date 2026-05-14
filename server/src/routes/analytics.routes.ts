import { Router } from "express";
import { authMiddleware } from "../middleware/auth.js";
import { requirePermission } from "../middleware/rbac.js";
import * as analyticsService from "../services/analytics.service.js";

export const analyticsRouter = Router();
analyticsRouter.use(authMiddleware);

analyticsRouter.get("/admin", requirePermission("reports.read", "users.manage"), async (_req, res, next) => {
  try {
    const stats = await analyticsService.adminStats();
    res.json(stats);
  } catch (e) {
    next(e);
  }
});
