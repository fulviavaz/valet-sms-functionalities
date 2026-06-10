import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { getOverviewStats, getRevenueByDay } from "@/lib/data";
import { getTransfers, getSettlements, getNetworkPricing } from "@/lib/finance";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatCard } from "@/components/stat-card";
import { RevenueChart } from "@/components/revenue-chart";
import {
  EstablishmentManager,
  type EstablishmentRow,
} from "@/components/establishment-manager";
import { TransferApprovals } from "@/components/transfer-approvals";
import { SettlementsPanel } from "@/components/settlements-panel";
import { PricingNetwork } from "@/components/pricing-network";
import { AutoRefresh } from "@/components/auto-refresh";
import { formatBRL } from "@/lib/format";
import { ACTIVE_STATUSES } from "@/lib/constants";
import { Building2, Car, DollarSign, Users } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function MasterPage() {
  await requireRole(["ADMIN_MASTER"]);
  const scope = { establishmentId: null };

  const [stats, revenue, establishments, transfers, settlements, pricing] =
    await Promise.all([
      getOverviewStats(scope),
      getRevenueByDay(scope, 14),
      prisma.establishment.findMany({ orderBy: { createdAt: "asc" } }),
      getTransfers(null),
      getSettlements(null),
      getNetworkPricing(),
    ]);

  const [valetGroups, activeGroups, revGroups] = await Promise.all([
    prisma.user.groupBy({
      by: ["establishmentId"],
      where: { role: "MANOBRISTA", active: true, establishmentId: { not: null } },
      _count: true,
    }),
    prisma.serviceRequest.groupBy({
      by: ["establishmentId"],
      where: { status: { in: ACTIVE_STATUSES } },
      _count: true,
    }),
    prisma.serviceRequest.groupBy({
      by: ["establishmentId"],
      where: { paymentStatus: "PAID" },
      _sum: { basePrice: true, tipAmount: true },
    }),
  ]);

  const valetMap = new Map(valetGroups.map((g) => [g.establishmentId, g._count]));
  const activeMap = new Map(activeGroups.map((g) => [g.establishmentId, g._count]));
  const revMap = new Map(
    revGroups.map((g) => [
      g.establishmentId,
      (g._sum.basePrice ?? 0) + (g._sum.tipAmount ?? 0),
    ])
  );

  const rows: EstablishmentRow[] = establishments.map((e) => ({
    id: e.id,
    name: e.name,
    address: e.address,
    basePrice: e.basePrice,
    active: e.active,
    valets: valetMap.get(e.id) ?? 0,
    activeRequests: activeMap.get(e.id) ?? 0,
    revenue: revMap.get(e.id) ?? 0,
  }));

  return (
    <div className="space-y-6">
      <AutoRefresh seconds={12} />
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Visão Geral</h1>
        <p className="text-sm text-muted-foreground">
          Todos os estabelecimentos da plataforma.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Estabelecimentos"
          value={establishments.length}
          icon={Building2}
          accent
        />
        <StatCard title="Em operação" value={stats.activeCount} icon={Car} />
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
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Faturamento da plataforma (14 dias)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <RevenueChart data={revenue} />
        </CardContent>
      </Card>

      <Tabs defaultValue="estabelecimentos" className="space-y-4">
        <TabsList className="flex-wrap">
          <TabsTrigger value="estabelecimentos">Estabelecimentos</TabsTrigger>
          <TabsTrigger value="repasses">
            Repasses
            {transfers.pendingCount > 0 ? ` (${transfers.pendingCount})` : ""}
          </TabsTrigger>
          <TabsTrigger value="liquidacoes">Liquidações</TabsTrigger>
          <TabsTrigger value="precos">Preços da Rede</TabsTrigger>
        </TabsList>

        <TabsContent value="estabelecimentos">
          <EstablishmentManager establishments={rows} />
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
            pendingTotal={settlements.pendingTotal}
            paidThisMonth={settlements.paidThisMonth}
            pendingBalanceNet={settlements.pendingTotal}
            feePct={10}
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

        <TabsContent value="precos">
          <PricingNetwork
            rows={pricing.rows}
            avgBasePrice={pricing.avgBasePrice}
            minPrice={pricing.minPrice}
            maxPrice={pricing.maxPrice}
            weeklyTotal={pricing.weeklyTotal}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
