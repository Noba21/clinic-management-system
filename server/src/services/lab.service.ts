import pdfkit from "pdfkit";
import { prisma } from "../lib/prisma.js";
import { logActivity } from "../utils/activity.js";
import { emitToRoom } from "../lib/socket.js";
import { PassThrough } from "stream";

export async function listLabOrders(params: { status?: string; patientId?: string; page: number; pageSize: number }) {
  const skip = (params.page - 1) * params.pageSize;
  const where: Record<string, unknown> = {};
  if (params.status) where.status = params.status;
  if (params.patientId) where.patientId = params.patientId;
  const [items, total] = await Promise.all([
    prisma.labOrder.findMany({
      where,
      include: { patient: { select: { id: true, firstName: true, lastName: true, mrn: true } }, results: true },
      orderBy: { createdAt: "desc" },
      skip,
      take: params.pageSize,
    }),
    prisma.labOrder.count({ where }),
  ]);
  return { items, total, page: params.page, pageSize: params.pageSize };
}

export async function updateLabOrderStatus(id: string, status: "PENDING" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED", actorId: string) {
  const o = await prisma.labOrder.update({ where: { id }, data: { status } });
  await logActivity({ actorId, action: "lab.order_status", entityType: "LabOrder", entityId: id });
  return o;
}

function buildLabPdfBuffer(patientName: string, testName: string, findings: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new pdfkit({ margin: 50 });
    const stream = new PassThrough();
    const chunks: Buffer[] = [];
    stream.on("data", (c) => chunks.push(c as Buffer));
    stream.on("end", () => resolve(Buffer.concat(chunks)));
    stream.on("error", reject);
    doc.pipe(stream);
    doc.fontSize(18).text("Laboratory Report", { underline: true });
    doc.moveDown();
    doc.fontSize(12).text(`Patient: ${patientName}`);
    doc.text(`Test: ${testName}`);
    doc.moveDown();
    doc.text("Findings:");
    doc.text(findings, { width: 500 });
    doc.end();
  });
}

export async function addLabResult(
  labOrderId: string,
  findings: string,
  actorId: string
) {
  const order = await prisma.labOrder.findUnique({
    where: { id: labOrderId },
    include: { patient: true },
  });
  if (!order) throw new Error("Order not found");
  const pdfBuffer = await buildLabPdfBuffer(
    `${order.patient.firstName} ${order.patient.lastName}`,
    order.testName,
    findings
  );
  const pdfKey = `lab-results/${labOrderId}-${Date.now()}.pdf`;
  const result = await prisma.labResult.create({
    data: {
      labOrderId,
      findings,
      pdfKey,
      releasedAt: new Date(),
    },
  });
  await prisma.labOrder.update({
    where: { id: labOrderId },
    data: { status: "COMPLETED" },
  });
  await logActivity({ actorId, action: "lab.result_add", entityType: "LabResult", entityId: result.id });
  const patientUser = await prisma.user.findFirst({ where: { patientId: order.patientId } });
  if (patientUser) {
    await prisma.notification.create({
      data: {
        userId: patientUser.id,
        channel: "IN_APP",
        title: "Lab result ready",
        body: `${order.testName} results are available.`,
        metadata: { labOrderId, resultId: result.id },
      },
    });
    emitToRoom(`user:${patientUser.id}`, "notification:new", { title: "Lab result ready" });
  }
  emitToRoom("lab", "lab:result_ready", { labOrderId });
  return { result, pdfBase64: pdfBuffer.toString("base64"), pdfKey };
}
