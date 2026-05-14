import { Router } from "express";
import { authMiddleware, type AuthedRequest } from "../middleware/auth.js";
import { requirePermission } from "../middleware/rbac.js";
import { sendUpcomingAppointmentReminders } from "../services/reminder.service.js";

export const remindersRouter = Router();
remindersRouter.use(authMiddleware);

remindersRouter.post("/run", requirePermission("users.manage"), async (req: AuthedRequest, res, next) => {
  try {
    const out = await sendUpcomingAppointmentReminders(req.user!.id);
    res.json(out);
  } catch (e) {
    next(e);
  }
});
