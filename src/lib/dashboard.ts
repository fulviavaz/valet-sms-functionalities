import "server-only";
import { prisma } from "@/lib/prisma";
import { ACTIVE_STATUSES } from "@/lib/constants";
import { withQueueMeta } from "@/lib/queue";
import { getAvgRetrievalMinutes } from "@/lib/data";

type Scope = { establishmentId?: string | null };
function where(scope: Scope) {
  return scope.establishmentId ? { establishmentId: scope.establishmentId } : {};
}

function dayRange(offsetDays = 0) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - offsetDays);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { start, end };
}

export function pctChange(today: number, prev: number): number {
  if (prev === 0) return today > 0 ? 100 : 0;
  return ((today - prev) / prev) * 100;
}

async function revenueBetween(base: object, start: Date, end: Date) {
  const agg = await prisma.serviceRequest.aggregate({
    where: { ...base, paymentStatus: "PAID", deliveredAt: { gte: start, lt: end } },
    _sum: { basePrice: true, tipAmount: true },
    _count: true,
  });
  return {
    base: agg._sum.basePrice ?? 0,
    tips: agg._sum.tipAmount ?? 0,
    total: (agg._sum.basePrice ?? 0) + (agg._sum.tipAmount ?? 0),
    count: agg._count,
  };
}

export async function getDashboardStats(scope: Scope) {
  const base = where(scope);
  const today = dayRange(0);
  const yest = dayRange(1);

  const [
    waiting,
    inService,
    parked,
    revToday,
    revYest,
    tippedToday,
    deliveredTodayCount,
    offlineAgg,
    respTimes,
    respTimesLastWeek,
  ] = await Promise.all([
    prisma.serviceRequest.count({
      where: { ...base, status: { in: ["PARKED", "REQUESTED"] } },
    }),
    prisma.serviceRequest.count({
      where: { ...base, status: { in: ["RETRIEVING", "READY"] } },
    }),
    prisma.serviceRequest.count({ where: { ...base, status: "PARKED" } }),
    revenueBetween(base, today.start, today.end),
    revenueBetween(base, yest.start, yest.end),
    prisma.serviceRequest.count({
      where: {
        ...base,
        paymentStatus: "PAID",
        tipAmount: { gt: 0 },
        deliveredAt: { gte: today.start, lt: today.end },
      },
    }),
    prisma.serviceRequest.count({
      where: { ...base, deliveredAt: { gte: today.start, lt: today.end } },
    }),
    prisma.serviceRequest.aggregate({
      where: {
        ...base,
        offlinePayment: true,
        paymentStatus: "PAID",
        deliveredAt: { gte: today.start, lt: today.end },
      },
      _sum: { basePrice: true, tipAmount: true },
      _count: true,
    }),
    prisma.serviceRequest.findMany({
      where: {
        ...base,
        requestedAt: { gte: today.start, lt: today.end, not: null },
        readyAt: { not: null },
      },
      select: { requestedAt: true, readyAt: true },
    }),
    prisma.serviceRequest.findMany({
      where: {
        ...base,
        requestedAt: {
          gte: dayRange(8).start,
          lt: dayRange(1).start,
          not: null,
        },
        readyAt: { not: null },
      },
      select: { requestedAt: true, readyAt: true },
    }),
  ]);

  const avg = (rows: { requestedAt: Date | null; readyAt: Date | null }[]) => {
    const t = rows
      .filter((r) => r.requestedAt && r.readyAt)
      .map((r) => (r.readyAt!.getTime() - r.requestedAt!.getTime()) / 60000);
    return t.length ? t.reduce((a, b) => a + b, 0) / t.length : 0;
  };

  const activeTotal = waiting + inService;
  const ticketMedio = revToday.count > 0 ? revToday.total / revToday.count : 0;
  const tipPct =
    deliveredTodayCount > 0 ? (tippedToday / deliveredTodayCount) * 100 : 0;
  const avgToday = avg(respTimes);
  const avgLastWeek = avg(respTimesLastWeek);

  return {
    active: { total: activeTotal, waiting, inService, parked },
    revenue: {
      today: revToday.total,
      change: pctChange(revToday.total, revYest.total),
      ticketMedio,
    },
    tips: {
      today: revToday.tips,
      change: pctChange(revToday.tips, revYest.tips),
      pct: tipPct,
    },
    avgTime: {
      minutes: avgToday,
      change: pctChange(avgToday, avgLastWeek),
    },
    offline: {
      today: (offlineAgg._sum.basePrice ?? 0) + (offlineAgg._sum.tipAmount ?? 0),
      count: offlineAgg._count,
    },
  };
}

