import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

const tiles = (role: string) => {
  const common = [
    { to: "/app/patients", label: "Patients" },
    { to: "/app/appointments", label: "Schedule" },
  ];
  if (role === "DOCTOR" || role === "NURSE") {
    return [...common, { to: "/app/consultation", label: "Consultation" }, { to: "/app/queue", label: "Queue" }];
  }
  if (role === "RECEPTIONIST") {
    return [...common, { to: "/app/queue", label: "Queue" }];
  }
  if (role === "LAB_TECH") {
    return [{ to: "/app/lab", label: "Laboratory" }];
  }
  if (role === "PHARMACIST") {
    return [{ to: "/app/pharmacy", label: "Pharmacy" }];
  }
  if (role === "ACCOUNTANT") {
    return [{ to: "/app/billing", label: "Billing" }];
  }
  return common;
};

export function RoleDashboardPage({ role }: { role: string }) {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-2xl font-semibold">{role.replaceAll("_", " ")} workspace</h1>
        <p className="text-sm text-muted-foreground">Shortcuts to the modules you use most.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {tiles(role).map((t) => (
          <Card key={t.to}>
            <CardHeader>
              <CardTitle className="text-base">{t.label}</CardTitle>
            </CardHeader>
            <CardContent>
              <Button asChild variant="outline" className="w-full">
                <Link to={t.to}>Open</Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
