"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { CallNumber } from "@/components/call-number";
import { PickupEta } from "@/components/pickup-eta";
import {
  advanceStatus,
  assignRequest,
  cancelRequest,
  resendLink,
} from "@/app/actions/requests";
import { STATUS_LABELS } from "@/lib/constants";
import { isUrgentRequest } from "@/lib/queue";
import { formatBRL, maskPhone, timeAgo } from "@/lib/format";
import {
  Car,
  Clock,
  Hand,
  KeyRound,
  MapPin,
  MessageSquare,
  Phone,
  UserCheck,
  X,
} from "lucide-react";

export type BoardRequest = {
  id: string;
  ticketCode: string;
  status: string;
  customerName: string | null;
  customerPhone: string;
  vehiclePlate: string;
  vehicleModel: string | null;
  vehicleColor: string | null;
  spot: string | null;
  basePrice: number;
  tipAmount: number;
  paymentStatus: string;
  checkedInAt: string;
  requestedAt?: string | null;
  pinCode?: string | null;
  assignedToId?: string | null;
  assignedToName?: string | null;
  valetName?: string | null;
  establishmentName?: string | null;
  callNumber?: number | null;
  etaMinutes?: number | null;
};

const STATUS_RANK: Record<string, number> = {
  REQUESTED: 0,
  RETRIEVING: 1,
  READY: 2,
  PARKED: 3,
};

function sortBoardRequests(requests: BoardRequest[]): BoardRequest[] {
  return [...requests].sort((a, b) => {
    const ra = STATUS_RANK[a.status] ?? 99;
    const rb = STATUS_RANK[b.status] ?? 99;
    if (ra !== rb) return ra - rb;
    if (a.status === "REQUESTED") {
      return (a.callNumber ?? 999) - (b.callNumber ?? 999);
    }
    return new Date(b.checkedInAt).getTime() - new Date(a.checkedInAt).getTime();
  });
}

export function isUrgent(r: BoardRequest): boolean {
  return isUrgentRequest({
    status: r.status,
    requestedAt: r.requestedAt,
  });
}

const NEXT_LABEL: Record<string, string> = {
  PARKED: "Iniciar busca",
  REQUESTED: "Iniciar busca",
  RETRIEVING: "Marcar pronto",
  READY: "Entregar",
};

export function OperationBoard({
  requests,
  showEstablishment = false,
  currentUserId,
  allowAssign = false,
}: {
  requests: BoardRequest[];
  showEstablishment?: boolean;
  currentUserId?: string;
  allowAssign?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);

  function run(
    id: string,
    fn: () => Promise<{ ok: boolean; message?: string }>
  ) {
    setBusyId(id);
    startTransition(async () => {
      const res = await fn();
      if (res.ok) toast.success(res.message ?? "Pronto!");
      else toast.error(res.message ?? "Erro");
      router.refresh();
      setBusyId(null);
    });
  }

  if (requests.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-16 text-center">
          <Car className="mb-3 h-10 w-10 text-muted-foreground/40" />
          <p className="font-medium">Nenhuma solicitação ativa</p>
          <p className="text-sm text-muted-foreground">
            Os veículos em operação aparecerão aqui.
          </p>
        </CardContent>
      </Card>
    );
  }

  const ordered = sortBoardRequests(requests);

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {ordered.map((r) => {
        const isBusy = pending && busyId === r.id;
        const urgent = isUrgent(r);
        const mine = !!currentUserId && r.assignedToId === currentUserId;
        const firstCall = r.status === "REQUESTED" && r.callNumber === 1;
        return (
          <Card
            key={r.id}
            className={
              urgent
                ? "overflow-hidden border-red-300"
                : firstCall
                  ? "overflow-hidden border-primary"
                  : "overflow-hidden"
            }
          >
            <CardContent className="space-y-3 p-4">
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-2">
                  {r.status === "REQUESTED" && r.callNumber != null && (
                    <CallNumber n={r.callNumber} size="md" />
                  )}
                  <div>
                    <p className="font-mono text-xs text-muted-foreground">
                      {r.ticketCode}
                      {r.pinCode ? ` · PIN ${r.pinCode}` : ""}
                    </p>
                    <p className="text-lg font-bold tracking-tight">
                      {r.vehiclePlate}
                    </p>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <StatusBadge status={r.status} />
                  {urgent && (
                    <Badge className="bg-red-600 text-white hover:bg-red-600">
                      URGENTE
                    </Badge>
                  )}
                </div>
              </div>

              <div className="space-y-1.5 text-sm">
                <p className="flex items-center gap-2 text-muted-foreground">
                  <Car className="h-3.5 w-3.5" />
                  {[r.vehicleModel, r.vehicleColor].filter(Boolean).join(" · ") ||
                    "Veículo"}
                </p>
                {r.spot && (
                  <p className="flex items-center gap-2 text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5" /> Vaga {r.spot}
                  </p>
                )}
                {r.customerPhone ? (
                  <p className="flex items-center gap-2 text-muted-foreground">
                    <Phone className="h-3.5 w-3.5" /> {maskPhone(r.customerPhone)}
                  </p>
                ) : (
                  <p className="flex items-center gap-2 text-amber-700">
                    <KeyRound className="h-3.5 w-3.5" /> Sem celular — retirada
                    com PIN
                  </p>
                )}
                <p className="flex items-center gap-2 text-muted-foreground">
                  <Clock className="h-3.5 w-3.5" /> Check-in {timeAgo(r.checkedInAt)}
                </p>
                {r.etaMinutes != null && (
                  <p className="flex items-center gap-2 text-muted-foreground">
                    <PickupEta minutes={r.etaMinutes} />
                    <span>para pegar</span>
                  </p>
                )}
                {r.assignedToName && (
                  <p className="flex items-center gap-2 text-muted-foreground">
                    <UserCheck className="h-3.5 w-3.5" />
                    {mine ? "Designado a você" : `Designado: ${r.assignedToName}`}
                  </p>
                )}
                {showEstablishment && r.establishmentName && (
                  <p className="text-xs text-muted-foreground">
                    {r.establishmentName}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between border-t pt-3 text-sm">
                <span className="text-muted-foreground">
                  {formatBRL(r.basePrice + r.tipAmount)}
                </span>
                <span
                  className={
                    r.paymentStatus === "PAID"
                      ? "text-xs font-medium text-emerald-600"
                      : "text-xs font-medium text-amber-600"
                  }
                >
                  {r.paymentStatus === "PAID" ? "Pago" : "A pagar"}
                </span>
              </div>

              <div className="flex gap-2">
                {NEXT_LABEL[r.status] && (
                  <Button
                    size="sm"
                    className="flex-1"
                    disabled={isBusy}
                    onClick={() => run(r.id, () => advanceStatus(r.id))}
                  >
                    {NEXT_LABEL[r.status]}
                  </Button>
                )}
                {allowAssign && !mine && !["READY"].includes(r.status) && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={isBusy}
                    title="Designar este carro para mim"
                    onClick={() => run(r.id, () => assignRequest(r.id))}
                  >
                    <Hand className="h-4 w-4" />
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  disabled={isBusy}
                  title="Reenviar link por SMS"
                  onClick={() => run(r.id, () => resendLink(r.id))}
                >
                  <MessageSquare className="h-4 w-4" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={isBusy}
                  title="Cancelar"
                  onClick={() => run(r.id, () => cancelRequest(r.id))}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

export { STATUS_LABELS };
