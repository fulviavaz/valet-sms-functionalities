"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  createPriceRule,
  togglePriceRule,
  deletePriceRule,
  createSpecialDate,
  toggleSpecialDate,
  deleteSpecialDate,
  updatePlatformFee,
} from "@/app/actions/dashboard";
import { formatBRL } from "@/lib/format";
import { cn } from "@/lib/utils";
import { CalendarPlus, Loader2, Plus, Tag, Trash2 } from "lucide-react";

type Rule = {
  id: string;
  name: string;
  basePrice: number;
  multiplier: number;
  weekdays: string;
  startTime: string;
  endTime: string;
  active: boolean;
};
type Special = {
  id: string;
  name: string;
  date: string;
  multiplier: number;
  active: boolean;
};

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export function PricingConfig({
  platformFeePct,
  rules,
  specialDates,
}: {
  platformFeePct: number;
  rules: Rule[];
  specialDates: Special[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [showRule, setShowRule] = useState(false);
  const [days, setDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);

  function act(fn: () => Promise<{ ok: boolean; message?: string }>) {
    startTransition(async () => {
      const res = await fn();
      if (res.ok) toast.success(res.message ?? "Pronto");
      else toast.error(res.message ?? "Erro");
      router.refresh();
    });
  }

  function onCreateRule(formData: FormData) {
    formData.set("weekdays", days.join(","));
    startTransition(async () => {
      const res = await createPriceRule(formData);
      if (res.ok) {
        toast.success(res.message ?? "Criada");
        setShowRule(false);
        setDays([0, 1, 2, 3, 4, 5, 6]);
        router.refresh();
      } else toast.error(res.message ?? "Erro");
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Configuração de Preços</h2>
          <p className="text-sm text-muted-foreground">
            Regras de preços, horários especiais e calendário de exceções.
          </p>
        </div>
        <form action={(fd) => act(() => updatePlatformFee(fd))}>
          <div className="flex items-end gap-2">
            <div className="space-y-1">
              <Label htmlFor="fee" className="text-xs">
                Taxa da plataforma (%)
              </Label>
              <Input
                id="fee"
                name="platformFeePct"
                type="number"
                step="0.5"
                defaultValue={platformFeePct}
                className="h-8 w-24"
              />
            </div>
            <Button type="submit" size="sm" variant="outline" disabled={pending}>
              Salvar
            </Button>
          </div>
        </form>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Regras */}
        <Card className="lg:col-span-1">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <Tag className="h-4 w-4 text-primary" /> Regras de Preço
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {rules.map((r) => (
              <div
                key={r.id}
                className="rounded-lg border p-3"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">{r.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatBRL(r.basePrice)} · ×{r.multiplier} · {r.startTime}–
                      {r.endTime}
                    </p>
                  </div>
                  <Badge variant={r.active ? "default" : "outline"}>
                    {r.active ? "Ativo" : "Inativo"}
                  </Badge>
                </div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {r.weekdays.split(",").map((d) => (
                    <span
                      key={d}
                      className="rounded bg-accent px-1.5 py-0.5 text-[10px] font-medium text-primary"
                    >
                      {WEEKDAYS[Number(d)]}
                    </span>
                  ))}
                </div>
                <div className="mt-2 flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 flex-1 text-xs"
                    disabled={pending}
                    onClick={() => act(() => togglePriceRule(r.id))}
                  >
                    {r.active ? "Desativar" : "Ativar"}
                  </Button>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    className="h-7 w-7"
                    disabled={pending}
                    onClick={() => act(() => deletePriceRule(r.id))}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
            <Button
              variant="outline"
              className="w-full"
              onClick={() => setShowRule((s) => !s)}
            >
              <Plus className="mr-1 h-4 w-4" /> Nova Regra
            </Button>
          </CardContent>
        </Card>

        {/* Form nova regra / detalhes */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">
              {showRule ? "Nova regra de preço" : "Detalhes da regra"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {showRule ? (
              <form action={onCreateRule} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="r-name">Nome da Regra</Label>
                    <Input id="r-name" name="name" required />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="r-price">Preço Base (R$)</Label>
                    <Input
                      id="r-price"
                      name="basePrice"
                      type="number"
                      step="0.5"
                      required
                    />
                  </div>
                </div>
                <div>
                  <Label className="mb-2 block">Dias da Semana</Label>
                  <div className="flex flex-wrap gap-2">
                    {WEEKDAYS.map((d, idx) => {
                      const on = days.includes(idx);
                      return (
                        <button
                          key={d}
                          type="button"
                          onClick={() =>
                            setDays((prev) =>
                              prev.includes(idx)
                                ? prev.filter((x) => x !== idx)
                                : [...prev, idx]
                            )
                          }
                          className={cn(
                            "rounded-md border px-3 py-1.5 text-xs font-medium transition",
                            on
                              ? "border-primary bg-primary text-primary-foreground"
                              : "hover:border-primary"
                          )}
                        >
                          {d}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="r-mult">Multiplicador</Label>
                    <Input
                      id="r-mult"
                      name="multiplier"
                      type="number"
                      step="0.1"
                      defaultValue={1}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="r-start">Início</Label>
                    <Input
                      id="r-start"
                      name="startTime"
                      type="time"
                      defaultValue="00:00"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="r-end">Fim</Label>
                    <Input
                      id="r-end"
                      name="endTime"
                      type="time"
                      defaultValue="23:59"
                    />
                  </div>
                </div>
                <Button type="submit" disabled={pending}>
                  {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Criar regra
                </Button>
              </form>
            ) : (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Clique em “Nova Regra” para adicionar uma regra de preço com dias
                e horários específicos.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Datas especiais */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CalendarPlus className="h-4 w-4 text-primary" /> Datas Especiais
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-2">
            {specialDates.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between rounded-lg border p-3"
              >
                <div>
                  <p className="font-medium">{s.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(s.date).toLocaleDateString("pt-BR")} · ×
                    {s.multiplier}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant={s.active ? "default" : "outline"}
                    disabled={pending}
                    onClick={() => act(() => toggleSpecialDate(s.id))}
                  >
                    {s.active ? "Ativo" : "Inativo"}
                  </Button>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    className="h-8 w-8"
                    disabled={pending}
                    onClick={() => act(() => deleteSpecialDate(s.id))}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
          <form
            action={(fd) => act(() => createSpecialDate(fd))}
            className="flex flex-wrap items-end gap-3 border-t pt-3"
          >
            <div className="space-y-1.5">
              <Label htmlFor="s-name" className="text-xs">
                Nome
              </Label>
              <Input id="s-name" name="name" placeholder="Ex.: Carnaval" required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="s-date" className="text-xs">
                Data
              </Label>
              <Input id="s-date" name="date" type="date" required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="s-mult" className="text-xs">
                Multiplicador
              </Label>
              <Input
                id="s-mult"
                name="multiplier"
                type="number"
                step="0.1"
                defaultValue={1.5}
                className="w-28"
              />
            </div>
            <Button type="submit" variant="outline" disabled={pending}>
              <Plus className="mr-1 h-4 w-4" /> Adicionar
            </Button>
          </form>
          <p className="text-xs text-muted-foreground">
            Taxa da plataforma: {platformFeePct}% sobre o valor final é adicionada
            automaticamente. O cliente vê o preço final incluindo esta taxa.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
