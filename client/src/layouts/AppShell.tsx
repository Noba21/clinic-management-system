import * as React from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Activity,
  Bell,
  CalendarDays,
  CreditCard,
  FlaskConical,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Pill,
  Search,
  Stethoscope,
  UserPlus,
  Users,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { can, useAuthStore } from "@/store/authStore";
import { useTheme } from "@/hooks/useTheme";
import { CommandPalette } from "@/components/CommandPalette";
import { api } from "@/services/api";
import { toast } from "sonner";

type NavItem = { to: string; label: string; icon: React.ElementType; perm?: string };

const nav: NavItem[] = [
  { to: "/app/admin", label: "Overview", icon: LayoutDashboard, perm: "reports.read" },
  { to: "/app/staff", label: "Staff & invites", icon: UserPlus, perm: "users.manage" },
  { to: "/app/patients", label: "Patients", icon: Users, perm: "patients.read" },
  { to: "/app/appointments", label: "Appointments", icon: CalendarDays, perm: "appointments.read" },
  { to: "/app/queue", label: "Queue", icon: Activity, perm: "queue.manage" },
  { to: "/app/consultation", label: "Consultation", icon: Stethoscope, perm: "consultations.write" },
  { to: "/app/lab", label: "Laboratory", icon: FlaskConical, perm: "labs.read" },
  { to: "/app/pharmacy", label: "Pharmacy", icon: Pill, perm: "pharmacy.read" },
  { to: "/app/billing", label: "Billing", icon: CreditCard, perm: "billing.read" },
  { to: "/app/messages", label: "Messages", icon: MessageSquare, perm: "messages.read" },
];

export function AppShell() {
  const user = useAuthStore((s) => s.user);
  const clear = useAuthStore((s) => s.clear);
  const token = useAuthStore((s) => s.accessToken);
  const navFn = useNavigate();
  const { theme, toggle } = useTheme();
  const [open, setOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const items = nav.filter((n) => !n.perm || can(n.perm, user));

  async function logout() {
    try {
      await api.post("/auth/logout");
    } catch {
      /* ignore */
    }
    clear();
    navFn("/login");
    toast.success("Signed out");
  }

  return (
    <div className="min-h-screen bg-background">
      <CommandPalette open={cmdOpen} onOpenChange={setCmdOpen} />
      <div className="flex min-h-screen">
        <aside
          className={cn(
            "fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r bg-card/80 backdrop-blur-md transition-transform lg:static lg:translate-x-0",
            open ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
          )}
        >
          <div className="flex h-14 items-center gap-2 border-b px-4 font-display text-lg font-semibold">
            <span className="h-8 w-8 rounded-lg bg-primary/10 text-center text-primary leading-8">C</span>
            <span className="truncate">ClinicOS</span>
          </div>
          <nav className="flex-1 space-y-1 p-3">
            {items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:bg-muted",
                    isActive && "bg-muted text-foreground"
                  )
                }
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </NavLink>
            ))}
            {user?.permissions.includes("portal.self") && (
              <Link
                to="/portal"
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-primary hover:bg-muted"
              >
                <Users className="h-4 w-4" />
                Patient portal
              </Link>
            )}
          </nav>
          <div className="border-t p-3 text-xs text-muted-foreground">
            <div className="mb-2 truncate font-medium text-foreground">
              {user?.firstName} {user?.lastName}
            </div>
            <div className="truncate">{user?.email}</div>
            <div className="mt-1 flex flex-wrap gap-1">
              {user?.roles.slice(0, 3).map((r) => (
                <span key={r} className="rounded bg-secondary px-1.5 py-0.5">
                  {r}
                </span>
              ))}
            </div>
          </div>
        </aside>
        {open && <button type="button" className="fixed inset-0 z-30 bg-black/30 lg:hidden" aria-label="Close menu" onClick={() => setOpen(false)} />}
        <div className="flex flex-1 flex-col lg:pl-0">
          <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-background/80 px-4 backdrop-blur">
            <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setOpen((v) => !v)}>
              <Menu className="h-5 w-5" />
            </Button>
            <Button variant="outline" size="sm" className="gap-2" onClick={() => setCmdOpen(true)}>
              <Search className="h-4 w-4" />
              <span className="hidden sm:inline">Search</span>
              <kbd className="hidden rounded border bg-muted px-1 text-[10px] sm:inline">⌘K</kbd>
            </Button>
            <div className="ml-auto flex items-center gap-2">
              <Button variant="ghost" size="icon" asChild>
                <Link to="/app/messages">
                  <Bell className="h-4 w-4" />
                </Link>
              </Button>
              <Button variant="outline" size="sm" onClick={toggle}>
                {theme === "dark" ? "Light" : "Dark"}
              </Button>
              <Button variant="ghost" size="sm" onClick={logout}>
                <LogOut className="mr-1 h-4 w-4" />
                Logout
              </Button>
            </div>
          </header>
          <main className="flex-1 p-4 md:p-6">
            <Outlet context={{ token }} />
          </main>
        </div>
      </div>
    </div>
  );
}