export async function getHourlyRequests(scope: Scope) {
  const base = where(scope);
  const { start, end } = dayRange(0);
  const rows = await prisma.serviceRequest.findMany({
    where: { ...base, checkedInAt: { gte: start, lt: end } },
    select: { checkedInAt: true },
  });
  const buckets = new Map<number, number>();
  for (let h = 8; h <= 19; h++) buckets.set(h, 0);
  for (const r of rows) {
    const h = r.checkedInAt.getHours();
    if (buckets.has(h)) buckets.set(h, (buckets.get(h) ?? 0) + 1);
  }
  return Array.from(buckets.entries()).map(([h, count]) => ({
    label: `${String(h).padStart(2, "0")}:00`,
    solicitacoes: count,
  }));
}

export async function getWeeklyRevenue(scope: Scope) {
  const base = where(scope);
  const now = new Date();
  const monday = new Date(now);
  const dow = (now.getDay() + 6) % 7; // 0 = segunda
  monday.setDate(now.getDate() - dow);
  monday.setHours(0, 0, 0, 0);

  const rows = await prisma.serviceRequest.findMany({
    where: {
      ...base,
      paymentStatus: "PAID",
      deliveredAt: { gte: monday },
    },
    select: { deliveredAt: true, basePrice: true, tipAmount: true },
  });

  const labels = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
  const data = labels.map((label) => ({ label, receita: 0 }));
  for (const r of rows) {
    if (!r.deliveredAt) continue;
    const idx = (r.deliveredAt.getDay() + 6) % 7;
    data[idx].receita += r.basePrice + r.tipAmount;
  }
  return data;
}

export async function getChannelBreakdown(scope: Scope) {
  const base = where(scope);
  const { start, end } = dayRange(0);
  const rows = await prisma.serviceRequest.groupBy({
    by: ["channel"],
    where: { ...base, checkedInAt: { gte: start, lt: end } },
    _count: true,
  });
  const total = rows.reduce((a, r) => a + r._count, 0) || 1;
  const link = rows.find((r) => r.channel === "LINK")?._count ?? 0;
  const balcao = rows.find((r) => r.channel === "BALCAO")?._count ?? 0;
  return {
    link,
    balcao,
    linkPct: (link / total) * 100,
    balcaoPct: (balcao / total) * 100,
  };
}

export async function getQualityMetrics(scope: Scope) {
  const base = where(scope);
  const { start, end } = dayRange(0);

  const [respRows, linkTotal, linkUnused, disputes] = await Promise.all([
    prisma.serviceRequest.findMany({
      where: {
        ...base,
        requestedAt: { gte: start, lt: end, not: null },
        retrievingAt: { not: null },
      },
      select: { requestedAt: true, retrievingAt: true },
    }),
    prisma.serviceRequest.count({
      where: { ...base, channel: "LINK", checkedInAt: { gte: start, lt: end } },
    }),
    prisma.serviceRequest.count({
      where: {
        ...base,
        channel: "LINK",
        checkedInAt: { gte: start, lt: end },
        status: "DELIVERED",
        requestedAt: null,
      },
    }),
    prisma.serviceRequest.count({
      where: { ...base, status: "CANCELLED", checkedInAt: { gte: start, lt: end } },
    }),
  ]);

  const times = respRows.map(
    (r) => (r.retrievingAt!.getTime() - r.requestedAt!.getTime()) / 60000
  );
  const avgResponse = times.length
    ? times.reduce((a, b) => a + b, 0) / times.length
    : 0;
  const unusedPct = linkTotal > 0 ? (linkUnused / linkTotal) * 100 : 0;

  return { avgResponse, unusedPct, disputes };
}

// Equipe completa (manobristas + supervisores) com métricas
export async function getTeam(scope: Scope) {
  const people = await prisma.user.findMany({
    where: {
      role: { in: ["MANOBRISTA", "SUPERVISOR"] },
      ...(scope.establishmentId ? { establishmentId: scope.establishmentId } : {}),
    },
    orderBy: { createdAt: "asc" },
  });

  const ids = people.map((p) => p.id);
  if (ids.length === 0) return [];

  const [attendanceGroups, tipsGroups, respRows] = await Promise.all([
    prisma.serviceRequest.groupBy({
      by: ["retrievedById"],
      where: { retrievedById: { in: ids }, status: "DELIVERED" },
      _count: true,
    }),
    prisma.serviceRequest.groupBy({
      by: ["retrievedById"],
      where: { retrievedById: { in: ids }, paymentStatus: "PAID" },
      _sum: { tipAmount: true },
    }),
    prisma.serviceRequest.findMany({
      where: {
        retrievedById: { in: ids },
        status: "DELIVERED",
        requestedAt: { not: null },
        readyAt: { not: null },
      },
      select: { retrievedById: true, requestedAt: true, readyAt: true },
      orderBy: { deliveredAt: "desc" },
      take: 2000,
    }),
  ]);

  const attendanceMap = new Map(
    attendanceGroups.map((g) => [g.retrievedById, g._count])
  );
  const tipsMap = new Map(
    tipsGroups.map((g) => [g.retrievedById, g._sum.tipAmount ?? 0])
  );
  const timesMap = new Map<string, number[]>();
  for (const r of respRows) {
    if (!r.retrievedById) continue;
    const list = timesMap.get(r.retrievedById) ?? [];
    list.push((r.readyAt!.getTime() - r.requestedAt!.getTime()) / 60000);
    timesMap.set(r.retrievedById, list);
  }

  return people.map((p) => {
    const times = timesMap.get(p.id) ?? [];
    const avgTime = times.length
      ? times.reduce((a, b) => a + b, 0) / times.length
      : 0;
    return {
      id: p.id,
      name: p.name,
      email: p.email,
      phone: p.phone,
      role: p.role,
      sector: p.sector,
      rating: p.rating,
      status: p.status,
      lastActivityAt: p.lastActivityAt
        ? p.lastActivityAt.toISOString()
        : null,
      attendances: attendanceMap.get(p.id) ?? 0,
      tips: tipsMap.get(p.id) ?? 0,
      avgTime,
    };
  });
}

