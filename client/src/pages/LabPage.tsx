import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/services/api";
import { toast } from "sonner";

export function LabPage() {
  const qc = useQueryClient();
  const { data, refetch } = useQuery({
    queryKey: ["labs"],
    queryFn: async () => (await api.get("/labs/orders", { params: { page: 1, pageSize: 50 } })).data,
  });

  async function release(id: string) {
    const findings = (document.getElementById(`find-${id}`) as HTMLInputElement)?.value;
    if (!findings) return toast.error("Enter findings");
    try {
      await api.post(`/labs/orders/${id}/results`, { findings });
      toast.success("Result released");
      qc.invalidateQueries({ queryKey: ["labs"] });
    } catch {
      toast.error("Failed");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold">Laboratory</h1>
          <p className="text-sm text-muted-foreground">Results generate a PDF payload for the portal.</p>
        </div>
        <Button variant="outline" onClick={() => refetch()}>
          Refresh
        </Button>
      </div>
      <div className="grid gap-3">
        {data?.items?.map(
          (o: { id: string; testName: string; status: string; patient: { firstName: string; lastName: string } }) => (
            <Card key={o.id}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-base">
                  {o.testName}{" "}
                  <span className="text-sm font-normal text-muted-foreground">
                    — {o.patient.lastName}, {o.patient.firstName}
                  </span>
                </CardTitle>
                <span className="text-xs uppercase text-muted-foreground">{o.status}</span>
              </CardHeader>
              <CardContent className="flex flex-col gap-2 md:flex-row md:items-center">
                <Input id={`find-${o.id}`} placeholder="Findings" className="md:flex-1" />
                <Button onClick={() => release(o.id)}>Release</Button>
              </CardContent>
            </Card>
          )
        )}
      </div>
    </div>
  );
}
