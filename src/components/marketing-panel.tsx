"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  createSmsTemplate,
  updateSmsTemplate,
  toggleSmsTemplate,
  deleteSmsTemplate,
  createCampaign,
  sendCampaign,
  cancelCampaign,
} from "@/app/actions/marketing";
import {
  CAMPAIGN_STATUS_LABELS,
  SMS_TEMPLATE_TYPES,
} from "@/lib/constants";
import { formatDateTime } from "@/lib/format";
import {
  Loader2,
  Megaphone,
  MessageSquareText,
  Plus,
  Send,
  Trash2,
  X,
} from "lucide-react";

export type TemplateRow = {
  id: string;
  type: string;
  name: string;
  message: string;
  active: boolean;
  isGlobal: boolean;
};

export type CampaignRow = {
  id: string;
  name: string;
  type: string;
  audience: string;
  message: string;
  status: string;
  scheduledAt: string | null;
  sentAt: string | null;
  sentCount: number;
  createdAt: string;
};

const CAMPAIGN_STATUS_VARIANT: Record<string, string> = {
  DRAFT: "bg-slate-100 text-slate-700 border-slate-200",
  SCHEDULED: "bg-blue-100 text-blue-800 border-blue-200",
  SENT: "bg-emerald-100 text-emerald-800 border-emerald-200",
  CANCELLED: "bg-red-100 text-red-700 border-red-200",
};

const AUDIENCE_LABELS: Record<string, string> = {
  ALL: "Todos os clientes",
  FREQUENT: "Clientes frequentes (30 dias)",
  INACTIVE: "Clientes inativos (+30 dias)",
};

const CAMPAIGN_TYPE_LABELS: Record<string, string> = {
  PROMOTION: "Promoção",
  ANNOUNCEMENT: "Anúncio",
  SURVEY: "Pesquisa",
};

