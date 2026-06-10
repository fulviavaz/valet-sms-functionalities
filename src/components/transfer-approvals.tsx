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
  approveTransfer,
  rejectTransfer,
  markTransferPaid,
} from "@/app/actions/transfers";
import { TRANSFER_STATUS_LABELS } from "@/lib/constants";
import { formatBRL, formatDateTime } from "@/lib/format";
import { Banknote, Check, Loader2, X } from "lucide-react";

export type TransferApprovalRow = {
  id: string;
  establishmentName: string;
  beneficiary: string;
  amount: number;
  status: string;
  pixKey: string | null;
  bankName: string | null;
  bankAgency: string | null;
  bankAccount: string | null;
  accountType: string | null;
  notes: string | null;
  rejectionReason: string | null;
  createdAt: string;
  processedAt: string | null;
};

const STATUS_VARIANT: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-800 border-amber-200",
  APPROVED: "bg-blue-100 text-blue-800 border-blue-200",
  REJECTED: "bg-red-100 text-red-700 border-red-200",
  PAID: "bg-emerald-100 text-emerald-800 border-emerald-200",
};

export function TransferApprovals({ rows }: { rows: TransferApprovalRow[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<TransferApprovalRow | null>(null);
  const [reason, setReason] = useState("");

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

  function onReject() {
    if (!rejecting) return;
    const id = rejecting.id;
    const motivo = reason;
    setRejecting(null);
    setReason("");
    run(id, () => rejectTransfer(id, motivo));
  }

  const pendingRows = rows.filter((r) => r.status === "PENDING");
  const otherRows = rows.filter((r) => r.status !== "PENDING");

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Banknote className="h-4 w-4 text-primary" /> Repasses pendentes (
            {pendingRows.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {pendingRows.length === 0 && (
            <p className="py-4 text-center text-sm text-muted-foreground">
              Nenhum repasse aguardando aprovação.
            </p>
          )}
          {pendingRows.map((r) => {
            const isBusy = pending && busyId === r.id;
            return (
              <div key={r.id} className="rounded-lg border p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">
                      {r.establishmentName} → {r.beneficiary}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {r.pixKey
                        ? `PIX: ${r.pixKey}`
                        : `${r.bankName ?? "—"} · Ag ${r.bankAgency ?? "—"} · Cc ${r.bankAccount ?? "—"}`}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Solicitado em {formatDateTime(r.createdAt)}
                    </p>
                    {r.notes && (
                      <p className="mt-1 text-xs italic text-muted-foreground">
                        “{r.notes}”
                      </p>
                    )}
                  </div>
                  <span className="text-lg font-bold">{formatBRL(r.amount)}</span>
                </div>
                <div className="mt-3 flex gap-2">
                  <Button
                    size="sm"
                    disabled={isBusy}
                    onClick={() => run(r.id, () => approveTransfer(r.id))}
                  >
                    {isBusy ? (
                      <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                    ) : (
                      <Check className="mr-1 h-4 w-4" />
                    )}
                    Aprovar
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={isBusy}
                    onClick={() => setRejecting(r)}
                  >
                    <X className="mr-1 h-4 w-4" /> Rejeitar
                  </Button>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Histórico</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {otherRows.length === 0 && (
            <p className="py-4 text-center text-sm text-muted-foreground">
              Sem repasses processados.
            </p>
          )}
          {otherRows.map((r) => {
            const isBusy = pending && busyId === r.id;
            return (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3"
              >
                <div>
                  <p className="font-medium">
                    {r.establishmentName} → {r.beneficiary}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(r.processedAt ?? r.createdAt)}
                  </p>
                  {r.status === "REJECTED" && r.rejectionReason && (
                    <p className="mt-1 text-xs text-red-600">
                      Motivo: {r.rejectionReason}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{formatBRL(r.amount)}</span>
                  <Badge variant="outline" className={STATUS_VARIANT[r.status]}>
                    {TRANSFER_STATUS_LABELS[r.status] ?? r.status}
                  </Badge>
                  {r.status === "APPROVED" && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={isBusy}
                      onClick={() => run(r.id, () => markTransferPaid(r.id))}
                    >
                      Marcar como pago
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Dialog open={!!rejecting} onOpenChange={(o) => !o && setRejecting(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rejeitar repasse</DialogTitle>
            <DialogDescription>
              {rejecting &&
                `${rejecting.establishmentName} · ${formatBRL(rejecting.amount)}`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="reject-reason">Motivo da rejeição *</Label>
            <Textarea
              id="reject-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={500}
              rows={3}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejecting(null)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              disabled={!reason.trim()}
              onClick={onReject}
            >
              Rejeitar repasse
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
