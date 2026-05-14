import type { Response, NextFunction } from "express";
import type { AuthedRequest } from "./auth.js";

function hasPermission(userPerms: string[], roles: string[], required: string[]) {
  if (roles.includes("SUPER_ADMIN")) return true;
  if (userPerms.includes("*")) return true;
  return required.some((p) => userPerms.includes(p));
}

export function requirePermission(...keys: string[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.user) return res.status(401).json({ error: "Unauthorized" });
    if (!hasPermission(req.user.permissions, req.user.roles, keys)) {
      return res.status(403).json({ error: "Forbidden" });
    }
    next();
  };
}
