import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { getOverviewStats, getRevenueByDay } from "@/lib/data";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard } from "@/components/stat-card";
import { RevenueChart } from "@/components/revenue-chart";
import {
  EstablishmentManager,
  type EstablishmentRow,
} from "@/components/establishment-manager";
import { AutoRefresh } from "@/components/auto-refresh";
import { formatBRL } from "@/lib/format";
import { ACTIVE_STATUSES } from "@/lib/constants";
import { Building2, Car, DollarSign, Users } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function MasterPage() {
  await requireRole(["ADMIN_MASTER"]);
  const scope = { establishmentId: null };

  const [stats, revenue, establishments] = await Promise.all([
    getOverviewStats(scope),
    getRevenueByDay(scope, 14),
    prisma.establishment.findMany({ orderBy: { createdAt: "asc" } }),
  ]);

  const rows: EstablishmentRow[] = await Promise.all(
    establishments.map(async (e) => {
      const [valets, activeRequests, revAgg] = await Promise.all([
        prisma.user.count({
          where: { role: "MANOBRISTA", establishmentId: e.id, active: true },
        }),
        prisma.serviceRequest.count({
          where: { establishmentId: e.id, status: { in: ACTIVE_STATUSES } },
        }),
        prisma.serviceRequest.aggregate({
          where: { establishmentId: e.id, paymentStatus: "PAID" },
          _sum: { basePrice: true, tipAmount: true },
        }),
      ]);
      return {
        id: e.id,
        name: e.name,
        address: e.address,
        basePrice: e.basePrice,
        active: e.active,
        valets,
        activeRequests,
        revenue: (revAgg._sum.basePrice ?? 0) + (revAgg._sum.tipAmount ?? 0),
      };
    })
  );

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

      <EstablishmentManager establishments={rows} />
    </div>
  );
}
