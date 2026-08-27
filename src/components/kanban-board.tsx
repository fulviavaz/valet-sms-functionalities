"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  advanceStatus,
  cancelRequest,
  resendLink,
} from "@/app/actions/requests";
import { markOfflinePayment } from "@/app/actions/dashboard";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PAYMENT_METHOD_LABELS, PaymentMethod } from "@/lib/constants";
import { formatBRL, formatTime, maskPhone, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import { CallNumber } from "@/components/call-number";
import { PickupEta } from "@/components/pickup-eta";
import { isUrgentRequest } from "@/lib/queue";
import {
  Heart,
  Link2,
  Loader2,
  MessageSquare,
  Store,
  X,
} from "lucide-react";

export type KanbanRequest = {
  id: string;
  ticketCode: string;
  status: string;
  channel: string;
  customerName: string | null;
  customerPhone: string;
  vehiclePlate: string;
  vehicleModel: string | null;
  vehicleColor: string | null;
  spot: string | null;
  basePrice: number;
  tipAmount: number;
  paymentStatus: string;
  offlinePayment: boolean;
  requestedAt: string | null;
  checkedInAt: string;
  valetName: string | null;
  callNumber: number | null;
  etaMinutes: number | null;
};

const COLUMNS = [
  { key: "REQUESTED", title: "Solicitado", tone: "bg-blue-50 border-blue-200" },
  { key: "RETRIEVING", title: "A caminho", tone: "bg-amber-50 border-amber-200" },
  { key: "READY", title: "Chegou", tone: "bg-emerald-50 border-emerald-200" },
];

const ACTION_LABEL: Record<string, string> = {
  REQUESTED: "Aceitar",
  RETRIEVING: "Marcar chegada",
  READY: "Finalizar",
};

export function KanbanBoard({ requests }: { requests: KanbanRequest[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);

  function run(id: string, fn: () => Promise<{ ok: boolean; message?: string }>) {
    setBusyId(id);
    startTransition(async () => {
      const res = await fn();
      if (res.ok) toast.success(res.message ?? "Pronto!");
      else toast.error(res.message ?? "Erro");
      router.refresh();
      setBusyId(null);
    });
  }

  const totals = {
    total: requests.length,
    waiting: requests.filter((r) => r.status === "REQUESTED").length,
    inProgress: requests.filter((r) => r.status === "RETRIEVING").length,
    ready: requests.filter((r) => r.status === "READY").length,
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-3">
        {COLUMNS.map((col) => {
          const items = requests
            .filter((r) => r.status === col.key)
            .sort((a, b) => {
              if (col.key !== "REQUESTED") return 0;
              return (a.callNumber ?? 999) - (b.callNumber ?? 999);
            });
          return (
            <div
              key={col.key}
              className={cn("rounded-xl border p-3", col.tone)}
            >
              <div className="mb-3 flex items-center justify-between px-1">
                <h3 className="text-sm font-semibold">{col.title}</h3>
                <span className="rounded-full bg-background px-2 py-0.5 text-xs font-medium">
                  {items.length}
                </span>
              </div>
              <div className="space-y-2">
                {items.length === 0 && (
                  <p className="px-1 py-4 text-center text-xs text-muted-foreground">
                    Vazio
                  </p>
                )}
                {items.map((r) => {
                  const isBusy = pending && busyId === r.id;
                  const time = r.requestedAt ?? r.checkedInAt;
                  const firstCall =
                    r.status === "REQUESTED" && r.callNumber === 1;
                  const urgent = isUrgentRequest(r);
                  return (
                    <div
                      key={r.id}
                      className={cn(
                        "rounded-lg border bg-background p-3 shadow-sm",
                        urgent && "border-red-300",
                        firstCall && !urgent && "border-primary"
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          {r.status === "REQUESTED" && r.callNumber != null && (
                            <CallNumber n={r.callNumber} size="sm" />
                          )}
                          <span className="font-mono text-xs text-muted-foreground">
                            {r.ticketCode}
                          </span>
                          <Badge
                            variant="outline"
                            className="gap-1 px-1.5 py-0 text-[10px]"
                          >
                            {r.channel === "LINK" ? (
                              <Link2 className="h-2.5 w-2.5" />
                            ) : (
                              <Store className="h-2.5 w-2.5" />
                            )}
                            {r.channel === "LINK" ? "Link" : "Balcão"}
                          </Badge>
                        </div>
                        <span className="text-[11px] text-muted-foreground">
                          {formatTime(time)}
                        </span>
                      </div>
                      {urgent && (
                        <Badge className="mt-1 bg-red-600 text-white hover:bg-red-600">
                          URGENTE
                        </Badge>
                      )}

                      <p className="mt-1 font-bold tracking-tight">
                        {r.vehiclePlate}
                      </p>
                      <p className="text-sm">{r.customerName ?? "Cliente"}</p>
                      <p className="text-xs text-muted-foreground">
                        {maskPhone(r.customerPhone)}
                        {r.spot ? ` · Vaga ${r.spot}` : ""}
                      </p>

                      <div className="mt-2 flex items-center justify-between border-t pt-2">
                        <span
                          className={cn(
                            "text-[11px] font-medium",
                            r.paymentStatus === "PAID"
                              ? "text-emerald-600"
                              : "text-amber-600"
                          )}
                        >
                          {r.paymentStatus === "PAID" ? "Pago" : "Não pago"}
                        </span>
                        <div className="text-right">
                          <span className="text-sm font-semibold">
                            {formatBRL(r.basePrice)}
                          </span>
                          {r.tipAmount > 0 && (
                            <span className="ml-1 inline-flex items-center gap-0.5 text-[11px] text-pink-600">
                              <Heart className="h-2.5 w-2.5 fill-pink-600" />+
                              {r.tipAmount}
                            </span>
                          )}
                        </div>
                      </div>

                      <p className="mt-1 flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>Tempo decorrido: {timeAgo(time).replace("há ", "")}</span>
                        <PickupEta minutes={r.etaMinutes} />
                      </p>

                      <div className="mt-2 flex items-center gap-1.5">
                        <Button
                          size="sm"
                          className="h-7 flex-1 text-xs"
                          disabled={isBusy}
                          onClick={() => run(r.id, () => advanceStatus(r.id))}
                        >
                          {isBusy && (
                            <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                          )}
                          {ACTION_LABEL[r.status]}
                        </Button>
                        {r.paymentStatus !== "PAID" && (
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              render={
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 text-xs"
                                  disabled={isBusy}
                                >
                                  Pagar
                                </Button>
                              }
                            />
                            <DropdownMenuContent align="end">
                              <DropdownMenuLabel>
                                Pagamento no balcão
                              </DropdownMenuLabel>
                              {Object.values(PaymentMethod).map((m) => (
                                <DropdownMenuItem
                                  key={m}
                                  onClick={() =>
                                    run(r.id, () => markOfflinePayment(r.id, m))
                                  }
                                >
                                  {PAYMENT_METHOD_LABELS[m]}
                                </DropdownMenuItem>
                              ))}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          className="h-7 w-7"
                          title="Reenviar link"
                          disabled={isBusy}
                          onClick={() => run(r.id, () => resendLink(r.id))}
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          className="h-7 w-7"
                          title="Cancelar"
                          disabled={isBusy}
                          onClick={() => run(r.id, () => cancelRequest(r.id))}
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-4 gap-3 rounded-xl border bg-card p-4 text-center">
        <div>
          <p className="text-2xl font-bold">{totals.total}</p>
          <p className="text-xs text-muted-foreground">Total</p>
        </div>
        <div>
          <p className="text-2xl font-bold text-blue-600">{totals.waiting}</p>
          <p className="text-xs text-muted-foreground">Aguardando</p>
        </div>
        <div>
          <p className="text-2xl font-bold text-amber-600">
            {totals.inProgress}
          </p>
          <p className="text-xs text-muted-foreground">Em andamento</p>
        </div>
        <div>
          <p className="text-2xl font-bold text-emerald-600">{totals.ready}</p>
          <p className="text-xs text-muted-foreground">Prontos</p>
        </div>
      </div>
    </div>
  );
}
