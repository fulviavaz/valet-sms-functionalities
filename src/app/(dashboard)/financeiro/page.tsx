import { requireRole } from "@/lib/session";
import { getFinancials, getRevenueByDay, getRecentRequests } from "@/lib/data";
import {
  getPendingBalance,
  getTransfers,
  getSettlements,
} from "@/lib/finance";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard } from "@/components/stat-card";
import { RevenueChart } from "@/components/revenue-chart";
import { RequestsTable } from "@/components/requests-table";
import { TransfersPanel } from "@/components/transfers-panel";
import { SettlementsPanel } from "@/components/settlements-panel";
import { formatBRL } from "@/lib/format";
import { PAYMENT_METHOD_LABELS } from "@/lib/constants";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  CalendarDays,
  DollarSign,
  HandCoins,
  Receipt,
  TrendingUp,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function FinanceiroPage() {
  const session = await requireRole([
    "FINANCEIRO",
    "ADMIN_ESTABELECIMENTO",
    "ADMIN_MASTER",
  ]);
  const scope = { establishmentId: session.establishmentId };

  const [fin, revenue, recent, transfers, settlements, balance] =
    await Promise.all([
      getFinancials(scope),
      getRevenueByDay(scope, 14),
      getRecentRequests(scope, 60),
      getTransfers(session.establishmentId),
      getSettlements(session.establishmentId),
      session.establishmentId
        ? getPendingBalance(session.establishmentId)
        : null,
    ]);

  const todayTotal =
    (fin.todayAgg._sum.basePrice ?? 0) + (fin.todayAgg._sum.tipAmount ?? 0);
  const monthBase = fin.monthAgg._sum.basePrice ?? 0;
  const monthTips = fin.monthAgg._sum.tipAmount ?? 0;
  const totalGross =
    (fin.totalAgg._sum.basePrice ?? 0) + (fin.totalAgg._sum.tipAmount ?? 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Financeiro</h1>
        <p className="text-sm text-muted-foreground">
          Receitas, gorjetas e formas de pagamento.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Receita hoje"
          value={formatBRL(todayTotal)}
          icon={DollarSign}
          accent
          hint={`${fin.todayAgg._count} pagamentos`}
        />
        <StatCard
          title="Receita no mês"
          value={formatBRL(monthBase + monthTips)}
          icon={CalendarDays}
          hint={`${formatBRL(monthTips)} em gorjetas`}
        />
        <StatCard
          title="Total acumulado"
          value={formatBRL(totalGross)}
          icon={TrendingUp}
          hint={`${fin.totalAgg._count} atendimentos pagos`}
        />
        <StatCard
          title="Pagamentos pendentes"
          value={fin.pending}
          icon={Receipt}
          hint="aguardando quitação"
        />
      </div>

      <Tabs defaultValue="resumo" className="space-y-4">
        <TabsList>
          <TabsTrigger value="resumo">Resumo</TabsTrigger>
          <TabsTrigger value="transacoes">Transações</TabsTrigger>
          <TabsTrigger value="repasses">Repasses</TabsTrigger>
          <TabsTrigger value="liquidacoes">Liquidações</TabsTrigger>
        </TabsList>

        <TabsContent value="resumo" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Faturamento (14 dias)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <RevenueChart data={revenue} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <HandCoins className="h-4 w-4 text-primary" /> Por forma de
                pagamento
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {fin.byMethod.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    Nenhum pagamento registrado.
                  </p>
                )}
                {fin.byMethod.map((m) => {
                  const total =
                    (m._sum.basePrice ?? 0) + (m._sum.tipAmount ?? 0);
                  return (
                    <div
                      key={m.paymentMethod}
                      className="rounded-xl border p-4"
                    >
                      <p className="text-sm text-muted-foreground">
                        {PAYMENT_METHOD_LABELS[m.paymentMethod ?? ""] ??
                          m.paymentMethod}
                      </p>
                      <p className="text-xl font-bold">{formatBRL(total)}</p>
                      <p className="text-xs text-muted-foreground">
                        {m._count} transações
                      </p>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="transacoes">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Transações recentes</CardTitle>
            </CardHeader>
            <CardContent>
              <RequestsTable
                rows={recent}
                showEstablishment={!session.establishmentId}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="repasses">
          <TransfersPanel
            available={balance?.available ?? 0}
            pendingTotal={transfers.pendingTotal}
            paidThisMonth={transfers.paidThisMonth}
            canRequest={!!session.establishmentId}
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

        <TabsContent value="liquidacoes">
          <SettlementsPanel
            pendingTotal={settlements.pendingTotal}
            paidThisMonth={settlements.paidThisMonth}
            pendingBalanceNet={balance?.net ?? 0}
            feePct={balance?.feePct ?? 10}
            isMaster={false}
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
      </Tabs>
    </div>
  );
}
