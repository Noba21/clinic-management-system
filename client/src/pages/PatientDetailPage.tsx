import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { api } from "@/services/api";

export function PatientDetailPage() {
  const { id } = useParams();
  const { data, isLoading } = useQuery({
    queryKey: ["patient", id],
    enabled: !!id,
    queryFn: async () => (await api.get(`/patients/${id}`)).data,
  });

  if (isLoading || !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">Medical record</p>
          <h1 className="font-display text-2xl font-semibold">
            {data.lastName}, {data.firstName}
          </h1>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge>{data.mrn}</Badge>
            {data.allergies?.map((a: { id: string; substance: string }) => (
              <Badge key={a.id} className="border-amber-200 bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-100">
                Allergy: {a.substance}
              </Badge>
            ))}
          </div>
        </div>
      </div>
      <Tabs defaultValue="timeline">
        <TabsList>
          <TabsTrigger value="timeline">Timeline</TabsTrigger>
          <TabsTrigger value="vitals">Vitals</TabsTrigger>
          <TabsTrigger value="labs">Labs</TabsTrigger>
        </TabsList>
        <TabsContent value="timeline">
          <Card>
            <CardHeader>
              <CardTitle>History</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {data.history?.map((h: { id: string; summary: string; recordedAt: string }) => (
                <div key={h.id}>
                  <div className="text-xs text-muted-foreground">{new Date(h.recordedAt).toLocaleString()}</div>
                  <p className="text-sm">{h.summary}</p>
                  <Separator className="mt-3" />
                </div>
              ))}
              {!data.history?.length && <p className="text-sm text-muted-foreground">No entries yet.</p>}
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="vitals">
          <Card>
            <CardHeader>
              <CardTitle>Recent vitals</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {data.vitals?.map((v: { id: string; type: string; value: string; unit?: string; takenAt: string }) => (
                <div key={v.id} className="flex justify-between text-sm">
                  <span>
                    {v.type}: {v.value}
                    {v.unit ? ` ${v.unit}` : ""}
                  </span>
                  <span className="text-muted-foreground">{new Date(v.takenAt).toLocaleString()}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="labs">
          <Card>
            <CardHeader>
              <CardTitle>Linked orders</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">Open the laboratory workspace to manage orders.</CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
