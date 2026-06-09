"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  createTeamMember,
  setTeamMemberStatus,
} from "@/app/actions/dashboard";
import { ROLE_LABELS } from "@/lib/constants";
import { formatBRL, timeAgo } from "@/lib/format";
import { Download, Loader2, Star, UserPlus } from "lucide-react";

export type TeamMember = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  sector: string | null;
  rating: number;
  status: string;
  lastActivityAt: string | null;
  attendances: number;
  tips: number;
  avgTime: number;
};

function initials(name: string) {
  return name
    .split(" ")
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
}

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  ACTIVE: { label: "Ativo", cls: "bg-emerald-100 text-emerald-700" },
  PENDING: { label: "Pendente", cls: "bg-amber-100 text-amber-700" },
  INACTIVE: { label: "Inativo", cls: "bg-zinc-100 text-zinc-600" },
};

export function TeamList({
  team,
  summary,
}: {
  team: TeamMember[];
  summary: { total: number; active: number; pending: number; avgRating: number };
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [open, setOpen] = useState(false);

  const filtered = useMemo(() => {
    return team.filter((m) => {
      const q = search.toLowerCase();
      const matchQ =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q);
      const matchS = statusFilter === "ALL" || m.status === statusFilter;
      const matchR = roleFilter === "ALL" || m.role === roleFilter;
      return matchQ && matchS && matchR;
    });
  }, [team, search, statusFilter, roleFilter]);

  function changeStatus(id: string, status: string) {
    startTransition(async () => {
      const res = await setTeamMemberStatus(id, status);
      if (res.ok) toast.success(res.message ?? "Atualizado");
      else toast.error(res.message ?? "Erro");
      router.refresh();
    });
  }

  function onCreate(formData: FormData) {
    startTransition(async () => {
      const res = await createTeamMember(formData);
      if (res.ok) {
        toast.success(res.message ?? "Adicionado");
        setOpen(false);
        router.refresh();
      } else toast.error(res.message ?? "Erro");
    });
  }

  function exportCsv() {
    const header = "Nome,E-mail,Função,Setor,Status,Avaliação,Atendimentos,Gorjetas,Tempo médio (min)";
    const lines = filtered.map((m) =>
      [
        m.name,
        m.email,
        ROLE_LABELS[m.role] ?? m.role,
        m.sector ?? "",
        STATUS_BADGE[m.status]?.label ?? m.status,
        m.rating.toFixed(1),
        m.attendances,
        m.tips.toFixed(2),
        m.avgTime.toFixed(0),
      ].join(",")
    );
    const blob = new Blob([[header, ...lines].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "equipe.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Gestão de Equipe</h2>
          <p className="text-sm text-muted-foreground">
            Gerencie manobristas, supervisores e suas permissões.
          </p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <UserPlus className="mr-1 h-4 w-4" /> Adicionar membro
        </Button>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-2">
        <Input
          placeholder="Buscar por nome ou e-mail..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-xs"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-8 rounded-md border bg-background px-2 text-sm"
        >
          <option value="ALL">Todos status</option>
          <option value="ACTIVE">Ativos</option>
          <option value="PENDING">Pendentes</option>
          <option value="INACTIVE">Inativos</option>
        </select>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="h-8 rounded-md border bg-background px-2 text-sm"
        >
          <option value="ALL">Todas funções</option>
          <option value="MANOBRISTA">Manobrista</option>
          <option value="SUPERVISOR">Supervisor</option>
        </select>
        <Button variant="outline" size="sm" onClick={exportCsv}>
          <Download className="mr-1 h-4 w-4" /> Exportar
        </Button>
      </div>

      {/* Resumo */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold">{summary.total}</p>
            <p className="text-xs text-muted-foreground">Total de pessoas</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-emerald-600">
              {summary.active}
            </p>
            <p className="text-xs text-muted-foreground">Ativos</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-amber-600">
              {summary.pending}
            </p>
            <p className="text-xs text-muted-foreground">Pendentes</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold">{summary.avgRating.toFixed(1)}</p>
            <p className="text-xs text-muted-foreground">Nota média</p>
          </CardContent>
        </Card>
      </div>

      {/* Lista */}
      <div className="space-y-3">
        {filtered.map((m) => {
          const badge = STATUS_BADGE[m.status] ?? STATUS_BADGE.INACTIVE;
          return (
            <Card key={m.id}>
              <CardContent className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
                      {initials(m.name)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-semibold">{m.name}</p>
                        <Badge variant="secondary" className="text-[10px]">
                          {ROLE_LABELS[m.role] ?? m.role}
                        </Badge>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {m.email}
                        {m.phone ? ` · ${m.phone}` : ""}
                        {m.sector ? ` · ${m.sector}` : " · Não definido"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {m.status !== "ACTIVE" && (
                      <Button
                        size="sm"
                        disabled={pending}
                        onClick={() => changeStatus(m.id, "ACTIVE")}
                      >
                        {m.status === "PENDING" ? "Aprovar" : "Ativar"}
                      </Button>
                    )}
                    {m.status === "ACTIVE" && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={pending}
                        onClick={() => changeStatus(m.id, "INACTIVE")}
                      >
                        Desativar
                      </Button>
                    )}
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-3 border-t pt-3 text-center sm:grid-cols-5">
                  <div>
                    <p className="font-semibold">{m.attendances}</p>
                    <p className="text-[11px] text-muted-foreground">
                      Atendimentos
                    </p>
                  </div>
                  <div>
                    <p className="flex items-center justify-center gap-1 font-semibold">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      {m.rating > 0 ? m.rating.toFixed(1) : "—"}
                    </p>
                    <p className="text-[11px] text-muted-foreground">Avaliação</p>
                  </div>
                  <div>
                    <p className="font-semibold">{formatBRL(m.tips)}</p>
                    <p className="text-[11px] text-muted-foreground">Gorjetas</p>
                  </div>
                  <div>
                    <p className="font-semibold">
                      {m.avgTime > 0 ? `${m.avgTime.toFixed(0)}min` : "—"}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Tempo médio
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold">
                      {m.lastActivityAt ? timeAgo(m.lastActivityAt) : "—"}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Última atividade
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
        {filtered.length === 0 && (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Nenhum membro encontrado.
          </p>
        )}
      </div>

      {/* Dialog adicionar */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adicionar membro</DialogTitle>
            <DialogDescription>
              O membro entra como “Pendente” até ser aprovado.
            </DialogDescription>
          </DialogHeader>
          <form action={onCreate} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="t-name">Nome</Label>
                <Input id="t-name" name="name" required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="t-role">Função</Label>
                <select
                  id="t-role"
                  name="role"
                  className="h-8 w-full rounded-md border bg-background px-2 text-sm"
                >
                  <option value="MANOBRISTA">Manobrista</option>
                  <option value="SUPERVISOR">Supervisor</option>
                </select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="t-email">E-mail (login)</Label>
              <Input id="t-email" name="email" type="email" required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="t-phone">Celular</Label>
                <Input id="t-phone" name="phone" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="t-sector">Setor</Label>
                <Input id="t-sector" name="sector" placeholder="Setor A" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="t-pass">Senha</Label>
              <Input id="t-pass" name="password" placeholder="Padrão: 123456" />
            </div>
            <DialogFooter>
              <Button type="submit" className="w-full" disabled={pending}>
                {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Adicionar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
