import { randomBytes, createHash } from "crypto";
import { authenticator } from "otplib";
import { prisma } from "../lib/prisma.js";
import { hashPassword, verifyPassword } from "../lib/password.js";
import { signAccessToken, signRefreshToken, verifyRefreshToken } from "../lib/jwt.js";
import { env } from "../config/env.js";
import { sendMail } from "../lib/mailer.js";
import { logActivity } from "../utils/activity.js";
import { parseDurationToMs } from "./tokenTtl.js";

function hashToken(raw: string) {
  return createHash("sha256").update(raw).digest("hex");
}

async function collectPermissions(userId: string): Promise<{ roles: string[]; permissions: string[] }> {
  const userRoles = await prisma.userRole.findMany({
    where: { userId },
    include: { role: { include: { permissions: { include: { permission: true } } } } },
  });
  const roles = userRoles.map((ur) => ur.role.name);
  const set = new Set<string>();
  for (const ur of userRoles) {
    for (const rp of ur.role.permissions) {
      set.add(rp.permission.key);
    }
  }
  return { roles, permissions: [...set] };
}

export async function registerFirstAdmin(input: {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}) {
  const count = await prisma.user.count();
  if (count > 0) {
    throw new Error("Registration closed");
  }
  const role = await prisma.role.findUnique({ where: { name: "SUPER_ADMIN" } });
  if (!role) throw new Error("Roles not seeded");
  const passwordHash = await hashPassword(input.password);
  const user = await prisma.user.create({
    data: {
      email: input.email.toLowerCase(),
      passwordHash,
      firstName: input.firstName,
      lastName: input.lastName,
      emailVerified: true,
      roles: { create: { roleId: role.id } },
    },
  });
  await prisma.organization.upsert({
    where: { id: "default-org" },
    create: { id: "default-org", name: "Main Clinic" },
    update: {},
  });
  await logActivity({ actorId: user.id, action: "auth.register_admin", entityType: "User", entityId: user.id });
  return user;
}

export async function login(input: {
  email: string;
  password: string;
  twoFactorCode?: string;
  userAgent?: string;
  ip?: string;
}) {
  const user = await prisma.user.findUnique({ where: { email: input.email.toLowerCase() } });
  if (!user) throw new Error("Invalid credentials");
  const ok = await verifyPassword(input.password, user.passwordHash);
  if (!ok) throw new Error("Invalid credentials");
  if (user.status !== "ACTIVE") throw new Error("Account inactive");

  if (user.twoFactorEnabled && user.twoFactorSecret) {
    const code = input.twoFactorCode;
    if (!code) {
      return { requiresTwoFactor: true as const };
    }
    const valid = authenticator.verify({ token: code, secret: user.twoFactorSecret });
    if (!valid) throw new Error("Invalid 2FA code");
  }

  const { roles, permissions } = await collectPermissions(user.id);
  const refreshTtlMs = parseDurationToMs(env.REFRESH_TOKEN_TTL);
  const rawRefresh = randomBytes(48).toString("hex");
  const session = await prisma.session.create({
    data: {
      userId: user.id,
      refreshToken: hashToken(rawRefresh),
      userAgent: input.userAgent,
      ip: input.ip,
      expiresAt: new Date(Date.now() + refreshTtlMs),
    },
  });
  const accessToken = signAccessToken({
    sub: user.id,
    email: user.email,
    permissions,
    roles,
  });
  const refreshToken = signRefreshToken(user.id, session.id);
  await logActivity({ actorId: user.id, action: "auth.login", ip: input.ip });
  return {
    accessToken,
    refreshToken: rawRefresh,
    jwtRefresh: refreshToken,
    user: {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      roles,
      permissions,
      emailVerified: user.emailVerified,
      twoFactorEnabled: user.twoFactorEnabled,
    },
  };
}

