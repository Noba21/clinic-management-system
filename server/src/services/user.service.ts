import { randomInt } from "crypto";
import type { UserStatus } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { hashPassword } from "../lib/password.js";
import { logActivity } from "../utils/activity.js";
import { isMailConfigured } from "../lib/mailer.js";
import { sendStaffLoginCredentials } from "./credentialMail.js";

function generateTempPassword() {
  const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 14; i++) out += chars[randomInt(chars.length)];
  return out;
}

/** True if this user is a SUPER_ADMIN and is the only account with that role. */
async function isLastSuperAdmin(userId: string): Promise<boolean> {
  const link = await prisma.userRole.findFirst({
    where: { userId, role: { name: "SUPER_ADMIN" } },
  });
  if (!link) return false;
  const n = await prisma.userRole.count({ where: { role: { name: "SUPER_ADMIN" } } });
  return n <= 1;
}

export async function listUsers() {
  return prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      phone: true,
      status: true,
      emailVerified: true,
      twoFactorEnabled: true,
      patientId: true,
      roles: { include: { role: true } },
    },
  });
}

export async function createStaffUser(
  input: {
    email: string;
    password?: string;
    sendLoginEmail?: boolean;
    firstName: string;
    lastName: string;
    phone?: string;
    roleNames: string[];
    patientId?: string | null;
  },
  actorId: string
): Promise<{ user: { id: string; email: string }; loginEmailSent: boolean }> {
  const sendLogin = Boolean(input.sendLoginEmail);
  if (!sendLogin && (!input.password || input.password.length < 8)) {
    throw new Error("Password required when not emailing credentials");
  }
  if (sendLogin && !isMailConfigured()) {
    throw new Error(
      "Mail not configured: set MAIL_USER and GMAIL_APP_PASSWORD in server/.env (Gmail App Password). Optional: MAIL_FROM, MAIL_PORT (default 587)."
    );
  }

  const plainPassword = sendLogin ? input.password ?? generateTempPassword() : input.password!;
  const passwordHash = await hashPassword(plainPassword);
  const roles = await prisma.role.findMany({ where: { name: { in: input.roleNames } } });
  if (roles.length !== input.roleNames.length) {
    throw new Error("Unknown role in list");
  }

  const user = await prisma.user.create({
    data: {
      email: input.email.toLowerCase(),
      passwordHash,
      firstName: input.firstName,
      lastName: input.lastName,
      phone: input.phone,
      patientId: input.patientId ?? undefined,
      roles: { create: roles.map((r) => ({ roleId: r.id })) },
    },
  });

  await logActivity({ actorId, action: "user.create", entityType: "User", entityId: user.id });

  let loginEmailSent = false;
  if (sendLogin) {
    try {
      await sendStaffLoginCredentials({
        to: user.email,
        loginEmail: user.email,
        plainPassword,
        firstName: user.firstName,
        roleNames: input.roleNames,
      });
      loginEmailSent = true;
    } catch (err) {
      await prisma.user.delete({ where: { id: user.id } });
      throw err;
    }
  }

  return { user: { id: user.id, email: user.email }, loginEmailSent };
}

export async function updateUserRoles(userId: string, roleNames: string[], actorId: string) {
  const hadSuper = await prisma.userRole.findFirst({
    where: { userId, role: { name: "SUPER_ADMIN" } },
  });
  const willHaveSuper = roleNames.includes("SUPER_ADMIN");
  if (hadSuper && !willHaveSuper && (await isLastSuperAdmin(userId))) {
    throw new Error("Cannot remove SUPER_ADMIN from the last SUPER_ADMIN account");
  }

  const roles = await prisma.role.findMany({ where: { name: { in: roleNames } } });
  if (roles.length !== roleNames.length) {
    throw new Error("Unknown role in list");
  }
  await prisma.$transaction(async (tx) => {
    await tx.userRole.deleteMany({ where: { userId } });
    if (roles.length)
      await tx.userRole.createMany({
        data: roles.map((r) => ({ userId, roleId: r.id })),
      });
  });
  await logActivity({ actorId, action: "user.roles_update", entityType: "User", entityId: userId });
}

export async function listRoles() {
  return prisma.role.findMany({ include: { permissions: { include: { permission: true } } } });
}

export async function setUserStatus(userId: string, status: UserStatus, actorId: string) {
  if (actorId === userId && status !== "ACTIVE") {
    throw new Error("Cannot deactivate your own account");
  }
  const existing = await prisma.user.findUnique({ where: { id: userId } });
  if (!existing) throw new Error("User not found");
  if ((status === "INACTIVE" || status === "SUSPENDED") && (await isLastSuperAdmin(userId))) {
    throw new Error("Cannot deactivate the last SUPER_ADMIN account");
  }

  await prisma.user.update({ where: { id: userId }, data: { status } });
  if (status !== "ACTIVE") {
    await prisma.session.deleteMany({ where: { userId } });
  }
  await logActivity({
    actorId,
    action: "user.status_update",
    entityType: "User",
    entityId: userId,
    metadata: { status },
  });
}

export async function deleteUser(userId: string, actorId: string) {
  if (actorId === userId) {
    throw new Error("Cannot delete your own account");
  }
  const existing = await prisma.user.findUnique({ where: { id: userId } });
  if (!existing) throw new Error("User not found");
  if (await isLastSuperAdmin(userId)) {
    throw new Error("Cannot delete the last SUPER_ADMIN account");
  }

  await prisma.user.delete({ where: { id: userId } });
  await logActivity({ actorId, action: "user.delete", entityType: "User", entityId: userId });
}

export async function adminResetPassword(
  userId: string,
  input: { password?: string; sendLoginEmail?: boolean },
  actorId: string
): Promise<{ loginEmailSent: boolean }> {
  const sendLogin = Boolean(input.sendLoginEmail);
  if (!sendLogin && (!input.password || input.password.length < 8)) {
    throw new Error("Password required when not emailing credentials");
  }
  if (sendLogin && !isMailConfigured()) {
    throw new Error(
      "Mail not configured: set MAIL_USER and GMAIL_APP_PASSWORD in server/.env (Gmail App Password). Optional: MAIL_FROM, MAIL_PORT (default 587)."
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { roles: { include: { role: true } } },
  });
  if (!user) throw new Error("User not found");

  const plainPassword = sendLogin ? input.password ?? generateTempPassword() : input.password!;
  const passwordHash = await hashPassword(plainPassword);
  await prisma.user.update({ where: { id: userId }, data: { passwordHash } });
  await prisma.session.deleteMany({ where: { userId } });

  const roleNames = user.roles.map((r) => r.role.name);
  let loginEmailSent = false;
  if (sendLogin) {
    await sendStaffLoginCredentials({
      to: user.email,
      loginEmail: user.email,
      plainPassword,
      firstName: user.firstName,
      roleNames,
      reason: "reset",
    });
    loginEmailSent = true;
  }

  await logActivity({ actorId, action: "user.password_reset", entityType: "User", entityId: userId });
  return { loginEmailSent };
}
