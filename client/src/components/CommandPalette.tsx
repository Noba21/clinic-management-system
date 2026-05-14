import { useEffect, useMemo, useState } from "react";
import { Command } from "cmdk";
import { useNavigate } from "react-router-dom";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { can, useAuthStore } from "@/store/authStore";

const links: { label: string; path: string; perm?: string }[] = [
  { label: "Admin overview", path: "/app/admin", perm: "reports.read" },
  { label: "Staff & invites", path: "/app/staff", perm: "users.manage" },
  { label: "Patients", path: "/app/patients", perm: "patients.read" },
  { label: "Appointments", path: "/app/appointments", perm: "appointments.read" },
  { label: "Queue", path: "/app/queue", perm: "queue.manage" },
  { label: "Consultation", path: "/app/consultation", perm: "consultations.write" },
  { label: "Laboratory", path: "/app/lab", perm: "labs.read" },
  { label: "Pharmacy", path: "/app/pharmacy", perm: "pharmacy.read" },
  { label: "Billing", path: "/app/billing", perm: "billing.read" },
  { label: "Messages", path: "/app/messages", perm: "messages.read" },
  { label: "Patient portal", path: "/portal", perm: "portal.self" },
];

export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const nav = useNavigate();
  const user = useAuthStore((s) => s.user);
  const filtered = useMemo(() => links.filter((l) => !l.perm || can(l.perm, user)), [user]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || e.key === "/") {
        e.preventDefault();
        onOpenChange(true);
      }
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [onOpenChange]);

  const [q, setQ] = useState("");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 overflow-hidden max-w-xl">
        <Command className="rounded-xl border-none shadow-none">
          <Command.Input
            value={q}
            onValueChange={setQ}
            placeholder="Search pages…"
            className="h-12 w-full border-b border-border bg-transparent px-4 text-sm outline-none"
          />
          <Command.List className="max-h-72 overflow-auto p-2">
            <Command.Empty className="py-6 text-center text-sm text-muted-foreground">No results.</Command.Empty>
            {filtered.map((l) => (
              <Command.Item
                key={l.path}
                value={`${l.label} ${l.path}`}
                onSelect={() => {
                  nav(l.path);
                  onOpenChange(false);
                  setQ("");
                }}
                className="flex cursor-pointer items-center rounded-md px-3 py-2 text-sm aria-selected:bg-muted"
              >
                {l.label}
              </Command.Item>
            ))}
          </Command.List>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
