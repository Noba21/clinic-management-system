import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/services/api";
import { toast } from "sonner";

export function BillingPage() {
  const { data, refetch } = useQuery({
    queryKey: ["invoices"],
    queryFn: async () => (await api.get("/billing/invoices", { params: { page: 1, pageSize: 50 } })).data,
  });

  async function createInvoice() {
    const patientId = (document.getElementById("inv-patient") as HTMLInputElement).value;
    if (!patientId) return toast.error("Patient ID required");
    try {
      await api.post("/billing/invoices", {
        patientId,
        lineItems: [{ description: "Consultation", quantity: 1, unitCents: 15000 }],
      });
      toast.success("Invoice created");
      refetch();
    } catch {
      toast.error("Failed");
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-2xl font-semibold">Billing</h1>
        <p className="text-sm text-muted-foreground">Invoices, payments, printable receipts.</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>New invoice</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 md:flex-row md:items-end">
          <div className="space-y-1 md:flex-1">
            <Label htmlFor="inv-patient">Patient ID</Label>
            <Input id="inv-patient" />
          </div>
          <Button onClick={createInvoice}>Create</Button>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Open invoices</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-muted-foreground">
              <tr>
                <th className="py-2">Number</th>
                <th className="py-2">Patient</th>
                <th className="py-2">Total</th>
                <th className="py-2">Status</th>
                <th className="py-2">Pay</th>
              </tr>
            </thead>
            <tbody>
              {data?.items?.map(
                (inv: {
                  id: string;
                  number: string;
                  status: string;
                  totalCents: number;
                  patient: { firstName: string; lastName: string };
                }) => (
                  <tr key={inv.id} className="border-t">
                    <td className="py-2 font-mono text-xs">{inv.number}</td>
                    <td className="py-2">
                      {inv.patient.lastName}, {inv.patient.firstName}
                    </td>
                    <td className="py-2">${(inv.totalCents / 100).toFixed(2)}</td>
                    <td className="py-2">{inv.status}</td>
                    <td className="py-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          try {
                            await api.post(`/billing/invoices/${inv.id}/payments`, {
                              amountCents: inv.totalCents,
                              method: "CARD",
                            });
                            toast.success("Payment recorded");
                            refetch();
                          } catch {
                            toast.error("Payment failed");
                          }
                        }}
                      >
                        Pay full
                      </Button>
                    </td>
                  </tr>
                )
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
