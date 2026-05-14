import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/services/api";
import { toast } from "sonner";
import { useAuthStore } from "@/store/authStore";

export function ConsultationPage() {
  const user = useAuthStore((s) => s.user);
  const [consultationId, setConsultationId] = useState("");
  const [patientId, setPatientId] = useState("");
  const [soap, setSoap] = useState({ subjective: "", objective: "", assessment: "", plan: "" });

  const { data, refetch } = useQuery({
    queryKey: ["consultation", consultationId],
    enabled: !!consultationId,
    queryFn: async () => (await api.get(`/consultations/${consultationId}`)).data,
  });

  useEffect(() => {
    if (data) {
      setSoap({
        subjective: data.subjective ?? "",
        objective: data.objective ?? "",
        assessment: data.assessment ?? "",
        plan: data.plan ?? "",
      });
    }
  }, [data]);

  const save = useMutation({
    mutationFn: async () => {
      await api.patch(`/consultations/${consultationId}/draft`, soap);
    },
    onSuccess: () => toast.success("Draft saved"),
    onError: () => toast.error("Save failed"),
  });

  useEffect(() => {
    if (!consultationId) return;
    const t = setTimeout(() => {
      save.mutate();
    }, 1200);
    return () => clearTimeout(t);
  }, [soap, consultationId]);

  async function createConsultation() {
    if (!patientId || !user?.id) {
      toast.error("Need patient ID");
      return;
    }
    const { data: created } = await api.post("/consultations", { patientId, doctorId: user.id });
    setConsultationId(created.id);
    toast.success("Consultation started");
    refetch();
  }

  async function aiDraft() {
    try {
      const notes = [soap.subjective, soap.objective, soap.assessment, soap.plan].join("\n");
      await api.post("/ai/soap-draft", { consultationId, notes: notes || "Draft from clinician" });
      toast.success("AI draft applied (review required)");
      refetch();
    } catch {
      toast.error("AI draft unavailable");
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-2xl font-semibold">Consultation workspace</h1>
        <p className="text-sm text-muted-foreground">Autosaving SOAP notes with audit-friendly drafts.</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Session</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-3">
          <div className="space-y-1">
            <Label>Patient ID</Label>
            <Input value={patientId} onChange={(e) => setPatientId(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Consultation ID</Label>
            <Input value={consultationId} onChange={(e) => setConsultationId(e.target.value)} />
          </div>
          <div className="flex items-end gap-2">
            <Button onClick={createConsultation}>New consultation</Button>
            <Button variant="outline" onClick={() => refetch()}>
              Load
            </Button>
          </div>
        </CardContent>
      </Card>
      <Tabs defaultValue="soap">
        <TabsList>
          <TabsTrigger value="soap">SOAP</TabsTrigger>
          <TabsTrigger value="orders">Labs & Rx</TabsTrigger>
        </TabsList>
        <TabsContent value="soap" className="space-y-3">
          {["subjective", "objective", "assessment", "plan"].map((k) => (
            <div key={k} className="space-y-1">
              <Label className="capitalize">{k}</Label>
              <textarea
                className="min-h-[96px] w-full rounded-md border border-input bg-background p-3 text-sm"
                value={(soap as Record<string, string>)[k]}
                onChange={(e) => setSoap((s) => ({ ...s, [k]: e.target.value }))}
              />
            </div>
          ))}
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => save.mutate()}>
              Save now
            </Button>
            <Button variant="outline" onClick={aiDraft}>
              AI-assisted draft
            </Button>
            <Button
              onClick={async () => {
                await api.post(`/consultations/${consultationId}/finalize`);
                toast.success("Finalized");
              }}
              disabled={!consultationId}
            >
              Finalize
            </Button>
          </div>
        </TabsContent>
        <TabsContent value="orders">
          <Card>
            <CardHeader>
              <CardTitle>Quick lab order</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2 md:flex-row">
              <Input id="code" placeholder="LOINC / local code" />
              <Input id="name" placeholder="Test name" />
              <Button
                onClick={async () => {
                  const code = (document.getElementById("code") as HTMLInputElement).value;
                  const name = (document.getElementById("name") as HTMLInputElement).value;
                  if (!consultationId || !patientId) return toast.error("Need consultation + patient");
                  await api.post(`/consultations/${consultationId}/lab-orders`, { testCode: code, testName: name });
                  toast.success("Lab ordered");
                }}
              >
                Order
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
