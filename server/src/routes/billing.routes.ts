import { Router } from "express";
import { z } from "zod";
import { authMiddleware, type AuthedRequest } from "../middleware/auth.js";
import { requirePermission } from "../middleware/rbac.js";
import * as billingService from "../services/billing.service.js";

export const billingRouter = Router();
billingRouter.use(authMiddleware);

billingRouter.get("/invoices", requirePermission("billing.read"), async (req, res, next) => {
  try {
    const q = z
      .object({
        patientId: z.string().optional(),
        status: z.string().optional(),
        page: z.coerce.number().optional(),
        pageSize: z.coerce.number().optional(),
      })
      .parse(req.query);
    const out = await billingService.listInvoices({
      patientId: q.patientId,
      status: q.status,
      page: q.page ?? 1,
      pageSize: Math.min(q.pageSize ?? 20, 100),
    });
    res.json(out);
  } catch (e) {
    next(e);
  }
});

billingRouter.post("/invoices", requirePermission("billing.write"), async (req: AuthedRequest, res, next) => {
  try {
    const body = z
      .object({
        patientId: z.string(),
        lineItems: z.array(
          z.object({ description: z.string(), quantity: z.number().int().positive(), unitCents: z.number().int().nonnegative() })
        ),
      })
      .parse(req.body);
    const inv = await billingService.createInvoice(body, req.user!.id);
    res.status(201).json(inv);
  } catch (e) {
    next(e);
  }
});

billingRouter.patch("/invoices/:id/status", requirePermission("billing.write"), async (req: AuthedRequest, res, next) => {
  try {
    const body = z.object({ status: z.enum(["DRAFT", "SENT", "PARTIAL", "PAID", "VOID"]) }).parse(req.body);
    const inv = await billingService.updateInvoiceStatus((req.params as { id: string }).id, body.status, req.user!.id);
    res.json(inv);
  } catch (e) {
    next(e);
  }
});

billingRouter.post("/invoices/:id/payments", requirePermission("billing.write"), async (req: AuthedRequest, res, next) => {
  try {
    const body = z
      .object({
        amountCents: z.number().int().positive(),
        method: z.enum(["CASH", "CARD", "TRANSFER", "INSURANCE", "OTHER"]),
        reference: z.string().optional(),
      })
      .parse(req.body);
    const p = await billingService.recordPayment((req.params as { id: string }).id, body, req.user!.id);
    res.status(201).json(p);
  } catch (e) {
    next(e);
  }
});

billingRouter.get("/expenses", requirePermission("billing.read", "reports.read"), async (req, res, next) => {
  try {
    const q = z.object({ page: z.coerce.number().optional(), pageSize: z.coerce.number().optional() }).parse(req.query);
    const out = await billingService.listExpenses({
      page: q.page ?? 1,
      pageSize: Math.min(q.pageSize ?? 20, 100),
    });
    res.json(out);
  } catch (e) {
    next(e);
  }
});

billingRouter.post("/expenses", requirePermission("expenses.write", "billing.write"), async (req: AuthedRequest, res, next) => {
  try {
    const body = z
      .object({
        description: z.string(),
        amountCents: z.number().int().positive(),
        category: z.string().optional(),
        incurredAt: z.coerce.date().optional(),
      })
      .parse(req.body);
    const e = await billingService.createExpense(body, req.user!.id);
    res.status(201).json(e);
  } catch (e) {
    next(e);
  }
});
