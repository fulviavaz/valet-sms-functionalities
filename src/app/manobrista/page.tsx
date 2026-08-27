import { requireRole } from "@/lib/session";
import { getActiveRequests, getValetPerformance, getAvgRetrievalMinutes } from "@/lib/data";
import { getSession } from "@/lib/auth";
import { OperationBoard } from "@/components/operation-board";
import { CallQueueList } from "@/components/call-queue-list";
import { CheckinDialog } from "@/components/checkin-dialog";
import { AutoRefresh } from "@/components/auto-refresh";
import { toBoardRequest } from "@/components/requests-table";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatBRL } from "@/lib/format";
import { buildCallQueue, withQueueMeta } from "@/lib/queue";
import { Car, CheckCircle2, Clock, HandCoins } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function ManobristaPage() {
  const sessionRole = await requireRole([
    "MANOBRISTA",
    "SUPERVISOR",
    "GERENTE",
    "ADMIN_ESTABELECIMENTO",
    "ADMIN_MASTER",
  ]);
  const session = await getSession();
  const scope = { establishmentId: sessionRole.establishmentId };

  const [active, perf, avgMinutes] = await Promise.all([
    getActiveRequests(scope),
    getValetPerformance(scope),
    getAvgRetrievalMinutes(scope),
  ]);

  const numbered = withQueueMeta(active, avgMinutes);
  const callQueue = buildCallQueue(numbered);
  const me = perf.find((p) => p.id === session?.userId);
  const userId = session?.userId ?? "";

  // Separação entre carros designados a mim e o pool geral
  const myCars = numbered.filter((r) => r.assignedToId === userId);
  const pool = numbered.filter((r) => r.assignedToId !== userId);

  return (
    <div className="space-y-5">
      <AutoRefresh seconds={7} />

      <div>
        <h1 className="text-xl font-bold tracking-tight">
          Olá, {sessionRole.name.split(" ")[0]} 👋
        </h1>
        <p className="text-sm text-muted-foreground">
          Faça o check-in e gerencie suas solicitações.
        </p>
      </div>

      <CheckinDialog fullWidth triggerClassName="w-full" />

      <CallQueueList
        items={callQueue.map((r) => ({
          id: r.id,
          callNumber: r.callNumber,
          vehiclePlate: r.vehiclePlate,
          ticketCode: r.ticketCode,
          spot: r.spot,
          requestedAt: r.requestedAt,
          establishmentName: r.establishment.name,
          etaMinutes: r.etaMinutes,
        }))}
      />

      {/* Minha performance */}
      <div className="grid grid-cols-3 gap-2">
        <Card>
          <CardContent className="p-3 text-center">
            <Car className="mx-auto mb-1 h-4 w-4 text-primary" />
            <p className="text-lg font-bold">{me?.checkedIn ?? 0}</p>
            <p className="text-[11px] text-muted-foreground">check-ins</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 text-center">
            <CheckCircle2 className="mx-auto mb-1 h-4 w-4 text-emerald-500" />
            <p className="text-lg font-bold">{me?.delivered ?? 0}</p>
            <p className="text-[11px] text-muted-foreground">entregas</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 text-center">
            <HandCoins className="mx-auto mb-1 h-4 w-4 text-primary" />
            <p className="text-lg font-bold">{formatBRL(me?.tips ?? 0)}</p>
            <p className="text-[11px] text-muted-foreground">gorjetas</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="meus" className="space-y-4">
        <TabsList className="w-full">
          <TabsTrigger value="meus" className="flex-1">
            Meus carros ({myCars.length})
          </TabsTrigger>
          <TabsTrigger value="geral" className="flex-1">
            Geral ({pool.length})
          </TabsTrigger>
          <TabsTrigger value="info" className="flex-1">
            Meu dia
          </TabsTrigger>
        </TabsList>

        <TabsContent value="meus">
          <div className="[&_.grid]:grid-cols-1">
            <OperationBoard
              requests={myCars.map(toBoardRequest)}
              currentUserId={userId}
            />
          </div>
        </TabsContent>

        <TabsContent value="geral">
          <div className="[&_.grid]:grid-cols-1">
            <OperationBoard
              requests={pool.map(toBoardRequest)}
              currentUserId={userId}
              allowAssign
            />
          </div>
        </TabsContent>

        <TabsContent value="info" className="space-y-3">
          <Card>
            <CardContent className="flex items-center gap-3 p-4">
              <Clock className="h-5 w-5 text-primary" />
              <div>
                <p className="text-sm font-medium">Tempo médio de retirada</p>
                <p className="text-2xl font-bold">
                  {me && me.avgTime > 0 ? `${me.avgTime.toFixed(0)} min` : "—"}
                </p>
              </div>
            </CardContent>
          </Card>
          <p className="text-center text-xs text-muted-foreground">
            As métricas são referentes a hoje e atualizam automaticamente.
          </p>
        </TabsContent>
      </Tabs>
    </div>
  );
}
