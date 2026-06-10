"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createTransferRequest } from "@/app/actions/transfers";
import { TRANSFER_STATUS_LABELS } from "@/lib/constants";
import { formatBRL, formatDateTime } from "@/lib/format";
import { Banknote, Loader2, Plus, Wallet } from "lucide-react";

export type TransferRow = {
  id: string;
  beneficiary: string;
  amount: number;
  status: string;
  pixKey: string | null;
  bankName: string | null;
  rejectionReason: string | null;
  createdAt: string;
  processedAt: string | null;
  requestedByName: string | null;
};

const STATUS_VARIANT: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-800 border-amber-200",
  APPROVED: "bg-blue-100 text-blue-800 border-blue-200",
  REJECTED: "bg-red-100 text-red-700 border-red-200",
  PAID: "bg-emerald-100 text-emerald-800 border-emerald-200",
};

const BANKS = [
  "Banco do Brasil",
  "Bradesco",
  "Caixa Econômica",
  "Itaú",
  "Santander",
  "Nubank",
  "Inter",
  "C6 Bank",
  "BTG Pactual",
  "Sicoob",
  "Sicredi",
  "Outro",
];

export function TransfersPanel({
  available,
  pendingTotal,
  paidThisMonth,
  rows,
  canRequest = true,
}: {
  available: number;
  pendingTotal: number;
  paidThisMonth: number;
  rows: TransferRow[];
  canRequest?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [showForm, setShowForm] = useState(false);

  function onSubmit(formData: FormData) {
    startTransition(async () => {
      const res = await createTransferRequest(formData);
      if (res.ok) {
        toast.success(res.message ?? "Repasse solicitado.");
        setShowForm(false);
        router.refresh();
      } else {
        toast.error(res.message ?? "Erro ao solicitar repasse.");
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Saldo disponível</p>
            <p className="text-2xl font-bold text-emerald-600">
              {formatBRL(available)}
            </p>
            <p className="text-xs text-muted-foreground">
              líquido, após taxa da plataforma
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Repasses pendentes</p>
            <p className="text-2xl font-bold">{formatBRL(pendingTotal)}</p>
            <p className="text-xs text-muted-foreground">em análise</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Pago este mês</p>
            <p className="text-2xl font-bold">{formatBRL(paidThisMonth)}</p>
            <p className="text-xs text-muted-foreground">repasses concluídos</p>
          </CardContent>
        </Card>
      </div>

      {canRequest && (
        <div className="flex justify-end">
          <Button onClick={() => setShowForm((s) => !s)} variant="outline">
            <Plus className="mr-1 h-4 w-4" /> Solicitar repasse
          </Button>
        </div>
      )}

      {showForm && canRequest && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Banknote className="h-4 w-4 text-primary" /> Nova solicitação de
              repasse
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form action={onSubmit} className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="t-beneficiary">Beneficiário *</Label>
                <Input id="t-beneficiary" name="beneficiary" required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="t-amount">Valor (R$) * — mínimo R$ 10,00</Label>
                <Input
                  id="t-amount"
                  name="amount"
                  type="number"
                  step="0.01"
                  min={10}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="t-pix">Chave PIX (opcional)</Label>
                <Input id="t-pix" name="pixKey" placeholder="CPF, e-mail..." />
              </div>
              <div className="space-y-1.5">
                <Label>Banco</Label>
                <Select name="bankName">
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione o banco" />
                  </SelectTrigger>
                  <SelectContent>
                    {BANKS.map((b) => (
                      <SelectItem key={b} value={b}>
                        {b}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="t-agency">Agência</Label>
                  <Input id="t-agency" name="bankAgency" placeholder="0001" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="t-account">Conta</Label>
                  <Input id="t-account" name="bankAccount" placeholder="12345-6" />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Tipo de conta</Label>
                <Select name="accountType" defaultValue="CORRENTE">
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CORRENTE">Corrente</SelectItem>
                    <SelectItem value="POUPANCA">Poupança</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="t-notes">Observações</Label>
                <Textarea id="t-notes" name="notes" maxLength={500} rows={2} />
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" disabled={pending}>
                  {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Solicitar repasse
                </Button>
                <p className="mt-2 text-xs text-muted-foreground">
                  Análise em até 2 dias úteis.
                </p>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Wallet className="h-4 w-4 text-primary" /> Histórico de repasses
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {rows.length === 0 && (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Nenhum repasse solicitado ainda.
            </p>
          )}
          {rows.map((r) => (
            <div
              key={r.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3"
            >
              <div>
                <p className="font-medium">{r.beneficiary}</p>
                <p className="text-xs text-muted-foreground">
                  {r.pixKey
                    ? `PIX: ${r.pixKey}`
                    : r.bankName ?? "Dados bancários"}{" "}
                  · {formatDateTime(r.createdAt)}
                  {r.requestedByName ? ` · por ${r.requestedByName}` : ""}
                </p>
                {r.status === "REJECTED" && r.rejectionReason && (
                  <p className="mt-1 text-xs text-red-600">
                    Motivo: {r.rejectionReason}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-3">
                <span className="font-semibold">{formatBRL(r.amount)}</span>
                <Badge variant="outline" className={STATUS_VARIANT[r.status]}>
                  {TRANSFER_STATUS_LABELS[r.status] ?? r.status}
                </Badge>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
