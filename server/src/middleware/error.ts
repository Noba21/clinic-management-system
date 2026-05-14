import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";

export function notFound(_req: Request, res: Response) {
  res.status(404).json({ error: "Not found" });
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  console.error(err);
  if (err instanceof ZodError) {
    return res.status(400).json({ error: "Validation error", details: err.flatten() });
  }
  if (err instanceof Error && err.message === "Forbidden") {
    return res.status(403).json({ error: "Forbidden" });
  }
  if (err instanceof Error && err.message) {
    if (err.message === "Invalid credentials") {
      return res.status(401).json({ error: err.message });
    }
    const known = [
      "Invalid refresh",
      "Invalid token",
      "Registration closed",
      "Invalid 2FA code",
      "Roles not seeded",
      "Unknown role in list",
      "Appointment not found",
      "Order not found",
      "Invoice not found",
      "Medicine not found",
      "Insufficient stock",
      "AI error",
      "Password required when not emailing credentials",
    ];
    if (known.some((k) => err.message.startsWith(k) || err.message === k)) {
      return res.status(400).json({ error: err.message });
    }
    if (err.message === "User not found") {
      return res.status(404).json({ error: err.message });
    }
    if (
      err.message.startsWith("Mail not configured") ||
      err.message.startsWith("Cannot delete your own account") ||
      err.message.startsWith("Cannot deactivate your own account") ||
      err.message.startsWith("Cannot deactivate the last SUPER_ADMIN") ||
      err.message.startsWith("Cannot delete the last SUPER_ADMIN") ||
      err.message.startsWith("Cannot remove SUPER_ADMIN from the last")
    ) {
      return res.status(400).json({ error: err.message });
    }
    if (err.message.includes("Email could not be sent") || err.message.includes("Email not sent")) {
      return res.status(502).json({ error: err.message });
    }
  }
  res.status(500).json({ error: "Internal server error" });
}
