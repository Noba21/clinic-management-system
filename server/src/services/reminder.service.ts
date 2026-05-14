import { prisma } from "../lib/prisma.js";
import { sendSms } from "../lib/sms.js";
import { sendMail } from "../lib/mailer.js";
import { logActivity } from "../utils/activity.js";

/** Stub reminder job: call from cron or admin; sends SMS/email for appointments in next 24h */
export async function sendUpcomingAppointmentReminders(actorId?: string) {
  const from = new Date();
  const to = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const appts = await prisma.appointment.findMany({
    where: { startAt: { gte: from, lte: to }, status: { in: ["SCHEDULED", "CONFIRMED"] } },
    include: { patient: true },
  });
  for (const a of appts) {
    const body = `Reminder: appointment on ${a.startAt.toISOString()}`;
    if (a.patient.phone) await sendSms(a.patient.phone, body);
    if (a.patient.email) {
      await sendMail({ to: a.patient.email, subject: "Appointment reminder", text: body });
      await prisma.emailLog.create({
        data: { toEmail: a.patient.email, subject: "Appointment reminder", body, status: "sent" },
      });
    }
  }
  if (actorId) await logActivity({ actorId, action: "reminders.sent", metadata: { count: appts.length } });
  return { count: appts.length };
}
