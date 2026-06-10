"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  updateEstablishmentGeneral,
  updateEstablishmentOperation,
  updateEstablishmentPayment,
  createEstablishmentUser,
  toggleEstablishmentUser,
} from "@/app/actions/config";
import { ROLE_LABELS } from "@/lib/constants";
import { Loader2, Plus, Save, UserRound } from "lucide-react";

export type OpeningHours = Record<
  string,
  { open: string; close: string; closed: boolean }
>;

export type EstablishmentConfigData = {
  id: string;
  name: string;
  cnpj: string | null;
  address: string | null;
  phone: string | null;
  maxActiveRequests: number;
  autoAccept: boolean;
  openingHours: OpeningHours | null;
  pixKeyType: string | null;
  pixKey: string | null;
  bankName: string | null;
  bankAgency: string | null;
  bankAccount: string | null;
  bankAccountType: string | null;
};

export type ConfigUserRow = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  active: boolean;
};

const WEEKDAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

const ASSIGNABLE_ROLES = [
  "ADMIN_ESTABELECIMENTO",
  "FINANCEIRO",
  "GERENTE",
  "SUPERVISOR",
  "MANOBRISTA",
  "ATENDENTE",
];

export function EstablishmentConfig({
  establishment,
  users,
}: {
  establishment: EstablishmentConfigData;
  users: ConfigUserRow[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [showNewUser, setShowNewUser] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  function submit(
    fn: (fd: FormData) => Promise<{ ok: boolean; message?: string }>,
    fd: FormData
  ) {
    fd.set("establishmentId", establishment.id);
    startTransition(async () => {
      const res = await fn(fd);
      if (res.ok) toast.success(res.message ?? "Salvo!");
      else toast.error(res.message ?? "Erro");
      router.refresh();
    });
  }

  function onCreateUser(fd: FormData) {
    fd.set("establishmentId", establishment.id);
    setShowNewUser(false);
    startTransition(async () => {
      const res = await createEstablishmentUser(fd);
      if (res.ok) {
        toast.success(res.message ?? "Usuário criado.", {
          description: res.tempPassword
            ? `Senha temporária: ${res.tempPassword}`
            : undefined,
          duration: 15000,
        });
      } else {
        toast.error(res.message ?? "Erro");
      }
      router.refresh();
    });
  }

  function onToggleUser(id: string) {
    setBusyId(id);
    startTransition(async () => {
      const res = await toggleEstablishmentUser(id);
      if (res.ok) toast.success(res.message ?? "Atualizado.");
      else toast.error(res.message ?? "Erro");
      router.refresh();
      setBusyId(null);
    });
  }

  const hours: OpeningHours = establishment.openingHours ?? {};

  return (
    <Tabs defaultValue="geral" className="space-y-4">
      <TabsList className="flex-wrap">
        <TabsTrigger value="geral">Geral</TabsTrigger>
        <TabsTrigger value="operacao">Operação</TabsTrigger>
        <TabsTrigger value="pagamento">Pagamento</TabsTrigger>
        <TabsTrigger value="usuarios">Usuários</TabsTrigger>
      </TabsList>

      {/* GERAL */}
      <TabsContent value="geral">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Dados do estabelecimento</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              action={(fd) => submit(updateEstablishmentGeneral, fd)}
              className="grid gap-3 sm:grid-cols-2"
            >
              <div className="space-y-1.5">
                <Label htmlFor="cfg-name">Nome *</Label>
                <Input
                  id="cfg-name"
                  name="name"
                  defaultValue={establishment.name}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cfg-cnpj">CNPJ</Label>
                <Input
                  id="cfg-cnpj"
                  name="cnpj"
                  defaultValue={establishment.cnpj ?? ""}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="cfg-address">Endereço</Label>
                <Input
                  id="cfg-address"
                  name="address"
                  defaultValue={establishment.address ?? ""}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cfg-phone">Telefone</Label>
                <Input
                  id="cfg-phone"
                  name="phone"
                  defaultValue={establishment.phone ?? ""}
                />
              </div>
              <div className="flex items-end sm:col-span-2">
                <Button type="submit" disabled={pending}>
                  {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  <Save className="mr-1 h-4 w-4" /> Salvar dados gerais
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </TabsContent>

      {/* OPERAÇÃO */}
      <TabsContent value="operacao">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Operação</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              action={(fd) => submit(updateEstablishmentOperation, fd)}
              className="space-y-5"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="cfg-max">
                    Máximo de solicitações ativas (1–100)
                  </Label>
                  <Input
                    id="cfg-max"
                    name="maxActiveRequests"
                    type="number"
                    min={1}
                    max={100}
                    defaultValue={establishment.maxActiveRequests}
                  />
                </div>
                <div className="flex items-center gap-3 pt-6">
                  <Switch
                    id="cfg-auto"
                    name="autoAccept"
                    defaultChecked={establishment.autoAccept}
                  />
                  <Label htmlFor="cfg-auto">
                    Aceitar solicitações automaticamente
                  </Label>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Horário de funcionamento</Label>
                <div className="space-y-2">
                  {WEEKDAYS.map((day, d) => {
                    const h = hours[String(d)] ?? {
                      open: "08:00",
                      close: "22:00",
                      closed: false,
                    };
                    return (
                      <div
                        key={d}
                        className="flex flex-wrap items-center gap-3 rounded-lg border p-2"
                      >
                        <span className="w-20 text-sm font-medium">{day}</span>
                        <Input
                          name={`open-${d}`}
                          type="time"
                          defaultValue={h.open}
                          className="w-28"
                        />
                        <span className="text-sm text-muted-foreground">às</span>
                        <Input
                          name={`close-${d}`}
                          type="time"
                          defaultValue={h.close}
                          className="w-28"
                        />
                        <label className="ml-auto flex items-center gap-2 text-sm text-muted-foreground">
                          <input
                            type="checkbox"
                            name={`closed-${d}`}
                            defaultChecked={h.closed}
                            className="h-4 w-4"
                          />
                          Fechado
                        </label>
                      </div>
                    );
                  })}
                </div>
              </div>

              <Button type="submit" disabled={pending}>
                {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                <Save className="mr-1 h-4 w-4" /> Salvar operação
              </Button>
            </form>
          </CardContent>
        </Card>
      </TabsContent>

      {/* PAGAMENTO */}
      <TabsContent value="pagamento">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Dados de recebimento (repasses e liquidações)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form
              action={(fd) => submit(updateEstablishmentPayment, fd)}
              className="grid gap-3 sm:grid-cols-2"
            >
              <div className="space-y-1.5">
                <Label>Tipo de chave PIX</Label>
                <Select
                  name="pixKeyType"
                  defaultValue={establishment.pixKeyType ?? undefined}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CPF">CPF</SelectItem>
                    <SelectItem value="CNPJ">CNPJ</SelectItem>
                    <SelectItem value="EMAIL">E-mail</SelectItem>
                    <SelectItem value="PHONE">Telefone</SelectItem>
                    <SelectItem value="RANDOM">Aleatória</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cfg-pix">Chave PIX</Label>
                <Input
                  id="cfg-pix"
                  name="pixKey"
                  defaultValue={establishment.pixKey ?? ""}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cfg-bank">Banco</Label>
                <Input
                  id="cfg-bank"
                  name="bankName"
                  defaultValue={establishment.bankName ?? ""}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="cfg-agency">Agência</Label>
                  <Input
                    id="cfg-agency"
                    name="bankAgency"
                    defaultValue={establishment.bankAgency ?? ""}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cfg-account">Conta</Label>
                  <Input
                    id="cfg-account"
                    name="bankAccount"
                    defaultValue={establishment.bankAccount ?? ""}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Tipo de conta</Label>
                <Select
                  name="bankAccountType"
                  defaultValue={establishment.bankAccountType ?? undefined}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CORRENTE">Corrente</SelectItem>
                    <SelectItem value="POUPANCA">Poupança</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-end sm:col-span-2">
                <Button type="submit" disabled={pending}>
                  {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  <Save className="mr-1 h-4 w-4" /> Salvar pagamento
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </TabsContent>

      {/* USUÁRIOS */}
      <TabsContent value="usuarios" className="space-y-4">
        <div className="flex justify-end">
          <Button variant="outline" onClick={() => setShowNewUser(true)}>
            <Plus className="mr-1 h-4 w-4" /> Novo usuário
          </Button>
        </div>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <UserRound className="h-4 w-4 text-primary" /> Usuários do
              estabelecimento
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {users.length === 0 && (
              <p className="py-4 text-center text-sm text-muted-foreground">
                Nenhum usuário cadastrado.
              </p>
            )}
            {users.map((u) => (
              <div
                key={u.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3"
              >
                <div>
                  <p className="font-medium">
                    {u.name}{" "}
                    <Badge variant="secondary" className="ml-1">
                      {ROLE_LABELS[u.role] ?? u.role}
                    </Badge>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {u.email}
                    {u.phone ? ` · ${u.phone}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={u.active ? "default" : "outline"}>
                    {u.active ? "Ativo" : "Inativo"}
                  </Badge>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={pending && busyId === u.id}
                    onClick={() => onToggleUser(u.id)}
                  >
                    {u.active ? "Desativar" : "Ativar"}
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Dialog open={showNewUser} onOpenChange={setShowNewUser}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Novo usuário</DialogTitle>
              <DialogDescription>
                Uma senha temporária será gerada e exibida após a criação.
              </DialogDescription>
            </DialogHeader>
            <form action={onCreateUser} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="nu-name">Nome *</Label>
                <Input id="nu-name" name="name" required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="nu-email">E-mail *</Label>
                <Input id="nu-email" name="email" type="email" required />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="nu-phone">Celular</Label>
                  <Input id="nu-phone" name="phone" />
                </div>
                <div className="space-y-1.5">
                  <Label>Cargo</Label>
                  <Select name="role" defaultValue="ATENDENTE">
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ASSIGNABLE_ROLES.map((r) => (
                        <SelectItem key={r} value={r}>
                          {ROLE_LABELS[r] ?? r}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter>
                <Button type="submit" disabled={pending}>
                  Criar usuário
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </TabsContent>
    </Tabs>
  );
}
