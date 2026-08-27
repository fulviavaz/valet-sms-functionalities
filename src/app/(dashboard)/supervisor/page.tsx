import { requireRole } from "@/lib/session";
import {
  getOverviewStats,
  getActiveRequests,
  getValetPerformance,
  getAvgRetrievalMinutes,
} from "@/lib/data";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard } from "@/components/stat-card";
import { OperationBoard } from "@/components/operation-board";
import { AutoRefresh } from "@/components/auto-refresh";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { formatBRL } from "@/lib/format";
import { withQueueMeta } from "@/lib/queue";
import { Car, Clock, Gauge, Users } from "lucide-react";
import { toBoardRequest } from "@/components/requests-table";

export const dynamic = "force-dynamic";

export default async function SupervisorPage() {
  const session = await requireRole([
    "SUPERVISOR",
    "ADMIN_ESTABELECIMENTO",
    "ADMIN_MASTER",
  ]);
  const scope = { establishmentId: session.establishmentId };

  const [stats, active, valets, avgMinutes] = await Promise.all([
    getOverviewStats(scope),
    getActiveRequests(scope),
    getValetPerformance(scope),
    getAvgRetrievalMinutes(scope),
  ]);

  const maxDelivered = Math.max(1, ...valets.map((v) => v.delivered));

  return (
    <div className="space-y-6">
      <AutoRefresh seconds={8} />
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Supervisão</h1>
        <p className="text-sm text-muted-foreground">
          Operação e performance da equipe em tempo real.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Em operação" value={stats.activeCount} icon={Car} accent />
        <StatCard
          title="Manobristas ativos"
          value={stats.totalValets}
          icon={Users}
        />
        <StatCard
          title="Entregues hoje"
          value={stats.deliveredToday}
          icon={Gauge}
        />
        <StatCard
          title="Tempo médio"
          value={stats.avgRetrieval > 0 ? `${stats.avgRetrieval.toFixed(0)} min` : "—"}
          icon={Clock}
        />
      </div>

      <Tabs defaultValue="operacao" className="space-y-4">
        <TabsList>
          <TabsTrigger value="operacao">Operação ao vivo</TabsTrigger>
          <TabsTrigger value="equipe">Equipe</TabsTrigger>
        </TabsList>

        <TabsContent value="operacao">
          <OperationBoard
            requests={withQueueMeta(active, avgMinutes).map(toBoardRequest)}
            showEstablishment={!session.establishmentId}
          />
        </TabsContent>

        <TabsContent value="equipe">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Ranking de performance (hoje)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {valets.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  Nenhum manobrista cadastrado.
                </p>
              )}
              {valets.map((v, i) => (
                <div key={v.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent text-xs font-bold text-primary">
                        {i + 1}
                      </span>
                      <span className="font-medium">{v.name}</span>
                      {!v.active && (
                        <Badge variant="outline" className="text-muted-foreground">
                          inativo
                        </Badge>
                      )}
                    </div>
                    <span className="text-muted-foreground">
                      {v.delivered} entregas ·{" "}
                      {v.avgTime > 0 ? `${v.avgTime.toFixed(0)} min` : "—"} ·{" "}
                      {formatBRL(v.tips)}
                    </span>
                  </div>
                  <Progress value={(v.delivered / maxDelivered) * 100} />
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
