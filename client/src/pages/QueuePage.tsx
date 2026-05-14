import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { io, type Socket } from "socket.io-client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { api } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { toast } from "sonner";

const socketUrl = (import.meta.env.VITE_SOCKET_URL ?? import.meta.env.VITE_API_URL ?? "http://localhost:4000").replace(/\/$/, "");

export function QueuePage() {
  const token = useAuthStore((s) => s.accessToken);
  const qc = useQueryClient();
  const { data, refetch } = useQuery({
    queryKey: ["queue"],
    queryFn: async () => (await api.get("/queues")).data,
  });

  useEffect(() => {
    if (!token) return;
    const s: Socket = io(socketUrl, { auth: { token } });
    s.on("queue:updated", () => {
      qc.invalidateQueries({ queryKey: ["queue"] });
    });
    return () => {
      s.disconnect();
    };
  }, [token, qc]);

  async function callNext(id: string) {
    try {
      await api.patch(`/queues/${id}`, { status: "CALLED" });
      toast.success("Patient called");
      refetch();
    } catch {
      toast.error("Update failed");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold">Live queue</h1>
          <p className="text-sm text-muted-foreground">Realtime updates via Socket.io</p>
        </div>
        <Button variant="outline" onClick={() => refetch()}>
          Refresh
        </Button>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {(data ?? []).map(
          (q: {
            id: string;
            position: number;
            status: string;
            patient: { firstName: string; lastName: string; mrn: string };
          }) => (
            <Card key={q.id}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-base">
                  #{q.position} {q.patient.lastName}, {q.patient.firstName}
                </CardTitle>
                <Badge>{q.status}</Badge>
              </CardHeader>
              <CardContent className="flex items-center justify-between text-sm text-muted-foreground">
                <span className="font-mono text-xs">{q.patient.mrn}</span>
                {q.status === "WAITING" && (
                  <Button size="sm" onClick={() => callNext(q.id)}>
                    Call
                  </Button>
                )}
              </CardContent>
            </Card>
          )
        )}
      </div>
    </div>
  );
}
