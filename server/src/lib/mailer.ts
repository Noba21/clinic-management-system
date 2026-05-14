import nodemailer from "nodemailer";
import { env } from "../config/env.js";

let transporter: nodemailer.Transporter | null = null;

function mailUser(): string {
  return (env.MAIL_USER || "").trim();
}

function mailPass(): string {
  // Google often shows app passwords with spaces; SMTP auth uses the 16 chars without spaces
  return (env.GMAIL_APP_PASSWORD || "").trim().replace(/\s+/g, "");
}

export function isMailConfigured(): boolean {
  return Boolean(mailUser() && mailPass());
}

function getTransporter() {
  if (!isMailConfigured()) return null;
  if (!transporter) {
    const port = env.MAIL_PORT ?? 587;
    transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port,
      secure: port === 465,
      auth: { user: mailUser(), pass: mailPass() },
    });
  }
  return transporter;
}

function defaultFrom(): string {
  if (env.MAIL_FROM?.trim()) return env.MAIL_FROM.trim();
  const u = mailUser();
  if (u) return `Clinic <${u}>`;
  return "Clinic <noreply@clinic.local>";
}

export async function sendMail(opts: { to: string; subject: string; text: string; html?: string }) {
  const t = getTransporter();
  if (!t) {
    console.info("[mail:stub]", opts.to, opts.subject);
    return { status: "stub" as const };
  }
  await t.sendMail({
    from: defaultFrom(),
    ...opts,
  });
  return { status: "sent" as const };
}
