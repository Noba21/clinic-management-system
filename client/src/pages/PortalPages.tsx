import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { toast } from "sonner";

export function PortalBookPage() {
  const qc = useQueryClient();
  const patientId = useAuthStore((s) => s.user?.patientId);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const m = useMutation({
    mutationFn: async () => {
      await api.post("/portal/appointments", {
        startAt: new Date(start),
        endAt: new Date(end),
        reason: "Portal booking",
      });
    },
    onSuccess: () => {
      toast.success("Requested");
      qc.invalidateQueries({ queryKey: ["portal-appts"] });
    },
    onError: () => toast.error("Could not book"),
  });

  if (!patientId) {
    return <p className="text-sm text-muted-foreground">Your account is not linked to a patient profile.</p>;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Book appointment</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <Input type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} />
        <Input type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} />
        <Button className="w-full" onClick={() => m.mutate()} disabled={!start || !end}>
          Submit request
        </Button>
      </CardContent>
    </Card>
  );
}

export function PortalMessagesPage() {
  const user = useAuthStore((s) => s.user);
  const patientId = user?.patientId;
  const { data: threads, refetch } = useQuery({
    queryKey: ["portal-threads", patientId],
    enabled: !!patientId,
    queryFn: async () => (await api.get("/messages/threads", { params: { patientId } })).data,
  });
  const threadId = threads?.[0]?.id as string | undefined;

  async function send(body: string) {
    if (!threadId || !patientId) {
      const t = await api.post("/messages/threads", { patientId });
      const id = t.data.id as string;
      await api.post(`/messages/threads/${id}/messages`, { body, patientId });
    } else {
      await api.post(`/messages/threads/${threadId}/messages`, { body, patientId });
    }
    refetch();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Messages</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {threads?.[0]?.messages?.map((m: { id: string; body: string }) => (
          <div key={m.id} className="rounded-lg border p-3 text-sm">
            {m.body}
          </div>
        ))}
        <div className="flex gap-2">
          <Input id="pmsg" placeholder="Message your care team" />
          <Button
            onClick={() => {
              const v = (document.getElementById("pmsg") as HTMLInputElement).value;
              send(v);
            }}
          >
            Send
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
