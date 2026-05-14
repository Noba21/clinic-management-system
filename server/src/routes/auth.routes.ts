import { Router } from "express";
import { z } from "zod";
import {
  registerFirstAdmin,
  login,
  refreshSession,
  logout,
  requestPasswordReset,
  resetPassword,
  requestEmailVerification,
  verifyEmailToken,
  generateTwoFactorSecret,
  enableTwoFactor,
  disableTwoFactor,
} from "../services/auth.service.js";
import { authMiddleware, type AuthedRequest } from "../middleware/auth.js";
import { isProd, env } from "../config/env.js";

const REFRESH_COOKIE = "cms_refresh";
const REFRESH_JWT_COOKIE = "cms_refresh_jwt";

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  twoFactorCode: z.string().optional(),
});

export const authRouter = Router();

authRouter.post("/register", async (req, res, next) => {
  try {
    const body = registerSchema.parse(req.body);
    const user = await registerFirstAdmin(body);
    res.status(201).json({ id: user.id, email: user.email });
  } catch (e) {
    next(e);
  }
});

authRouter.post("/login", async (req, res, next) => {
  try {
    const body = loginSchema.parse(req.body);
    const result = await login({
      ...body,
      userAgent: req.headers["user-agent"],
      ip: req.ip,
    });
    if ("requiresTwoFactor" in result && result.requiresTwoFactor) {
      return res.status(200).json({ requiresTwoFactor: true });
    }
    const r = result as Exclude<typeof result, { requiresTwoFactor: true }>;
    res.cookie(REFRESH_COOKIE, r.refreshToken, {
      httpOnly: true,
      secure: isProd(),
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.cookie(REFRESH_JWT_COOKIE, r.jwtRefresh, {
      httpOnly: true,
      secure: isProd(),
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.json({
      accessToken: r.accessToken,
      user: r.user,
    });
  } catch (e) {
    next(e);
  }
});

authRouter.post("/refresh", async (req, res, next) => {
  try {
    const rawRefresh = (req.cookies?.[REFRESH_COOKIE] as string | undefined) ?? req.body?.refreshToken;
    const jwtRefresh = (req.cookies?.[REFRESH_JWT_COOKIE] as string | undefined) ?? req.body?.refreshJwt;
    if (!rawRefresh || !jwtRefresh) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    const out = await refreshSession({
      rawRefresh,
      jwtRefresh,
      userAgent: req.headers["user-agent"],
      ip: req.ip,
    });
    res.json(out);
  } catch (e) {
    next(e);
  }
});

authRouter.post("/logout", authMiddleware, async (req: AuthedRequest, res, next) => {
  try {
    const rawRefresh = req.cookies?.[REFRESH_COOKIE] as string | undefined;
    const jwtRefresh = req.cookies?.[REFRESH_JWT_COOKIE] as string | undefined;
    await logout(req.user!.id, rawRefresh, jwtRefresh);
    res.clearCookie(REFRESH_COOKIE);
    res.clearCookie(REFRESH_JWT_COOKIE);
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

authRouter.post("/forgot-password", async (req, res, next) => {
  try {
    const body = z.object({ email: z.string().email() }).parse(req.body);
    await requestPasswordReset(body.email);
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

authRouter.post("/reset-password", async (req, res, next) => {
  try {
    const body = z.object({ token: z.string().min(10), password: z.string().min(8) }).parse(req.body);
    await resetPassword(body.token, body.password);
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

authRouter.post("/verify-email", async (req, res, next) => {
  try {
    const body = z.object({ token: z.string().min(10) }).parse(req.body);
    await verifyEmailToken(body.token);
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

authRouter.post("/request-verification", authMiddleware, async (req: AuthedRequest, res, next) => {
  try {
    await requestEmailVerification(req.user!.id);
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

authRouter.get("/2fa/setup", authMiddleware, async (req: AuthedRequest, res, next) => {
  try {
    const user = req.user!;
    const { secret, otpauth } = generateTwoFactorSecret(user.email);
    res.json({ secret, otpauth });
  } catch (e) {
    next(e);
  }
});

authRouter.post("/2fa/enable", authMiddleware, async (req: AuthedRequest, res, next) => {
  try {
    const body = z.object({ secret: z.string().min(1), code: z.string().min(6) }).parse(req.body);
    await enableTwoFactor(req.user!.id, body.secret, body.code);
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

authRouter.post("/2fa/disable", authMiddleware, async (req: AuthedRequest, res, next) => {
  try {
    await disableTwoFactor(req.user!.id);
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

authRouter.get("/me", authMiddleware, async (req: AuthedRequest, res) => {
  res.json({ user: req.user });
});

authRouter.get("/health/feature-flags", (_req, res) => {
  res.json({
    aiSoap: env.FEATURE_AI_SOAP,
    telehealth: env.FEATURE_TELEHEALTH,
  });
});
