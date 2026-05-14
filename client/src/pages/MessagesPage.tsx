import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { api } from "@/services/api";
import { toast } from "sonner";

export function MessagesPage() {
  const [patientId, setPatientId] = useState("");
  const [threadId, setThreadId] = useState<string | null>(null);
  const { data: threads, refetch } = useQuery({
    queryKey: ["threads", patientId],
    enabled: !!patientId,
    queryFn: async () => (await api.get("/messages/threads", { params: { patientId } })).data,
  });

  useEffect(() => {
    if (threads?.length && !threadId) {
      setThreadId(threads[0].id as string);
    }
  }, [threads, threadId]);

  const { data: notifications } = useQuery({
    queryKey: ["notifications"],
    queryFn: async () => (await api.get("/messages/notifications")).data,
  });

  async function send(body: string) {
    if (!threadId || !patientId) return;
    try {
      await api.post(`/messages/threads/${threadId}/messages`, { body, patientId });
      toast.success("Sent");
      refetch();
    } catch {
      toast.error("Failed");
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[2fr,1fr]">
      <div className="space-y-4">
        <div>
          <h1 className="font-display text-2xl font-semibold">Secure messaging</h1>
          <p className="text-sm text-muted-foreground">HIPAA-minded channel between staff and patients.</p>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Patient context</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 md:flex-row">
            <Input placeholder="Patient ID" value={patientId} onChange={(e) => setPatientId(e.target.value)} />
            <Button
              variant="outline"
              onClick={async () => {
                if (!patientId) return;
                const t = await api.post("/messages/threads", { patientId });
                setThreadId(t.data.id);
                refetch();
              }}
            >
              Open thread
            </Button>
          </CardContent>
        </Card>
        <Card className="min-h-[360px]">
          <CardHeader>
            <CardTitle>Conversation</CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-64 pr-3">
              <div className="space-y-3">
                {threads?.[0]?.messages?.map((m: { id: string; body: string; createdAt: string }) => (
                  <div key={m.id} className="rounded-lg border bg-card p-3 text-sm shadow-sm">
                    <div className="text-xs text-muted-foreground">{new Date(m.createdAt).toLocaleString()}</div>
                    <div>{m.body}</div>
                  </div>
                ))}
              </div>
            </ScrollArea>
            <div className="mt-3 flex gap-2">
              <Input id="msg-body" placeholder="Type a message" />
              <Button onClick={() => send((document.getElementById("msg-body") as HTMLInputElement).value)}>Send</Button>
            </div>
          </CardContent>
        </Card>
      </div>
      <Card className="h-fit">
        <CardHeader>
          <CardTitle>Notifications</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {notifications?.map((n: { id: string; title: string; body: string }) => (
            <div key={n.id} className="rounded-md border p-2">
              <div className="font-medium">{n.title}</div>
              <div className="text-muted-foreground">{n.body}</div>
            </div>
          ))}
          {!notifications?.length && <p className="text-muted-foreground">You’re all caught up.</p>}
        </CardContent>
      </Card>
    </div>
  );
}
