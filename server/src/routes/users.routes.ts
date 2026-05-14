import { Router } from "express";
import { z } from "zod";
import { authMiddleware, type AuthedRequest } from "../middleware/auth.js";
import { requirePermission } from "../middleware/rbac.js";
import * as userService from "../services/user.service.js";

export const usersRouter = Router();
usersRouter.use(authMiddleware);

const createUserSchema = z
  .object({
    email: z.string().email(),
    password: z.string().min(8).optional(),
    sendLoginEmail: z.boolean().optional(),
    firstName: z.string().min(1),
    lastName: z.string().min(1),
    phone: z.string().optional(),
    roleNames: z.array(z.string()).min(1),
    patientId: z.string().optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (!data.sendLoginEmail && (!data.password || data.password.length < 8)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Enter a password (min 8 characters) or enable “Email login instructions to this address”.",
        path: ["password"],
      });
    }
  });

const resetPasswordSchema = z
  .object({
    password: z.string().min(8).optional(),
    sendLoginEmail: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.sendLoginEmail && (!data.password || data.password.length < 8)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Enter a password (min 8 characters) or enable email with the new password.",
        path: ["password"],
      });
    }
  });

usersRouter.get("/", requirePermission("users.manage"), async (_req, res, next) => {
  try {
    const rows = await userService.listUsers();
    res.json(rows);
  } catch (e) {
    next(e);
  }
});

usersRouter.get("/roles", requirePermission("users.manage"), async (_req, res, next) => {
  try {
    const rows = await userService.listRoles();
    res.json(rows);
  } catch (e) {
    next(e);
  }
});

usersRouter.post("/", requirePermission("users.manage"), async (req: AuthedRequest, res, next) => {
  try {
    const body = createUserSchema.parse(req.body);
    const { user, loginEmailSent } = await userService.createStaffUser(
      {
        email: body.email,
        password: body.password,
        sendLoginEmail: body.sendLoginEmail === true,
        firstName: body.firstName,
        lastName: body.lastName,
        phone: body.phone,
        roleNames: body.roleNames,
        patientId: body.patientId,
      },
      req.user!.id
    );
    res.status(201).json({ id: user.id, email: user.email, loginEmailSent });
  } catch (e) {
    next(e);
  }
});

usersRouter.patch("/:id/roles", requirePermission("users.manage"), async (req: AuthedRequest, res, next) => {
  try {
    const body = z.object({ roleNames: z.array(z.string()).min(1) }).parse(req.body);
    await userService.updateUserRoles((req.params as { id: string }).id, body.roleNames, req.user!.id);
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

usersRouter.patch("/:id/status", requirePermission("users.manage"), async (req: AuthedRequest, res, next) => {
  try {
    const id = z.string().min(1).parse((req.params as { id: string }).id);
    const body = z.object({ status: z.enum(["ACTIVE", "INACTIVE", "SUSPENDED"]) }).parse(req.body);
    await userService.setUserStatus(id, body.status, req.user!.id);
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

usersRouter.post("/:id/reset-password", requirePermission("users.manage"), async (req: AuthedRequest, res, next) => {
  try {
    const id = z.string().min(1).parse((req.params as { id: string }).id);
    const body = resetPasswordSchema.parse(req.body);
    const { loginEmailSent } = await userService.adminResetPassword(
      id,
      {
        password: body.password,
        sendLoginEmail: body.sendLoginEmail === true,
      },
      req.user!.id
    );
    res.json({ ok: true, loginEmailSent });
  } catch (e) {
    next(e);
  }
});

usersRouter.delete("/:id", requirePermission("users.manage"), async (req: AuthedRequest, res, next) => {
  try {
    const id = z.string().min(1).parse((req.params as { id: string }).id);
    await userService.deleteUser(id, req.user!.id);
    res.status(204).send();
  } catch (e) {
    next(e);
  }
});
