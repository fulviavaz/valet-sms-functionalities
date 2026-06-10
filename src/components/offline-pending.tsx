"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { StatusBadge } from "@/components/status-badge";
import { markOfflinePayment } from "@/app/actions/dashboard";
import { PAYMENT_METHOD_LABELS, PaymentMethod } from "@/lib/constants";
import { formatBRL, maskPhone, timeAgo } from "@/lib/format";
import { Loader2, Wallet } from "lucide-react";

export type PendingPaymentRow = {
  id: string;
  ticketCode: string;
  vehiclePlate: string;
  customerName: string | null;
  customerPhone: string;
  status: string;
  basePrice: number;
  tipAmount: number;
  checkedInAt: string;
};

export function OfflinePending({ rows }: { rows: PendingPaymentRow[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);

  function pay(id: string, method: string) {
    setBusyId(id);
    startTransition(async () => {
      const res = await markOfflinePayment(id, method);
      if (res.ok) toast.success(res.message ?? "Pagamento registrado.");
      else toast.error(res.message ?? "Erro");
      router.refresh();
      setBusyId(null);
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          Pagamentos pendentes
          {rows.length > 0 ? ` (${rows.length})` : ""}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Nenhum pagamento pendente.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="py-2 font-medium">Ticket</th>
                  <th className="py-2 font-medium">Veículo</th>
                  <th className="py-2 font-medium">Cliente</th>
                  <th className="py-2 font-medium">Status</th>
                  <th className="py-2 font-medium">Check-in</th>
                  <th className="py-2 text-right font-medium">Valor</th>
                  <th className="py-2 text-right font-medium">Ação</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const isBusy = pending && busyId === r.id;
                  return (
                    <tr key={r.id} className="border-b last:border-0">
                      <td className="py-2 font-mono text-xs">{r.ticketCode}</td>
                      <td className="py-2 font-medium">{r.vehiclePlate}</td>
                      <td className="py-2">
                        {r.customerName ?? maskPhone(r.customerPhone)}
                      </td>
                      <td className="py-2">
                        <StatusBadge status={r.status} />
                      </td>
                      <td className="py-2 text-muted-foreground">
                        {timeAgo(r.checkedInAt)}
                      </td>
                      <td className="py-2 text-right font-medium">
                        {formatBRL(r.basePrice + r.tipAmount)}
                      </td>
                      <td className="py-2 text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            render={
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs"
                                disabled={isBusy}
                              >
                                {isBusy ? (
                                  <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                                ) : (
                                  <Wallet className="mr-1 h-3 w-3" />
                                )}
                                Marcar pago
                              </Button>
                            }
                          />
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel>
                              Método de pagamento
                            </DropdownMenuLabel>
                            {Object.values(PaymentMethod).map((m) => (
                              <DropdownMenuItem
                                key={m}
                                onClick={() => pay(r.id, m)}
                              >
                                {PAYMENT_METHOD_LABELS[m]}
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
