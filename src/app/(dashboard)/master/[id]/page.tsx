import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { getOverviewStats, getRecentRequests } from "@/lib/data";
import { getTeam, getTeamSummary } from "@/lib/dashboard";
import {
  getPendingBalance,
  getTransfers,
  getSettlements,
  getMarketing,
} from "@/lib/finance";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatCard } from "@/components/stat-card";
import { RequestsTable } from "@/components/requests-table";
import { TeamList } from "@/components/team-list";
import { TransferApprovals } from "@/components/transfer-approvals";
import { SettlementsPanel } from "@/components/settlements-panel";
import { MarketingPanel } from "@/components/marketing-panel";
import {
  EstablishmentConfig,
  type OpeningHours,
} from "@/components/establishment-config";
import { ImpersonateButton } from "@/components/impersonate-button";
import { AutoRefresh } from "@/components/auto-refresh";
import { formatBRL } from "@/lib/format";
import { ArrowLeft, Car, Clock, DollarSign, Users } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function MasterEstablishmentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole(["ADMIN_MASTER"]);
  const { id } = await params;

  const establishment = await prisma.establishment.findUnique({
    where: { id },
  });
  if (!establishment) notFound();

  const scope = { establishmentId: id };
  const [
    stats,
    recent,
    team,
    transfers,
    settlements,
    balance,
    marketing,
    users,
  ] = await Promise.all([
    getOverviewStats(scope),
    getRecentRequests(scope, 50),
    getTeam(scope),
    getTransfers(id),
    getSettlements(id),
    getPendingBalance(id),
    getMarketing(id),
    prisma.user.findMany({
      where: { establishmentId: id },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        active: true,
      },
    }),
  ]);
  const summary = await getTeamSummary(team);

  return (
    <div className="space-y-6">
      <AutoRefresh seconds={15} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/master"
            title="Voltar"
            className={buttonVariants({ variant: "ghost", size: "icon" })}
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
              {establishment.name}
              <Badge variant={establishment.active ? "default" : "outline"}>
                {establishment.active ? "Ativo" : "Inativo"}
              </Badge>
            </h1>
            <p className="text-sm text-muted-foreground">
              {establishment.address ?? "Sem endereço"} · taxa{" "}
              {establishment.platformFeePct}%
            </p>
          </div>
        </div>
        <ImpersonateButton establishmentId={id} size="default" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Em operação" value={stats.activeCount} icon={Car} accent />
        <StatCard
          title="Atendimentos hoje"
          value={stats.todayRequests}
          icon={Users}
        />
        <StatCard
          title="Receita hoje"
          value={formatBRL(stats.revenueToday + stats.tipsToday)}
          icon={DollarSign}
        />
        <StatCard
          title="Tempo médio"
          value={
            stats.avgRetrieval > 0
              ? `${stats.avgRetrieval.toFixed(0)}min`
              : "—"
          }
          icon={Clock}
        />
      </div>

      <Tabs defaultValue="solicitacoes" className="space-y-4">
        <TabsList className="flex-wrap">
          <TabsTrigger value="solicitacoes">Solicitações</TabsTrigger>
          <TabsTrigger value="equipe">Equipe</TabsTrigger>
          <TabsTrigger value="repasses">
            Repasses
            {transfers.pendingCount > 0 ? ` (${transfers.pendingCount})` : ""}
          </TabsTrigger>
          <TabsTrigger value="liquidacoes">Liquidações</TabsTrigger>
          <TabsTrigger value="marketing">Marketing</TabsTrigger>
          <TabsTrigger value="config">Configurações</TabsTrigger>
        </TabsList>

        <TabsContent value="solicitacoes">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Últimas solicitações</CardTitle>
            </CardHeader>
            <CardContent>
              <RequestsTable rows={recent} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="equipe">
          <TeamList team={team} summary={summary} />
        </TabsContent>

        <TabsContent value="repasses">
          <TransferApprovals
            rows={transfers.rows.map((r) => ({
              id: r.id,
              establishmentName: r.establishment.name,
              beneficiary: r.beneficiary,
              amount: r.amount,
              status: r.status,
              pixKey: r.pixKey,
              bankName: r.bankName,
              bankAgency: r.bankAgency,
              bankAccount: r.bankAccount,
              accountType: r.accountType,
              notes: r.notes,
              rejectionReason: r.rejectionReason,
              createdAt: r.createdAt.toISOString(),
              processedAt: r.processedAt ? r.processedAt.toISOString() : null,
            }))}
          />
        </TabsContent>

        <TabsContent value="liquidacoes">
          <SettlementsPanel
            isMaster
            establishmentId={id}
            pendingTotal={settlements.pendingTotal}
            paidThisMonth={settlements.paidThisMonth}
            pendingBalanceNet={balance.net}
            feePct={balance.feePct}
            rows={settlements.rows.map((s) => ({
              id: s.id,
              establishmentName: s.establishment.name,
              periodStart: s.periodStart.toISOString(),
              periodEnd: s.periodEnd.toISOString(),
              grossAmount: s.grossAmount,
              feeAmount: s.feeAmount,
              netAmount: s.netAmount,
              requestCount: s.requestCount,
              description: s.description,
              status: s.status,
              method: s.method,
              transactionId: s.transactionId,
              requestedEarly: s.requestedEarly,
              paidAt: s.paidAt ? s.paidAt.toISOString() : null,
            }))}
          />
        </TabsContent>

        <TabsContent value="marketing">
          <MarketingPanel
            establishmentId={id}
            templates={marketing.templates.map((t) => ({
              id: t.id,
              type: t.type,
              name: t.name,
              message: t.message,
              active: t.active,
              isGlobal: !t.establishmentId,
            }))}
            campaigns={marketing.campaigns.map((c) => ({
              id: c.id,
              name: c.name,
              type: c.type,
              audience: c.audience,
              message: c.message,
              status: c.status,
              scheduledAt: c.scheduledAt ? c.scheduledAt.toISOString() : null,
              sentAt: c.sentAt ? c.sentAt.toISOString() : null,
              sentCount: c.sentCount,
              createdAt: c.createdAt.toISOString(),
            }))}
          />
        </TabsContent>

        <TabsContent value="config">
          <EstablishmentConfig
            establishment={{
              id: establishment.id,
              name: establishment.name,
              cnpj: establishment.cnpj,
              address: establishment.address,
              phone: establishment.phone,
              maxActiveRequests: establishment.maxActiveRequests,
              autoAccept: establishment.autoAccept,
              openingHours:
                (establishment.openingHours as OpeningHours | null) ?? null,
              pixKeyType: establishment.pixKeyType,
              pixKey: establishment.pixKey,
              bankName: establishment.bankName,
              bankAgency: establishment.bankAgency,
              bankAccount: establishment.bankAccount,
              bankAccountType: establishment.bankAccountType,
            }}
            users={users}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
