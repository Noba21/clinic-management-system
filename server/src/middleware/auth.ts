import type { Request, Response, NextFunction } from "express";
import { verifyAccessToken } from "../lib/jwt.js";
import { prisma } from "../lib/prisma.js";

export type AuthedRequest = Request & {
  user?: {
    id: string;
    email: string;
    permissions: string[];
    roles: string[];
    patientId?: string | null;
  };
};

export async function authMiddleware(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const token = header?.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  try {
    const payload = verifyAccessToken(token);
    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || user.status !== "ACTIVE") {
      return res.status(401).json({ error: "Unauthorized" });
    }
    req.user = {
      id: payload.sub,
      email: payload.email,
      permissions: payload.permissions,
      roles: payload.roles,
      patientId: user.patientId,
    };
    next();
  } catch {
    return res.status(401).json({ error: "Unauthorized" });
  }
}

export function optionalAuthMiddleware(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const token = header?.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return next();
  try {
    const payload = verifyAccessToken(token);
    req.user = {
      id: payload.sub,
      email: payload.email,
      permissions: payload.permissions,
      roles: payload.roles,
    };
  } catch {
    /* ignore */
  }
  next();
}
