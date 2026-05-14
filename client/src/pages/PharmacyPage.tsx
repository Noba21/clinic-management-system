import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/services/api";
import { toast } from "sonner";

export function PharmacyPage() {
  const { data, refetch } = useQuery({
    queryKey: ["medicines"],
    queryFn: async () => (await api.get("/pharmacy/medicines", { params: { page: 1, pageSize: 100 } })).data,
  });
  const { data: alerts } = useQuery({
    queryKey: ["low-stock"],
    queryFn: async () => (await api.get("/pharmacy/alerts/low-stock")).data,
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold">Pharmacy</h1>
          <p className="text-sm text-muted-foreground">Inventory, sales, and safety stock.</p>
        </div>
        <Button variant="outline" onClick={() => refetch()}>
          Refresh
        </Button>
      </div>
      {!!alerts?.length && (
        <Card className="border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/40">
          <CardHeader>
            <CardTitle className="text-amber-900 dark:text-amber-100">Low stock</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-amber-900 dark:text-amber-50">
            {alerts.map((m: { id: string; name: string; stockQty: number }) => (
              <div key={m.id}>
                {m.name} — {m.stockQty} left
              </div>
            ))}
          </CardContent>
        </Card>
      )}
      <Card>
        <CardHeader>
          <CardTitle>Catalog</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-muted-foreground">
              <tr>
                <th className="py-2">SKU</th>
                <th className="py-2">Name</th>
                <th className="py-2">Stock</th>
                <th className="py-2">Sale</th>
              </tr>
            </thead>
            <tbody>
              {data?.items?.map((m: { id: string; sku: string; name: string; stockQty: number }) => (
                <tr key={m.id} className="border-t">
                  <td className="py-2 font-mono text-xs">{m.sku}</td>
                  <td className="py-2">{m.name}</td>
                  <td className="py-2">{m.stockQty}</td>
                  <td className="py-2">
                    <div className="flex gap-2">
                      <Input id={`qty-${m.id}`} className="h-8 w-16" defaultValue={1} type="number" min={1} />
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          const q = Number((document.getElementById(`qty-${m.id}`) as HTMLInputElement).value);
                          try {
                            await api.post("/pharmacy/sales", { medicineId: m.id, quantity: q });
                            toast.success("Sale recorded");
                            refetch();
                          } catch {
                            toast.error("Sale failed");
                          }
                        }}
                      >
                        Sell
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
