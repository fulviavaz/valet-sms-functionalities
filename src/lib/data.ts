import "server-only";
import { prisma } from "@/lib/prisma";
import { ACTIVE_STATUSES } from "@/lib/constants";
import {
  DEFAULT_AVG_RETRIEVAL_MINUTES,
  getCallNumber,
  pickupEtaMinutes,
  sortOperationalQueue,
} from "@/lib/queue";

function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

// Escopo por estabelecimento (null = todos, para Admin Master)
type Scope = { establishmentId?: string | null };

function where(scope: Scope) {
  return scope.establishmentId
    ? { establishmentId: scope.establishmentId }
    : {};
}

export async function getOverviewStats(scope: Scope) {
  const base = where(scope);
  const today = startOfToday();

  const [
    activeCount,
    todayRequests,
    deliveredToday,
    revenueAgg,
    tipsAgg,
    totalValets,
  ] = await Promise.all([
    prisma.serviceRequest.count({
      where: { ...base, status: { in: ACTIVE_STATUSES } },
    }),
    prisma.serviceRequest.count({
      where: { ...base, checkedInAt: { gte: today } },
    }),
    prisma.serviceRequest.findMany({
      where: { ...base, status: "DELIVERED", deliveredAt: { gte: today } },
      select: { checkedInAt: true, deliveredAt: true, requestedAt: true, readyAt: true },
    }),
    prisma.serviceRequest.aggregate({
      where: { ...base, paymentStatus: "PAID", deliveredAt: { gte: today } },
      _sum: { basePrice: true },
    }),
    prisma.serviceRequest.aggregate({
      where: { ...base, paymentStatus: "PAID", deliveredAt: { gte: today } },
      _sum: { tipAmount: true },
    }),
    prisma.user.count({
      where: {
        role: "MANOBRISTA",
        active: true,
        ...(scope.establishmentId
          ? { establishmentId: scope.establishmentId }
          : {}),
      },
    }),
  ]);

  // Tempo médio de retirada (do REQUESTED ao READY) em minutos
  const retrievalTimes = deliveredToday
    .filter((r) => r.requestedAt && r.readyAt)
    .map((r) => (r.readyAt!.getTime() - r.requestedAt!.getTime()) / 60000);
  const avgRetrieval =
    retrievalTimes.length > 0
      ? retrievalTimes.reduce((a, b) => a + b, 0) / retrievalTimes.length
      : 0;

  return {
    activeCount,
    todayRequests,
    deliveredToday: deliveredToday.length,
    revenueToday: revenueAgg._sum.basePrice ?? 0,
    tipsToday: tipsAgg._sum.tipAmount ?? 0,
    totalValets,
    avgRetrieval,
  };
}

export async function getActiveRequests(scope: Scope) {
  const rows = await prisma.serviceRequest.findMany({
    where: { ...where(scope), status: { in: ACTIVE_STATUSES } },
    include: {
      checkedInBy: { select: { name: true } },
      assignedTo: { select: { name: true } },
      establishment: { select: { name: true } },
    },
  });
  return sortOperationalQueue(rows);
}

function avgFromRetrievalRows(
  rows: { requestedAt: Date | null; readyAt: Date | null }[]
): number | null {
  const times = rows
    .filter((r) => r.requestedAt && r.readyAt)
    .map((r) => (r.readyAt!.getTime() - r.requestedAt!.getTime()) / 60000)
    .filter((m) => m > 0);
  if (times.length === 0) return null;
  return times.reduce((a, b) => a + b, 0) / times.length;
}

export async function getAvgRetrievalMinutes(scope: Scope): Promise<number> {
  const base = where(scope);
  const today = startOfToday();
  const weekAgo = new Date(today);
  weekAgo.setDate(weekAgo.getDate() - 7);
  const select = { requestedAt: true, readyAt: true } as const;

  const [todayRows, weekRows] = await Promise.all([
    prisma.serviceRequest.findMany({
      where: { ...base, status: "DELIVERED", deliveredAt: { gte: today } },
      select,
    }),
    prisma.serviceRequest.findMany({
      where: { ...base, status: "DELIVERED", deliveredAt: { gte: weekAgo } },
      select,
    }),
  ]);

  return (
    avgFromRetrievalRows(todayRows) ??
    avgFromRetrievalRows(weekRows) ??
    DEFAULT_AVG_RETRIEVAL_MINUTES
  );
}

export async function getClientQueuePosition(
  establishmentId: string,
  requestId: string,
  status: string
): Promise<{ position: number | null; etaMinutes: number | null }> {
  const [peers, avgMinutes] = await Promise.all([
    prisma.serviceRequest.findMany({
      where: {
        establishmentId,
        status: "REQUESTED",
        requestedAt: { not: null },
      },
      select: { id: true, status: true, requestedAt: true },
    }),
    getAvgRetrievalMinutes({ establishmentId }),
  ]);
  const position =
    status === "REQUESTED" ? getCallNumber(peers, requestId) : null;
  return {
    position,
    etaMinutes: pickupEtaMinutes(status, position, avgMinutes),
  };
}

