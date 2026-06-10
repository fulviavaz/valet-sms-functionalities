import "server-only";
import { prisma } from "@/lib/prisma";

// Saldo disponível do estabelecimento: receita paga (entregue) que ainda não
// entrou em nenhuma liquidação, menos repasses já solicitados (não rejeitados).
export async function getPendingBalance(establishmentId: string) {
  const [est, lastSettlement] = await Promise.all([
    prisma.establishment.findUnique({
      where: { id: establishmentId },
      select: { platformFeePct: true },
    }),
    prisma.settlement.findFirst({
      where: { establishmentId, status: { not: "FAILED" } },
      orderBy: { periodEnd: "desc" },
      select: { periodEnd: true },
    }),
  ]);

  const since = lastSettlement?.periodEnd ?? new Date(0);
  const agg = await prisma.serviceRequest.aggregate({
    where: {
      establishmentId,
      paymentStatus: "PAID",
      status: "DELIVERED",
      deliveredAt: { gte: since },
    },
    _sum: { basePrice: true, tipAmount: true },
    _count: true,
  });

  const gross = (agg._sum.basePrice ?? 0) + (agg._sum.tipAmount ?? 0);
  const feePct = est?.platformFeePct ?? 10;
  const fee = gross * (feePct / 100);
  const net = gross - fee;

  const reserved = await prisma.transferRequest.aggregate({
    where: {
      establishmentId,
      status: { in: ["PENDING", "APPROVED"] },
    },
    _sum: { amount: true },
  });

  return {
    since,
    gross,
    fee,
    feePct,
    net,
    requestCount: agg._count,
    reserved: reserved._sum.amount ?? 0,
    available: Math.max(0, net - (reserved._sum.amount ?? 0)),
  };
}

export async function getTransfers(establishmentId: string | null, take = 50) {
  const [rows, pendingAgg, paidMonthAgg] = await Promise.all([
    prisma.transferRequest.findMany({
      where: establishmentId ? { establishmentId } : {},
      orderBy: { createdAt: "desc" },
      take,
      include: {
        establishment: { select: { name: true } },
        requestedBy: { select: { name: true } },
        processedBy: { select: { name: true } },
      },
    }),
    prisma.transferRequest.aggregate({
      where: {
        ...(establishmentId ? { establishmentId } : {}),
        status: "PENDING",
      },
      _sum: { amount: true },
      _count: true,
    }),
    prisma.transferRequest.aggregate({
      where: {
        ...(establishmentId ? { establishmentId } : {}),
        status: "PAID",
        processedAt: {
          gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
        },
      },
      _sum: { amount: true },
    }),
  ]);

  return {
    rows,
    pendingTotal: pendingAgg._sum.amount ?? 0,
    pendingCount: pendingAgg._count,
    paidThisMonth: paidMonthAgg._sum.amount ?? 0,
  };
}

export async function getSettlements(establishmentId: string | null, take = 50) {
  const [rows, pendingAgg, paidMonthAgg] = await Promise.all([
    prisma.settlement.findMany({
      where: establishmentId ? { establishmentId } : {},
      orderBy: { periodEnd: "desc" },
      take,
      include: { establishment: { select: { name: true } } },
    }),
    prisma.settlement.aggregate({
      where: {
        ...(establishmentId ? { establishmentId } : {}),
        status: { in: ["PENDING", "PROCESSING"] },
      },
      _sum: { netAmount: true },
      _count: true,
    }),
    prisma.settlement.aggregate({
      where: {
        ...(establishmentId ? { establishmentId } : {}),
        status: "PAID",
        paidAt: {
          gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
        },
      },
      _sum: { netAmount: true },
    }),
  ]);

  return {
    rows,
    pendingTotal: pendingAgg._sum.netAmount ?? 0,
    pendingCount: pendingAgg._count,
    paidThisMonth: paidMonthAgg._sum.netAmount ?? 0,
  };
}

export async function getMarketing(establishmentId: string | null) {
  const where = establishmentId
    ? { OR: [{ establishmentId }, { establishmentId: null }] }
    : {};
  const [templates, campaigns] = await Promise.all([
    prisma.smsTemplate.findMany({
      where,
      orderBy: { createdAt: "asc" },
    }),
    prisma.smsCampaign.findMany({
      where: establishmentId ? { establishmentId } : {},
      orderBy: { createdAt: "desc" },
      take: 30,
      include: { establishment: { select: { name: true } } },
    }),
  ]);
  return { templates, campaigns };
}

// Visão de preços da rede (Admin Master)
export async function getNetworkPricing() {
  const establishments = await prisma.establishment.findMany({
    orderBy: { createdAt: "asc" },
    include: {
      _count: { select: { priceRules: true, specialDates: true } },
    },
  });

  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);

  const revGroups = await prisma.serviceRequest.groupBy({
    by: ["establishmentId"],
    where: { paymentStatus: "PAID", deliveredAt: { gte: weekAgo } },
    _sum: { basePrice: true, tipAmount: true },
  });
  const revMap = new Map(
    revGroups.map((g) => [
      g.establishmentId,
      (g._sum.basePrice ?? 0) + (g._sum.tipAmount ?? 0),
    ])
  );

  const rows = establishments.map((e) => ({
    id: e.id,
    name: e.name,
    active: e.active,
    basePrice: e.basePrice,
    platformFeePct: e.platformFeePct,
    ruleCount: e._count.priceRules,
    specialDateCount: e._count.specialDates,
    weeklyRevenue: revMap.get(e.id) ?? 0,
    configPending: e.basePrice <= 0,
  }));

  const prices = rows.filter((r) => r.active).map((r) => r.basePrice);
  return {
    rows,
    avgBasePrice: prices.length
      ? prices.reduce((a, b) => a + b, 0) / prices.length
      : 0,
    minPrice: prices.length ? Math.min(...prices) : 0,
    maxPrice: prices.length ? Math.max(...prices) : 0,
    weeklyTotal: rows.reduce((a, r) => a + r.weeklyRevenue, 0),
  };
}
