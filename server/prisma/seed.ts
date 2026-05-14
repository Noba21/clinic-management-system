import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const permissionKeys = [
  "*",
  "users.manage",
  "org.settings",
  "patients.read",
  "patients.write",
  "appointments.read",
  "appointments.write",
  "queue.manage",
  "consultations.read",
  "consultations.write",
  "labs.read",
  "labs.write",
  "pharmacy.read",
  "pharmacy.write",
  "billing.read",
  "billing.write",
  "reports.read",
  "messages.read",
  "messages.write",
  "portal.self",
  "prescriptions.write",
  "vitals.write",
  "expenses.write",
];

const roleMap: Record<string, string[]> = {
  SUPER_ADMIN: ["*"],
  DOCTOR: [
    "patients.read",
    "patients.write",
    "appointments.read",
    "appointments.write",
    "queue.manage",
    "consultations.read",
    "consultations.write",
    "labs.read",
    "labs.write",
    "prescriptions.write",
    "messages.read",
    "messages.write",
  ],
  RECEPTIONIST: [
    "patients.read",
    "patients.write",
    "appointments.read",
    "appointments.write",
    "queue.manage",
    "messages.read",
  ],
  NURSE: [
    "patients.read",
    "patients.write",
    "appointments.read",
    "queue.manage",
    "consultations.read",
    "vitals.write",
    "messages.read",
  ],
  LAB_TECH: ["patients.read", "labs.read", "labs.write", "messages.read"],
  PHARMACIST: ["patients.read", "pharmacy.read", "pharmacy.write", "messages.read"],
  ACCOUNTANT: ["patients.read", "billing.read", "billing.write", "reports.read", "expenses.write"],
  PATIENT: ["portal.self", "messages.read", "messages.write"],
};

async function main() {
  await prisma.organization.upsert({
    where: { id: "default-org" },
    create: { id: "default-org", name: "Main Clinic", timezone: "UTC" },
    update: { name: "Main Clinic" },
  });

  const perms: Record<string, string> = {};
  for (const key of permissionKeys) {
    const p = await prisma.permission.upsert({
      where: { key },
      create: { key, description: key },
      update: {},
    });
    perms[key] = p.id;
  }

  for (const [roleName, keys] of Object.entries(roleMap)) {
    const role = await prisma.role.upsert({
      where: { name: roleName },
      create: { name: roleName, description: roleName },
      update: {},
    });
    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
    const resolved = keys.includes("*") ? permissionKeys : keys;
    await prisma.rolePermission.createMany({
      data: resolved.map((k) => ({ roleId: role.id, permissionId: perms[k]! })),
      skipDuplicates: true,
    });
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