export async function refreshSession(input: { rawRefresh: string; jwtRefresh: string; userAgent?: string; ip?: string }) {
  let userId: string;
  let sessionId: string;
  try {
    const decoded = verifyRefreshToken(input.jwtRefresh);
    userId = decoded.sub;
    sessionId = decoded.sid;
  } catch {
    throw new Error("Invalid refresh");
  }
  const session = await prisma.session.findFirst({
    where: { id: sessionId, userId, refreshToken: hashToken(input.rawRefresh), expiresAt: { gt: new Date() } },
  });
  if (!session) throw new Error("Invalid refresh");

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || user.status !== "ACTIVE") throw new Error("Invalid refresh");

  const { roles, permissions } = await collectPermissions(user.id);
  const accessToken = signAccessToken({
    sub: user.id,
    email: user.email,
    permissions,
    roles,
  });
  return {
    accessToken,
    user: {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      roles,
      permissions,
      emailVerified: user.emailVerified,
      twoFactorEnabled: user.twoFactorEnabled,
    },
  };
}

export async function logout(userId: string, rawRefresh?: string, jwtRefresh?: string) {
  if (rawRefresh && jwtRefresh) {
    try {
      const decoded = verifyRefreshToken(jwtRefresh);
      if (decoded.sub === userId) {
        await prisma.session.deleteMany({
          where: { id: decoded.sid, userId, refreshToken: hashToken(rawRefresh) },
        });
      }
    } catch {
      /* noop */
    }
  }
  await logActivity({ actorId: userId, action: "auth.logout" });
}

export async function requestPasswordReset(email: string) {
  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  if (!user) return { ok: true };
  const raw = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
  await prisma.passwordResetToken.create({
    data: { userId: user.id, tokenHash: hashToken(raw), expiresAt },
  });
  const link = `${env.CLIENT_ORIGIN}/reset-password?token=${raw}`;
  await sendMail({
    to: user.email,
    subject: "Password reset",
    text: `Reset your password: ${link}`,
    html: `<p>Reset your password:</p><p><a href="${link}">${link}</a></p>`,
  });
  await logActivity({ actorId: user.id, action: "auth.password_reset_request" });
  return { ok: true };
}

export async function resetPassword(token: string, newPassword: string) {
  const tokenHash = hashToken(token);
  const row = await prisma.passwordResetToken.findFirst({
    where: { tokenHash, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  if (!row) throw new Error("Invalid token");
  const passwordHash = await hashPassword(newPassword);
  await prisma.$transaction([
    prisma.user.update({ where: { id: row.userId }, data: { passwordHash } }),
    prisma.passwordResetToken.deleteMany({ where: { userId: row.userId } }),
    prisma.session.deleteMany({ where: { userId: row.userId } }),
  ]);
  await logActivity({ actorId: row.userId, action: "auth.password_reset_complete" });
}

export async function requestEmailVerification(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || user.emailVerified) return { ok: true };
  const raw = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
  await prisma.emailVerificationToken.create({
    data: { userId: user.id, tokenHash: hashToken(raw), expiresAt },
  });
  const link = `${env.CLIENT_ORIGIN}/verify-email?token=${raw}`;
  await sendMail({
    to: user.email,
    subject: "Verify email",
    text: `Verify: ${link}`,
  });
  return { ok: true };
}

export async function verifyEmailToken(token: string) {
  const tokenHash = hashToken(token);
  const row = await prisma.emailVerificationToken.findFirst({
    where: { tokenHash, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  if (!row) throw new Error("Invalid token");
  await prisma.$transaction([
    prisma.user.update({ where: { id: row.userId }, data: { emailVerified: true } }),
    prisma.emailVerificationToken.deleteMany({ where: { userId: row.userId } }),
  ]);
}

export function generateTwoFactorSecret(email: string) {
  const secret = authenticator.generateSecret();
  const otpauth = authenticator.keyuri(email, "ClinicCMS", secret);
  return { secret, otpauth };
}

export async function enableTwoFactor(userId: string, secret: string, code: string) {
  const valid = authenticator.verify({ token: code, secret });
  if (!valid) throw new Error("Invalid code");
  await prisma.user.update({
    where: { id: userId },
    data: { twoFactorEnabled: true, twoFactorSecret: secret },
  });
  await logActivity({ actorId: userId, action: "auth.2fa_enable" });
}

export async function disableTwoFactor(userId: string) {
  await prisma.user.update({
    where: { id: userId },
    data: { twoFactorEnabled: false, twoFactorSecret: null },
  });
  await logActivity({ actorId: userId, action: "auth.2fa_disable" });
}
