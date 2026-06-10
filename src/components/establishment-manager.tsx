"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  createEstablishment,
  toggleEstablishment,
} from "@/app/actions/manage";
import { ImpersonateButton } from "@/components/impersonate-button";
import { formatBRL } from "@/lib/format";
import { Building2, Eye, Loader2, Plus } from "lucide-react";

export type EstablishmentRow = {
  id: string;
  name: string;
  address: string | null;
  basePrice: number;
  active: boolean;
  valets: number;
  activeRequests: number;
  revenue: number;
};

export function EstablishmentManager({
  establishments,
}: {
  establishments: EstablishmentRow[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [showForm, setShowForm] = useState(false);

  function onCreate(formData: FormData) {
    startTransition(async () => {
      const res = await createEstablishment(formData);
      if (res.ok) {
        toast.success(res.message ?? "Criado");
        setShowForm(false);
        router.refresh();
      } else {
        toast.error(res.message ?? "Erro");
      }
    });
  }

  function onToggle(id: string) {
    startTransition(async () => {
      const res = await toggleEstablishment(id);
      if (res.ok) {
        toast.success(res.message ?? "Atualizado");
        router.refresh();
      } else {
        toast.error(res.message ?? "Erro");
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Estabelecimentos</h2>
        <Button onClick={() => setShowForm((s) => !s)} variant="outline">
          <Plus className="mr-1 h-4 w-4" /> Novo
        </Button>
      </div>

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Cadastrar estabelecimento</CardTitle>
          </CardHeader>
          <CardContent>
            <form action={onCreate} className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="e-name">Nome *</Label>
                <Input id="e-name" name="name" required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="e-cnpj">CNPJ</Label>
                <Input id="e-cnpj" name="cnpj" />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="e-address">Endereço</Label>
                <Input id="e-address" name="address" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="e-phone">Telefone</Label>
                <Input id="e-phone" name="phone" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="e-price">Preço base (R$)</Label>
                <Input
                  id="e-price"
                  name="basePrice"
                  type="number"
                  step="0.5"
                  defaultValue={30}
                />
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" disabled={pending}>
                  {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Criar estabelecimento
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {establishments.map((e) => (
          <Card key={e.id}>
            <CardContent className="space-y-3 p-5">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-primary">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-semibold">{e.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {e.address ?? "Sem endereço"}
                    </p>
                  </div>
                </div>
                <Badge variant={e.active ? "default" : "outline"}>
                  {e.active ? "Ativo" : "Inativo"}
                </Badge>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg bg-muted/50 p-2">
                  <p className="text-lg font-bold">{e.activeRequests}</p>
                  <p className="text-[11px] text-muted-foreground">em operação</p>
                </div>
                <div className="rounded-lg bg-muted/50 p-2">
                  <p className="text-lg font-bold">{e.valets}</p>
                  <p className="text-[11px] text-muted-foreground">manobristas</p>
                </div>
                <div className="rounded-lg bg-muted/50 p-2">
                  <p className="text-lg font-bold">{formatBRL(e.revenue)}</p>
                  <p className="text-[11px] text-muted-foreground">receita total</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                <span className="text-sm text-muted-foreground">
                  Valet: {formatBRL(e.basePrice)}
                </span>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`/master/${e.id}`}
                    className={buttonVariants({ variant: "outline", size: "sm" })}
                  >
                    <Eye className="mr-1 h-4 w-4" /> Detalhar
                  </Link>
                  <ImpersonateButton establishmentId={e.id} />
                  <Button
                    size="sm"
                    variant={e.active ? "outline" : "default"}
                    disabled={pending}
                    onClick={() => onToggle(e.id)}
                  >
                    {e.active ? "Desativar" : "Ativar"}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
