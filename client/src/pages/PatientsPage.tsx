import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { api } from "@/services/api";
import { useState } from "react";

export function PatientsPage() {
  const [q, setQ] = useState("");
  const { data, refetch, isFetching } = useQuery({
    queryKey: ["patients", q],
    queryFn: async () => (await api.get("/patients", { params: { q, page: 1, pageSize: 25 } })).data,
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold">Patients</h1>
          <p className="text-sm text-muted-foreground">Unified records, fast search.</p>
        </div>
        <div className="flex gap-2">
          <Input placeholder="Search name, MRN, phone…" value={q} onChange={(e) => setQ(e.target.value)} className="w-full sm:w-72" />
          <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
            Refresh
          </Button>
        </div>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Directory</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-muted-foreground">
              <tr>
                <th className="py-2">MRN</th>
                <th className="py-2">Name</th>
                <th className="py-2">DOB</th>
                <th className="py-2">Phone</th>
              </tr>
            </thead>
            <tbody>
              {data?.items?.map((p: { id: string; mrn: string; firstName: string; lastName: string; dateOfBirth: string; phone?: string }) => (
                <tr key={p.id} className="border-t">
                  <td className="py-2 font-mono text-xs">{p.mrn}</td>
                  <td className="py-2">
                    <Link className="text-primary hover:underline" to={`/app/patients/${p.id}`}>
                      {p.lastName}, {p.firstName}
                    </Link>
                  </td>
                  <td className="py-2">{new Date(p.dateOfBirth).toLocaleDateString()}</td>
                  <td className="py-2">{p.phone ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
