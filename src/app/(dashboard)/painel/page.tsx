import { requireRole } from "@/lib/session";
import {
  getDashboardStats,
  getHourlyRequests,
  getWeeklyRevenue,
  getChannelBreakdown,
  getQualityMetrics,
  getTeam,
  getTeamSummary,
  getKanban,
  getOfflinePayments,
  getPricing,
} from "@/lib/dashboard";
import { getRecentRequests, getRevenueByDay } from "@/lib/data";
import { getPendingBalance, getTransfers, getMarketing } from "@/lib/finance";
import { hasPermission, Permission } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendStatCard } from "@/components/trend-stat-card";
import { HourlyChart, WeeklyChart } from "@/components/charts";
import { RevenueChart } from "@/components/revenue-chart";
import { KanbanBoard } from "@/components/kanban-board";
import { TeamList } from "@/components/team-list";
import { PricingConfig } from "@/components/pricing-config";
import { RequestsTable } from "@/components/requests-table";
import { OfflinePending } from "@/components/offline-pending";
import { CheckinDialog } from "@/components/checkin-dialog";
import { AutoRefresh } from "@/components/auto-refresh";
import { TransfersPanel } from "@/components/transfers-panel";
import { MarketingPanel } from "@/components/marketing-panel";
import {
  EstablishmentConfig,
  type OpeningHours,
} from "@/components/establishment-config";
import { Progress } from "@/components/ui/progress";
import { formatBRL, formatDateTime, maskPhone } from "@/lib/format";
import { PAYMENT_METHOD_LABELS } from "@/lib/constants";
import {
  Activity,
  BarChart3,
  Clock,
  DollarSign,
  HandCoins,
  Link2,
  Store,
  Wallet,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function PainelPage() {
  const session = await requireRole([
    "ADMIN_ESTABELECIMENTO",
    "GERENTE",
    "ATENDENTE",
    "ADMIN_MASTER",
  ]);
  const scope = { establishmentId: session.establishmentId };
  const can = (p: Permission) => hasPermission(session.role, p);

  const [
    stats,
    hourly,
    weekly,
    channels,
    quality,
    team,
    kanban,
    offline,
    pricing,
    recent,
    revenue14,
  ] = await Promise.all([
    getDashboardStats(scope),
    getHourlyRequests(scope),
    getWeeklyRevenue(scope),
    getChannelBreakdown(scope),
    getQualityMetrics(scope),
    getTeam(scope),
    getKanban(scope),
    getOfflinePayments(scope),
    getPricing(scope),
    getRecentRequests(scope, 50),
    getRevenueByDay(scope, 14),
  ]);
  const summary = await getTeamSummary(team);

  // Estabelecimento resolvido (para master sem vínculo, usa o do pricing)
  const estId = session.establishmentId ?? pricing?.establishment?.id ?? null;

  const [balance, transfers, marketing, configUsers] = await Promise.all([
    estId && can(Permission.VIEW_TRANSFERS) ? getPendingBalance(estId) : null,
    estId && can(Permission.VIEW_TRANSFERS) ? getTransfers(estId) : null,
    estId && can(Permission.MANAGE_ESTABLISHMENT) ? getMarketing(estId) : null,
    estId && can(Permission.MANAGE_ESTABLISHMENT)
      ? prisma.user.findMany({
          where: { establishmentId: estId },
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            role: true,
            active: true,
          },
        })
      : null,
  ]);
  const topPerformers = [...team]
    .filter((t) => t.attendances > 0)
    .sort((a, b) => b.attendances - a.attendances)
    .slice(0, 3);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            {pricing?.establishment?.name ?? "Todos os estabelecimentos"} ·{" "}
            {pricing?.establishment?.address ?? "São Paulo"}
          </p>
        </div>
        <CheckinDialog />
      </div>

      <Tabs defaultValue="visao" className="space-y-5">
        <TabsList className="flex-wrap">
          {can(Permission.VIEW_OVERVIEW) && (
            <TabsTrigger value="visao">Visão Geral</TabsTrigger>
          )}
          {can(Permission.VIEW_REQUESTS) && (
            <TabsTrigger value="solicitacoes">Solicitações</TabsTrigger>
          )}
          {can(Permission.VIEW_OFFLINE) && (
            <TabsTrigger value="offline">Pagamentos Offline</TabsTrigger>
          )}
          {can(Permission.VIEW_TRANSFERS) && (
            <TabsTrigger value="repasses">Repasses</TabsTrigger>
          )}
          {can(Permission.VIEW_PRICING) && (
            <TabsTrigger value="precos">Preços</TabsTrigger>
          )}
          {can(Permission.VIEW_TEAM) && (
            <TabsTrigger value="equipe">Equipe</TabsTrigger>
          )}
          {can(Permission.VIEW_REPORTS) && (
            <TabsTrigger value="relatorios">Relatórios</TabsTrigger>
          )}
          {can(Permission.MANAGE_ESTABLISHMENT) && (
            <TabsTrigger value="marketing">Marketing</TabsTrigger>
          )}
          {can(Permission.MANAGE_ESTABLISHMENT) && (
            <TabsTrigger value="config">Configurações</TabsTrigger>
          )}
        </TabsList>

        {/* VISÃO GERAL */}
        <TabsContent value="visao" className="space-y-5">
          <AutoRefresh seconds={12} />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <TrendStatCard
              title="Solicitações Ativas"
              value={String(stats.active.total)}
              icon={Activity}
              hint={`${stats.active.waiting} aguardando, ${stats.active.inService} em atendimento`}
            />
            <TrendStatCard
              title="Receita do Dia"
              value={formatBRL(stats.revenue.today)}
              icon={DollarSign}
              change={stats.revenue.change}
              hint={`Ticket médio ${formatBRL(stats.revenue.ticketMedio)}`}
            />
            <TrendStatCard
              title="Pagamentos Offline"
              value={formatBRL(stats.offline.today)}
              icon={Wallet}
              hint={`${stats.offline.count} pagamentos manuais`}
            />
            <TrendStatCard
              title="Tempo Médio"
              value={`${stats.avgTime.minutes.toFixed(0)}min`}
              icon={Clock}
              change={stats.avgTime.change}
              changeLabel="vs semana passada"
              invertColors
              hint="solicitação → pronto"
            />
            <TrendStatCard
              title="Gorjetas"
              value={formatBRL(stats.tips.today)}
              icon={HandCoins}
              change={stats.tips.change}
              hint={`${stats.tips.pct.toFixed(0)}% deram gorjeta`}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Solicitações por Hora</CardTitle>
              </CardHeader>
              <CardContent>
                <HourlyChart data={hourly} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Receita Semanal</CardTitle>
              </CardHeader>
              <CardContent>
                <WeeklyChart data={weekly} />
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Canais de Atendimento</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2">
                      <Link2 className="h-4 w-4 text-primary" /> Link SMS
                    </span>
                    <span className="font-semibold">
                      {channels.linkPct.toFixed(0)}%
                    </span>
                  </div>
                  <Progress value={channels.linkPct} />
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2">
                      <Store className="h-4 w-4 text-muted-foreground" /> Balcão
                    </span>
                    <span className="font-semibold">
                      {channels.balcaoPct.toFixed(0)}%
                    </span>
                  </div>
                  <Progress value={channels.balcaoPct} />
                </div>
                <p className="text-xs text-muted-foreground">
                  {channels.link + channels.balcao} atendimentos hoje
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Performance da Equipe</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {topPerformers.length === 0 && (
                  <p className="text-sm text-muted-foreground">Sem dados ainda.</p>
                )}
                {topPerformers.map((p, i) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between text-sm"
                  >
                    <span className="font-medium">{p.name}</span>
                    <span className="flex items-center gap-2 text-muted-foreground">
                      {p.attendances} atendimentos
                      <span
                        className={
                          i === 0
                            ? "rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary"
                            : "rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold"
                        }
                      >
                        {i === 0 ? "Líder" : "Boa"}
                      </span>
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Métricas de Qualidade</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">
                    Tempo médio resposta
                  </span>
                  <span className="font-semibold text-emerald-600">
                    {quality.avgResponse.toFixed(1)}min
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">
                    % Links não utilizados
                  </span>
                  <span className="font-semibold text-amber-600">
                    {quality.unusedPct.toFixed(0)}%
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">
                    Disputas/Reclamações
                  </span>
                  <span className="font-semibold">{quality.disputes}</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* SOLICITAÇÕES (Kanban) */}
        <TabsContent value="solicitacoes" className="space-y-4">
          <AutoRefresh seconds={8} />
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Solicitações ativas</h2>
            <CheckinDialog />
          </div>
          <KanbanBoard requests={kanban} />
        </TabsContent>

        {/* PAGAMENTOS OFFLINE */}
        <TabsContent value="offline" className="space-y-4">
          <AutoRefresh seconds={15} />
          <div className="grid gap-4 sm:grid-cols-3">
            <TrendStatCard
              title="Recebido no balcão (hoje)"
              value={formatBRL(offline.todayTotal)}
              icon={Wallet}
              hint={`${offline.todayCount} pagamentos manuais`}
            />
            <TrendStatCard
              title="Pagamentos pendentes"
              value={String(offline.pendingRows.length)}
              icon={Clock}
              hint="aguardando pagamento"
            />
            <TrendStatCard
              title="Total de transações offline"
              value={String(offline.rows.length)}
              icon={Store}
              hint="histórico recente"
            />
          </div>

          <OfflinePending
            rows={offline.pendingRows.map((r) => ({
              id: r.id,
              ticketCode: r.ticketCode,
              vehiclePlate: r.vehiclePlate,
              customerName: r.customerName,
              customerPhone: r.customerPhone,
              status: r.status,
              basePrice: r.basePrice,
              tipAmount: r.tipAmount,
              checkedInAt: r.checkedInAt.toISOString(),
            }))}
          />
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Pagamentos manuais / balcão
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-muted-foreground">
                      <th className="py-2 font-medium">Ticket</th>
                      <th className="py-2 font-medium">Veículo</th>
                      <th className="py-2 font-medium">Cliente</th>
                      <th className="py-2 font-medium">Manobrista</th>
                      <th className="py-2 font-medium">Método</th>
                      <th className="py-2 font-medium">Quando</th>
                      <th className="py-2 text-right font-medium">Valor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {offline.rows.length === 0 && (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-muted-foreground">
                          Nenhum pagamento offline registrado.
                        </td>
                      </tr>
                    )}
                    {offline.rows.map((r) => (
                      <tr key={r.id} className="border-b last:border-0">
                        <td className="py-2 font-mono text-xs">{r.ticketCode}</td>
                        <td className="py-2">{r.vehiclePlate}</td>
                        <td className="py-2">{maskPhone(r.customerPhone)}</td>
                        <td className="py-2">{r.retrievedBy?.name ?? "—"}</td>
                        <td className="py-2">
                          {PAYMENT_METHOD_LABELS[r.paymentMethod ?? ""] ?? "—"}
                        </td>
                        <td className="py-2">{formatDateTime(r.deliveredAt)}</td>
                        <td className="py-2 text-right font-medium">
                          {formatBRL(r.basePrice + r.tipAmount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* PREÇOS */}
        <TabsContent value="precos">
          {pricing && (
            <PricingConfig
              platformFeePct={pricing.establishment?.platformFeePct ?? 10}
              rules={pricing.rules}
              specialDates={pricing.specialDates.map((s) => ({
                id: s.id,
                name: s.name,
                date: s.date.toISOString(),
                multiplier: s.multiplier,
                active: s.active,
              }))}
            />
          )}
        </TabsContent>

        {/* EQUIPE */}
        <TabsContent value="equipe">
          <TeamList team={team} summary={summary} />
        </TabsContent>

        {/* RELATÓRIOS */}
        <TabsContent value="relatorios" className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <TrendStatCard
              title="Receita hoje"
              value={formatBRL(stats.revenue.today)}
              icon={DollarSign}
              change={stats.revenue.change}
            />
            <TrendStatCard
              title="Gorjetas hoje"
              value={formatBRL(stats.tips.today)}
              icon={HandCoins}
              change={stats.tips.change}
            />
            <TrendStatCard
              title="Ticket médio"
              value={formatBRL(stats.revenue.ticketMedio)}
              icon={BarChart3}
              hint="por atendimento"
            />
            <TrendStatCard
              title="Tempo médio"
              value={`${stats.avgTime.minutes.toFixed(0)}min`}
              icon={Clock}
              change={stats.avgTime.change}
              changeLabel="vs semana passada"
              invertColors
            />
          </div>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Receita e gorjetas (14 dias)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <RevenueChart data={revenue14} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Últimas solicitações</CardTitle>
            </CardHeader>
            <CardContent>
              <RequestsTable
                rows={recent}
                showEstablishment={!session.establishmentId}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* REPASSES */}
        {balance && transfers && (
          <TabsContent value="repasses">
            <TransfersPanel
              available={balance.available}
              pendingTotal={transfers.pendingTotal}
              paidThisMonth={transfers.paidThisMonth}
              rows={transfers.rows.map((r) => ({
                id: r.id,
                beneficiary: r.beneficiary,
                amount: r.amount,
                status: r.status,
                pixKey: r.pixKey,
                bankName: r.bankName,
                rejectionReason: r.rejectionReason,
                createdAt: r.createdAt.toISOString(),
                processedAt: r.processedAt ? r.processedAt.toISOString() : null,
                requestedByName: r.requestedBy?.name ?? null,
              }))}
            />
          </TabsContent>
        )}

        {/* MARKETING */}
        {marketing && estId && (
          <TabsContent value="marketing">
            <MarketingPanel
              establishmentId={estId}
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
        )}

        {/* CONFIGURAÇÕES */}
        {configUsers && pricing?.establishment && (
          <TabsContent value="config">
            <EstablishmentConfig
              establishment={{
                id: pricing.establishment.id,
                name: pricing.establishment.name,
                cnpj: pricing.establishment.cnpj,
                address: pricing.establishment.address,
                phone: pricing.establishment.phone,
                maxActiveRequests: pricing.establishment.maxActiveRequests,
                autoAccept: pricing.establishment.autoAccept,
                openingHours:
                  (pricing.establishment.openingHours as OpeningHours | null) ??
                  null,
                pixKeyType: pricing.establishment.pixKeyType,
                pixKey: pricing.establishment.pixKey,
                bankName: pricing.establishment.bankName,
                bankAgency: pricing.establishment.bankAgency,
                bankAccount: pricing.establishment.bankAccount,
                bankAccountType: pricing.establishment.bankAccountType,
              }}
              users={configUsers}
            />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