export async function getTeamSummary(team: { status: string; rating: number }[]) {
  const total = team.length;
  const active = team.filter((t) => t.status === "ACTIVE").length;
  const pending = team.filter((t) => t.status === "PENDING").length;
  const rated = team.filter((t) => t.rating > 0);
  const avgRating = rated.length
    ? rated.reduce((a, t) => a + t.rating, 0) / rated.length
    : 0;
  return { total, active, pending, avgRating };
}

// Kanban: solicitações ativas agrupadas por coluna
export async function getKanban(scope: Scope) {
  const base = where(scope);
  const [rows, avgMinutes] = await Promise.all([
    prisma.serviceRequest.findMany({
      where: { ...base, status: { in: ACTIVE_STATUSES } },
      include: {
        checkedInBy: { select: { name: true } },
        retrievedBy: { select: { name: true } },
      },
    }),
    getAvgRetrievalMinutes(scope),
  ]);
  return withQueueMeta(rows, avgMinutes).map((r) => ({
    id: r.id,
    ticketCode: r.ticketCode,
    status: r.status,
    channel: r.channel,
    customerName: r.customerName,
    customerPhone: r.customerPhone,
    vehiclePlate: r.vehiclePlate,
    vehicleModel: r.vehicleModel,
    vehicleColor: r.vehicleColor,
    spot: r.spot,
    basePrice: r.basePrice,
    tipAmount: r.tipAmount,
    paymentStatus: r.paymentStatus,
    offlinePayment: r.offlinePayment,
    requestedAt: r.requestedAt ? r.requestedAt.toISOString() : null,
    checkedInAt: r.checkedInAt.toISOString(),
    valetName: r.retrievedBy?.name ?? r.checkedInBy?.name ?? null,
    callNumber: r.callNumber,
    etaMinutes: r.etaMinutes,
  }));
}

export async function getOfflinePayments(scope: Scope, take = 50) {
  const base = where(scope);
  const { start, end } = dayRange(0);
  const [todayAgg, rows, pendingRows] = await Promise.all([
    prisma.serviceRequest.aggregate({
      where: {
        ...base,
        offlinePayment: true,
        paymentStatus: "PAID",
        deliveredAt: { gte: start, lt: end },
      },
      _sum: { basePrice: true, tipAmount: true },
      _count: true,
    }),
    prisma.serviceRequest.findMany({
      where: { ...base, offlinePayment: true, paymentStatus: "PAID" },
      orderBy: { deliveredAt: "desc" },
      take,
      include: { retrievedBy: { select: { name: true } } },
    }),
    prisma.serviceRequest.findMany({
      where: {
        ...base,
        paymentStatus: "PENDING",
        status: { not: "CANCELLED" },
      },
      orderBy: { checkedInAt: "desc" },
      take,
    }),
  ]);
  return {
    todayTotal: (todayAgg._sum.basePrice ?? 0) + (todayAgg._sum.tipAmount ?? 0),
    todayCount: todayAgg._count,
    rows,
    pendingRows,
  };
}

export async function getPricing(scope: Scope) {
  const establishmentId =
    scope.establishmentId ??
    (await prisma.establishment.findFirst({ select: { id: true } }))?.id;
  if (!establishmentId) return null;

  const [establishment, rules, specialDates] = await Promise.all([
    prisma.establishment.findUnique({ where: { id: establishmentId } }),
    prisma.priceRule.findMany({
      where: { establishmentId },
      orderBy: { createdAt: "asc" },
    }),
    prisma.specialDate.findMany({
      where: { establishmentId },
      orderBy: { date: "asc" },
    }),
  ]);
  return { establishment, rules, specialDates };
}