export function MarketingPanel({
  templates,
  campaigns,
  establishmentId,
}: {
  templates: TemplateRow[];
  campaigns: CampaignRow[];
  establishmentId?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editing, setEditing] = useState<TemplateRow | null>(null);
  const [showNewTemplate, setShowNewTemplate] = useState(false);
  const [showNewCampaign, setShowNewCampaign] = useState(false);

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

  function withEstablishment(formData: FormData) {
    if (establishmentId) formData.set("establishmentId", establishmentId);
    return formData;
  }

  const sentCampaigns = campaigns.filter((c) => c.status === "SENT");

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Templates ativos</p>
            <p className="text-2xl font-bold">
              {templates.filter((t) => t.active).length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Campanhas enviadas</p>
            <p className="text-2xl font-bold">{sentCampaigns.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">SMS de campanha</p>
            <p className="text-2xl font-bold">
              {sentCampaigns.reduce((a, c) => a + c.sentCount, 0)}
            </p>
            <p className="text-xs text-muted-foreground">total enviado</p>
          </CardContent>
        </Card>
      </div>

      {/* Templates */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between text-base">
            <span className="flex items-center gap-2">
              <MessageSquareText className="h-4 w-4 text-primary" /> Templates
              de SMS
            </span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowNewTemplate(true)}
            >
              <Plus className="mr-1 h-4 w-4" /> Novo template
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Variáveis disponíveis:{" "}
            <code>{"{nome} {placa} {modelo} {ticket} {link}"}</code>
          </p>
          {templates.length === 0 && (
            <p className="py-4 text-center text-sm text-muted-foreground">
              Nenhum template. As mensagens padrão do sistema serão usadas.
            </p>
          )}
          {templates.map((t) => (
            <div
              key={t.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3"
            >
              <div className="min-w-0 flex-1">
                <p className="font-medium">
                  {t.name}{" "}
                  <Badge variant="secondary" className="ml-1">
                    {SMS_TEMPLATE_TYPES[t.type] ?? t.type}
                  </Badge>
                  {t.isGlobal && (
                    <Badge variant="outline" className="ml-1">
                      Global
                    </Badge>
                  )}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {t.message}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={t.active}
                  disabled={pending && busyId === t.id}
                  onCheckedChange={() =>
                    run(t.id, () => toggleSmsTemplate(t.id))
                  }
                />
                <Button size="sm" variant="outline" onClick={() => setEditing(t)}>
                  Editar
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={pending && busyId === t.id}
                  onClick={() => run(t.id, () => deleteSmsTemplate(t.id))}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Campanhas */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between text-base">
            <span className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-primary" /> Campanhas SMS
            </span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowNewCampaign(true)}
            >
              <Plus className="mr-1 h-4 w-4" /> Nova campanha
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {campaigns.length === 0 && (
            <p className="py-4 text-center text-sm text-muted-foreground">
              Nenhuma campanha criada.
            </p>
          )}
          {campaigns.map((c) => {
            const isBusy = pending && busyId === c.id;
            return (
              <div key={c.id} className="rounded-lg border p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">
                      {c.name}{" "}
                      <Badge variant="secondary" className="ml-1">
                        {CAMPAIGN_TYPE_LABELS[c.type] ?? c.type}
                      </Badge>
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {c.message}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {AUDIENCE_LABELS[c.audience] ?? c.audience}
                      {c.status === "SENT" &&
                        ` · ${c.sentCount} enviados em ${formatDateTime(c.sentAt)}`}
                      {c.status === "SCHEDULED" &&
                        c.scheduledAt &&
                        ` · agendada para ${formatDateTime(c.scheduledAt)}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant="outline"
                      className={CAMPAIGN_STATUS_VARIANT[c.status]}
                    >
                      {CAMPAIGN_STATUS_LABELS[c.status] ?? c.status}
                    </Badge>
                    {["DRAFT", "SCHEDULED"].includes(c.status) && (
                      <>
                        <Button
                          size="sm"
                          disabled={isBusy}
                          onClick={() => run(c.id, () => sendCampaign(c.id))}
                        >
                          {isBusy ? (
                            <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                          ) : (
                            <Send className="mr-1 h-4 w-4" />
                          )}
                          Enviar agora
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={isBusy}
                          onClick={() => run(c.id, () => cancelCampaign(c.id))}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Dialog: novo template */}
      <Dialog open={showNewTemplate} onOpenChange={setShowNewTemplate}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Novo template de SMS</DialogTitle>
            <DialogDescription>
              Use {"{nome}"}, {"{placa}"}, {"{modelo}"}, {"{ticket}"} e {"{link}"}{" "}
              como variáveis.
            </DialogDescription>
          </DialogHeader>
          <form
            action={(fd) => {
              setShowNewTemplate(false);
              run("new-template", () =>
                createSmsTemplate(withEstablishment(fd))
              );
            }}
            className="space-y-3"
          >
            <div className="space-y-1.5">
              <Label>Tipo</Label>
              <Select name="type" defaultValue="WELCOME">
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(SMS_TEMPLATE_TYPES).map(([k, v]) => (
                    <SelectItem key={k} value={k}>
                      {v}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tpl-name">Nome *</Label>
              <Input id="tpl-name" name="name" required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tpl-message">Mensagem *</Label>
              <Textarea id="tpl-message" name="message" rows={3} required />
            </div>
            <DialogFooter>
              <Button type="submit">Criar template</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog: editar template */}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar template</DialogTitle>
            <DialogDescription>
              {editing && (SMS_TEMPLATE_TYPES[editing.type] ?? editing.type)}
            </DialogDescription>
          </DialogHeader>
          {editing && (
            <form
              action={(fd) => {
                const id = editing.id;
                setEditing(null);
                run(id, () => updateSmsTemplate(id, fd));
              }}
              className="space-y-3"
            >
              <div className="space-y-1.5">
                <Label htmlFor="edit-name">Nome *</Label>
                <Input
                  id="edit-name"
                  name="name"
                  defaultValue={editing.name}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-message">Mensagem *</Label>
                <Textarea
                  id="edit-message"
                  name="message"
                  defaultValue={editing.message}
                  rows={3}
                  required
                />
              </div>
              <DialogFooter>
                <Button type="submit">Salvar</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog: nova campanha */}
      <Dialog open={showNewCampaign} onOpenChange={setShowNewCampaign}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nova campanha SMS</DialogTitle>
            <DialogDescription>
              A campanha será enviada para os telefones únicos dos clientes do
              público selecionado (máx. 100 por envio).
            </DialogDescription>
          </DialogHeader>
          <form
            action={(fd) => {
              setShowNewCampaign(false);
              run("new-campaign", () => createCampaign(withEstablishment(fd)));
            }}
            className="space-y-3"
          >
            <div className="space-y-1.5">
              <Label htmlFor="camp-name">Nome *</Label>
              <Input id="camp-name" name="name" required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Tipo</Label>
                <Select name="type" defaultValue="PROMOTION">
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(CAMPAIGN_TYPE_LABELS).map(([k, v]) => (
                      <SelectItem key={k} value={k}>
                        {v}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Público</Label>
                <Select name="audience" defaultValue="ALL">
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(AUDIENCE_LABELS).map(([k, v]) => (
                      <SelectItem key={k} value={k}>
                        {v}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="camp-message">Mensagem * (até 160 caracteres)</Label>
              <Textarea
                id="camp-message"
                name="message"
                rows={3}
                maxLength={160}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="camp-schedule">Agendar para (opcional)</Label>
              <Input
                id="camp-schedule"
                name="scheduledAt"
                type="datetime-local"
              />
            </div>
            <DialogFooter>
              <Button type="submit">Criar campanha</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
