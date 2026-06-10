"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  generateSettlement,
  requestEarlySettlement,
  advanceSettlement,
} from "@/app/actions/settlements";
import { SETTLEMENT_STATUS_LABELS } from "@/lib/constants";
import { formatBRL, formatDateTime } from "@/lib/format";
import { CalendarClock, Landmark, Loader2, Zap } from "lucide-react";

export type SettlementRow = {
  id: string;
  establishmentName: string;
  periodStart: string;
  periodEnd: string;
  grossAmount: number;
  feeAmount: number;
  netAmount: number;
  requestCount: number;
  description: string | null;
  status: string;
  method: string | null;
  transactionId: string | null;
  requestedEarly: boolean;
  paidAt: string | null;
};

const STATUS_VARIANT: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-800 border-amber-200",
  PROCESSING: "bg-blue-100 text-blue-800 border-blue-200",
  PAID: "bg-emerald-100 text-emerald-800 border-emerald-200",
  FAILED: "bg-red-100 text-red-700 border-red-200",
};

export function SettlementsPanel({
  rows,
  pendingTotal,
  paidThisMonth,
  pendingBalanceNet,
  feePct,
  isMaster = false,
  establishmentId,
}: {
  rows: SettlementRow[];
  pendingTotal: number;
  paidThisMonth: number;
  pendingBalanceNet: number;
  feePct: number;
  isMaster?: boolean;
  establishmentId?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showEarly, setShowEarly] = useState(false);

  function run(
    key: string,
    fn: () => Promise<{ ok: boolean; message?: string }>
  ) {
    setBusyId(key);
    startTransition(async () => {
      const res = await fn();
      if (res.ok) toast.success(res.message ?? "Pronto!");
      else toast.error(res.message ?? "Erro");
      router.refresh();
      setBusyId(null);
    });
  }

  function onRequestEarly(formData: FormData) {
    setShowEarly(false);
    run("early", () => requestEarlySettlement(formData));
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">
              Saldo a liquidar (líquido)
            </p>
            <p className="text-2xl font-bold text-emerald-600">
              {formatBRL(pendingBalanceNet)}
            </p>
            <p className="text-xs text-muted-foreground">
              taxa da plataforma: {feePct}%
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Em processamento</p>
            <p className="text-2xl font-bold">{formatBRL(pendingTotal)}</p>
            <p className="text-xs text-muted-foreground">
              liquidações pendentes
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Pago este mês</p>
            <p className="text-2xl font-bold">{formatBRL(paidThisMonth)}</p>
            <p className="text-xs text-muted-foreground">
              liquidações concluídas
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="flex justify-end gap-2">
        {isMaster && establishmentId && (
          <Button
            variant="outline"
            disabled={pending}
            onClick={() =>
              run("generate", () => generateSettlement(establishmentId))
            }
          >
            <CalendarClock className="mr-1 h-4 w-4" /> Gerar liquidação do
            período
          </Button>
        )}
        {!isMaster && (
          <Button variant="outline" onClick={() => setShowEarly(true)}>
            <Zap className="mr-1 h-4 w-4" /> Solicitar liquidação antecipada
          </Button>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Landmark className="h-4 w-4 text-primary" /> Liquidações
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {rows.length === 0 && (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Nenhuma liquidação registrada.
            </p>
          )}
          {rows.map((s) => {
            const isBusy = pending && busyId === s.id;
            return (
              <div key={s.id} className="rounded-lg border p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">
                      {isMaster ? `${s.establishmentName} · ` : ""}
                      {formatDateTime(s.periodStart).slice(0, 10)} —{" "}
                      {formatDateTime(s.periodEnd).slice(0, 10)}
                      {s.requestedEarly && (
                        <Badge variant="outline" className="ml-2">
                          Antecipada
                        </Badge>
                      )}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {s.requestCount} atendimentos · bruto{" "}
                      {formatBRL(s.grossAmount)} · taxa {formatBRL(s.feeAmount)}
                    </p>
                    {s.description && (
                      <p className="text-xs text-muted-foreground">
                        {s.description}
                      </p>
                    )}
                    {s.status === "PAID" && (
                      <p className="text-xs text-emerald-600">
                        Pago via {s.method} em {formatDateTime(s.paidAt)} ·{" "}
                        {s.transactionId}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-lg font-bold">
                      {formatBRL(s.netAmount)}
                    </span>
                    <Badge variant="outline" className={STATUS_VARIANT[s.status]}>
                      {SETTLEMENT_STATUS_LABELS[s.status] ?? s.status}
                    </Badge>
                  </div>
                </div>
                {isMaster && ["PENDING", "PROCESSING"].includes(s.status) && (
                  <div className="mt-3 flex gap-2">
                    <Button
                      size="sm"
                      disabled={isBusy}
                      onClick={() => run(s.id, () => advanceSettlement(s.id))}
                    >
                      {isBusy && (
                        <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                      )}
                      {s.status === "PENDING" ? "Processar" : "Confirmar pagamento (PIX)"}
                    </Button>
                    {s.status === "PROCESSING" && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() =>
                          run(s.id, () =>
                            advanceSettlement(s.id, { method: "TED" })
                          )
                        }
                      >
                        Pagar via TED
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={isBusy}
                      onClick={() =>
                        run(s.id, () => advanceSettlement(s.id, { fail: true }))
                      }
                    >
                      Marcar falha
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Dialog open={showEarly} onOpenChange={setShowEarly}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Liquidação antecipada</DialogTitle>
            <DialogDescription>
              Antecipe o saldo pendente de {formatBRL(pendingBalanceNet)}{" "}
              (líquido). Processamento em 1 dia útil.
            </DialogDescription>
          </DialogHeader>
          <form action={onRequestEarly} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="early-desc">Motivo / descrição</Label>
              <Textarea
                id="early-desc"
                name="description"
                maxLength={500}
                rows={3}
              />
            </div>
            <DialogFooter>
              <Button type="submit" disabled={pending}>
                Solicitar antecipação
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