export async function getRecentRequests(scope: Scope, take = 50) {
  return prisma.serviceRequest.findMany({
    where: where(scope),
    orderBy: { checkedInAt: "desc" },
    take,
    include: {
      checkedInBy: { select: { name: true } },
      retrievedBy: { select: { name: true } },
      establishment: { select: { name: true } },
    },
  });
}

// Receita por dia (últimos N dias) para gráficos
export async function getRevenueByDay(scope: Scope, days = 14) {
  const since = new Date();
  since.setDate(since.getDate() - (days - 1));
  since.setHours(0, 0, 0, 0);

  const rows = await prisma.serviceRequest.findMany({
    where: {
      ...where(scope),
      paymentStatus: "PAID",
      deliveredAt: { gte: since },
    },
    select: { deliveredAt: true, basePrice: true, tipAmount: true },
  });

  const map = new Map<string, { receita: number; gorjetas: number; atendimentos: number }>();
  for (let i = 0; i < days; i++) {
    const d = new Date(since);
    d.setDate(since.getDate() + i);
    const key = d.toISOString().slice(0, 10);
    map.set(key, { receita: 0, gorjetas: 0, atendimentos: 0 });
  }
  for (const r of rows) {
    if (!r.deliveredAt) continue;
    const key = r.deliveredAt.toISOString().slice(0, 10);
    const entry = map.get(key);
    if (entry) {
      entry.receita += r.basePrice;
      entry.gorjetas += r.tipAmount;
      entry.atendimentos += 1;
    }
  }
  return Array.from(map.entries()).map(([date, v]) => ({
    date,
    label: new Date(date + "T12:00:00").toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
    }),
    ...v,
  }));
}

export async function getFinancials(scope: Scope) {
  const base = where(scope);
  const today = startOfToday();
  const month = new Date();
  month.setDate(1);
  month.setHours(0, 0, 0, 0);

  const [todayAgg, monthAgg, totalAgg, byMethod, pending] = await Promise.all([
    prisma.serviceRequest.aggregate({
      where: { ...base, paymentStatus: "PAID", deliveredAt: { gte: today } },
      _sum: { basePrice: true, tipAmount: true },
      _count: true,
    }),
    prisma.serviceRequest.aggregate({
      where: { ...base, paymentStatus: "PAID", deliveredAt: { gte: month } },
      _sum: { basePrice: true, tipAmount: true },
      _count: true,
    }),
    prisma.serviceRequest.aggregate({
      where: { ...base, paymentStatus: "PAID" },
      _sum: { basePrice: true, tipAmount: true },
      _count: true,
    }),
    prisma.serviceRequest.groupBy({
      by: ["paymentMethod"],
      where: { ...base, paymentStatus: "PAID", paymentMethod: { not: null } },
      _sum: { basePrice: true, tipAmount: true },
      _count: true,
    }),
    prisma.serviceRequest.count({
      where: { ...base, paymentStatus: "PENDING", status: { not: "CANCELLED" } },
    }),
  ]);

  return { todayAgg, monthAgg, totalAgg, byMethod, pending };
}

// Performance por manobrista
export async function getValetPerformance(scope: Scope) {
  const valets = await prisma.user.findMany({
    where: {
      role: "MANOBRISTA",
      ...(scope.establishmentId
        ? { establishmentId: scope.establishmentId }
        : {}),
    },
    select: { id: true, name: true, active: true },
  });

  const ids = valets.map((v) => v.id);
  if (ids.length === 0) return [];

  const today = startOfToday();
  const [checkedInGroups, deliveredRows, tipsGroups] = await Promise.all([
    prisma.serviceRequest.groupBy({
      by: ["checkedInById"],
      where: { checkedInById: { in: ids }, checkedInAt: { gte: today } },
      _count: true,
    }),
    prisma.serviceRequest.findMany({
      where: {
        retrievedById: { in: ids },
        status: "DELIVERED",
        deliveredAt: { gte: today },
        requestedAt: { not: null },
        readyAt: { not: null },
      },
      select: { retrievedById: true, requestedAt: true, readyAt: true },
    }),
    prisma.serviceRequest.groupBy({
      by: ["retrievedById"],
      where: { retrievedById: { in: ids }, deliveredAt: { gte: today } },
      _sum: { tipAmount: true },
    }),
  ]);

  const checkedInMap = new Map(
    checkedInGroups.map((g) => [g.checkedInById, g._count])
  );
  const tipsMap = new Map(
    tipsGroups.map((g) => [g.retrievedById, g._sum.tipAmount ?? 0])
  );
  const timesMap = new Map<string, number[]>();
  for (const r of deliveredRows) {
    if (!r.retrievedById) continue;
    const list = timesMap.get(r.retrievedById) ?? [];
    list.push((r.readyAt!.getTime() - r.requestedAt!.getTime()) / 60000);
    timesMap.set(r.retrievedById, list);
  }

  const results = valets.map((v) => {
    const times = timesMap.get(v.id) ?? [];
    const avg =
      times.length > 0 ? times.reduce((a, b) => a + b, 0) / times.length : 0;
    return {
      id: v.id,
      name: v.name,
      active: v.active,
      checkedIn: checkedInMap.get(v.id) ?? 0,
      delivered: times.length,
      avgTime: avg,
      tips: tipsMap.get(v.id) ?? 0,
    };
  });
  return results.sort((a, b) => b.delivered - a.delivered);
}
