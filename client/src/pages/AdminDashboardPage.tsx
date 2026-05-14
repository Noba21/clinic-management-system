import { useQuery } from "@tanstack/react-query";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/services/api";

export function AdminDashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["admin-stats"],
    queryFn: async () => (await api.get("/analytics/admin")).data,
  });

  const chartData = [
    { name: "Mon", v: 12 },
    { name: "Tue", v: 18 },
    { name: "Wed", v: 15 },
    { name: "Thu", v: 22 },
    { name: "Fri", v: 30 },
    { name: "Sat", v: 10 },
    { name: "Sun", v: 8 },
  ];

  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Operations overview</h1>
        <p className="text-sm text-muted-foreground">Real-time signals for your clinic.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Metric title="Patients" value={data?.patients ?? 0} hint="Total registered" />
        <Metric title="Today’s appointments" value={data?.appointmentsToday ?? 0} />
        <Metric title="Queue waiting" value={data?.queueWaiting ?? 0} />
        <Metric title="Open invoices" value={data?.invoicesOpen ?? 0} />
        <Metric title="Low-stock SKUs" value={data?.lowStockCount ?? 0} />
        <Metric title="Revenue (month)" value={`$${((data?.revenueMonthCents ?? 0) / 100).toFixed(2)}`} />
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Visit momentum</CardTitle>
        </CardHeader>
        <CardContent className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="hsl(221,83%,53%)" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="hsl(221,83%,53%)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={12} />
              <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
              <Tooltip />
              <Area type="monotone" dataKey="v" stroke="hsl(221,83%,53%)" fill="url(#g)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}

function Metric({ title, value, hint }: { title: string; value: string | number; hint?: string }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-semibold tracking-tight">{value}</div>
        {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}
