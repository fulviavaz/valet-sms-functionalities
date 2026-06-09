"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { createValet, toggleValet } from "@/app/actions/manage";
import { formatBRL } from "@/lib/format";
import { Loader2, UserPlus } from "lucide-react";

export type ValetPerf = {
  id: string;
  name: string;
  active: boolean;
  checkedIn: number;
  delivered: number;
  avgTime: number;
  tips: number;
};

export function ValetManager({ valets }: { valets: ValetPerf[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function onCreate(formData: FormData) {
    startTransition(async () => {
      const res = await createValet(formData);
      if (res.ok) {
        toast.success(res.message ?? "Manobrista criado");
        router.refresh();
      } else {
        toast.error(res.message ?? "Erro");
      }
    });
  }

  function onToggle(id: string) {
    startTransition(async () => {
      const res = await toggleValet(id);
      if (res.ok) {
        toast.success(res.message ?? "Atualizado");
        router.refresh();
      } else {
        toast.error(res.message ?? "Erro");
      }
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-1">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <UserPlus className="h-4 w-4 text-primary" /> Novo manobrista
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form action={onCreate} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="v-name">Nome</Label>
              <Input id="v-name" name="name" required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="v-email">E-mail (login)</Label>
              <Input id="v-email" name="email" type="email" required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="v-phone">Celular</Label>
              <Input id="v-phone" name="phone" placeholder="+55 11 99999-9999" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="v-pass">Senha</Label>
              <Input
                id="v-pass"
                name="password"
                placeholder="Padrão: 123456"
              />
            </div>
            <Button type="submit" disabled={pending} className="w-full">
              {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Cadastrar
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="text-base">
            Equipe & performance (hoje)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="divide-y">
            {valets.length === 0 && (
              <p className="py-6 text-sm text-muted-foreground">
                Nenhum manobrista cadastrado.
              </p>
            )}
            {valets.map((v) => (
              <div
                key={v.id}
                className="flex items-center justify-between gap-3 py-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="truncate font-medium">{v.name}</p>
                    {!v.active && (
                      <Badge variant="outline" className="text-muted-foreground">
                        inativo
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {v.checkedIn} check-ins · {v.delivered} entregas ·{" "}
                    {v.avgTime > 0 ? `${v.avgTime.toFixed(0)} min médio` : "—"} ·{" "}
                    {formatBRL(v.tips)} em gorjetas
                  </p>
                </div>
                <Button
                  size="sm"
                  variant={v.active ? "outline" : "default"}
                  disabled={pending}
                  onClick={() => onToggle(v.id)}
                >
                  {v.active ? "Desativar" : "Ativar"}
                </Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
