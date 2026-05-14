import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { api } from "@/services/api";

export function PortalHomePage() {
  const { data } = useQuery({
    queryKey: ["portal-me"],
    queryFn: async () => (await api.get("/portal/me")).data,
  });

  const { data: appts } = useQuery({
    queryKey: ["portal-appts"],
    queryFn: async () => (await api.get("/portal/appointments")).data,
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-2xl font-semibold">
          Hello, {data?.firstName}
        </h1>
        <p className="text-sm text-muted-foreground">Your care hub — mobile friendly.</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Upcoming visits</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {appts?.items?.map((a: { id: string; startAt: string; reason?: string }) => (
            <div key={a.id} className="flex items-center justify-between rounded-lg border p-3 text-sm">
              <div>
                <div className="font-medium">{new Date(a.startAt).toLocaleString()}</div>
                <div className="text-muted-foreground">{a.reason ?? "Appointment"}</div>
              </div>
            </div>
          ))}
          {!appts?.items?.length && <p className="text-sm text-muted-foreground">No upcoming visits.</p>}
          <Button asChild className="w-full">
            <Link to="/portal/book">Book a visit</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
