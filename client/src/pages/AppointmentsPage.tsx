import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import type { EventInput, DateSelectArg } from "@fullcalendar/core";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/services/api";
import { toast } from "sonner";

export function AppointmentsPage() {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ["appointments"],
    queryFn: async () => (await api.get("/appointments", { params: { page: 1, pageSize: 200 } })).data,
  });
  const [patientId, setPatientId] = useState("");
  const [doctorId, setDoctorId] = useState("");

  const events: EventInput[] = useMemo(
    () =>
      (data?.items ?? []).map((a: { id: string; startAt: string; endAt: string; reason?: string; patient?: { firstName: string; lastName: string } }) => ({
        id: a.id,
        title: `${a.patient?.lastName ?? "Patient"} — ${a.reason ?? "Visit"}`,
        start: a.startAt,
        end: a.endAt,
      })),
    [data]
  );

  async function onSelect(sel: DateSelectArg) {
    if (!patientId) {
      toast.error("Enter a patient ID to create an appointment");
      return;
    }
    try {
      await api.post("/appointments", {
        patientId,
        doctorId: doctorId || null,
        startAt: sel.start,
        endAt: sel.end ?? new Date(sel.start.getTime() + 30 * 60 * 1000),
        reason: "Scheduled from calendar",
      });
      toast.success("Appointment created");
      qc.invalidateQueries({ queryKey: ["appointments"] });
    } catch {
      toast.error("Could not create appointment");
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-2xl font-semibold">Scheduling</h1>
        <p className="text-sm text-muted-foreground">Drag to create; updates sync to the queue.</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Quick create</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-3">
          <div className="space-y-1">
            <Label>Patient ID</Label>
            <Input value={patientId} onChange={(e) => setPatientId(e.target.value)} placeholder="patient cuid" />
          </div>
          <div className="space-y-1">
            <Label>Doctor user ID (optional)</Label>
            <Input value={doctorId} onChange={(e) => setDoctorId(e.target.value)} />
          </div>
          <div className="flex items-end">
            <Button variant="outline" onClick={() => qc.invalidateQueries({ queryKey: ["appointments"] })}>
              Refresh
            </Button>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-2 md:p-4">
          <div className="fc-theme-standard min-h-[560px]">
            <FullCalendar
              plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
              initialView="timeGridWeek"
              headerToolbar={{ left: "prev,next today", center: "title", right: "dayGridMonth,timeGridWeek" }}
              selectable
              selectMirror
              height="auto"
              events={events}
              select={onSelect}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
