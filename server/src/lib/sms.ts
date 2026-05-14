import { env } from "../config/env.js";
import { prisma } from "./prisma.js";

export async function sendSms(toPhone: string, body: string) {
  const status = env.SMS_PROVIDER === "stub" ? "logged" : "queued";
  await prisma.smsLog.create({
    data: { toPhone, body, status, metadata: { provider: env.SMS_PROVIDER } },
  });
  if (env.SMS_PROVIDER === "stub") {
    console.info("[sms:stub]", toPhone, body.slice(0, 80));
  }
  return { status };
}
