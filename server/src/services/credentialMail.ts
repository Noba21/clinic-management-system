import { sendMail } from "../lib/mailer.js";
import { env } from "../config/env.js";

export async function sendStaffLoginCredentials(opts: {
  to: string;
  loginEmail: string;
  plainPassword: string;
  firstName: string;
  roleNames: string[];
  /** "reset" = password was reset by admin; default = new account invite */
  reason?: "invite" | "reset";
}) {
  const loginUrl = `${env.CLIENT_ORIGIN.replace(/\/$/, "")}/login`;
  const roles = opts.roleNames.join(", ");
  const isReset = opts.reason === "reset";
  const subject = isReset ? "Your clinic password was reset" : "Your clinic account — sign in";
  const intro = isReset
    ? "An administrator reset your password for the clinic system."
    : "An administrator created your account for the clinic system.";
  const text = [
    `Hello ${opts.firstName},`,
    ``,
    intro,
    ``,
    `Sign in: ${loginUrl}`,
    `Email: ${opts.loginEmail}`,
    `${isReset ? "New password" : "Temporary password"}: ${opts.plainPassword}`,
    ``,
    `Roles: ${roles}`,
    ``,
    `Please sign in and change your password from account settings when available.`,
  ].join("\n");

  const pwdLabel = isReset ? "New password" : "Temporary password";
  const html = `
  <p>Hello <strong>${escapeHtml(opts.firstName)}</strong>,</p>
  <p>${escapeHtml(intro)}</p>
  <p><a href="${escapeHtml(loginUrl)}">Open login page</a></p>
  <table style="border-collapse:collapse;margin:12px 0;font-family:sans-serif;font-size:14px;">
    <tr><td style="padding:4px 12px 4px 0;color:#64748b;">Email</td><td><code>${escapeHtml(opts.loginEmail)}</code></td></tr>
    <tr><td style="padding:4px 12px 4px 0;color:#64748b;">${escapeHtml(pwdLabel)}</td><td><code style="background:#f1f5f9;padding:2px 6px;border-radius:4px;">${escapeHtml(opts.plainPassword)}</code></td></tr>
    <tr><td style="padding:4px 12px 4px 0;color:#64748b;">Roles</td><td>${escapeHtml(roles)}</td></tr>
  </table>
  <p style="color:#64748b;font-size:13px;">Sign in and change your password as soon as possible.</p>
  `;

  const result = await sendMail({
    to: opts.to,
    subject,
    text,
    html,
  });
  if (result.status !== "sent") {
    throw new Error("Email could not be sent: check MAIL_USER and GMAIL_APP_PASSWORD in server/.env");
  }
}

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
