export type Queueable = {
  id: string;
  status: string;
  requestedAt: Date | string | null;
};

const STATUS_RANK: Record<string, number> = {
  REQUESTED: 0,
  RETRIEVING: 1,
  READY: 2,
  PARKED: 3,
};

/** Cliente pediu o carro há mais de 10 minutos: sobe para o topo da fila. */
export const URGENT_AFTER_MS = 10 * 60000;

export function isUrgentRequest(r: {
  status?: string;
  requestedAt: Date | string | null | undefined;
}): boolean {
  if (r.status && r.status !== "REQUESTED") return false;
  if (!r.requestedAt) return false;
  const t = new Date(r.requestedAt).getTime();
  if (Number.isNaN(t)) return false;
  return Date.now() - t > URGENT_AFTER_MS;
}

export function isInCallQueue(r: Queueable): boolean {
  return r.status === "REQUESTED" && r.requestedAt != null && r.requestedAt !== "";
}

export function requestedAtMs(
  requestedAt: Date | string | null | undefined
): number {
  if (!requestedAt) return Number.POSITIVE_INFINITY;
  const t = new Date(requestedAt).getTime();
  return Number.isNaN(t) ? Number.POSITIVE_INFINITY : t;
}

function compareCallQueue(a: Queueable, b: Queueable): number {
  const ua = isUrgentRequest(a) ? 0 : 1;
  const ub = isUrgentRequest(b) ? 0 : 1;
  if (ua !== ub) return ua - ub;
  const diff = requestedAtMs(a.requestedAt) - requestedAtMs(b.requestedAt);
  return diff !== 0 ? diff : a.id.localeCompare(b.id);
}

export function buildCallQueue<T extends Queueable>(
  requests: T[]
): (T & { callNumber: number })[] {
  return requests
    .filter(isInCallQueue)
    .sort(compareCallQueue)
    .map((r, i) => ({ ...r, callNumber: i + 1 }));
}

export function callNumberById(requests: Queueable[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const item of buildCallQueue(requests)) {
    map.set(item.id, item.callNumber);
  }
  return map;
}

export function getCallNumber(
  requests: Queueable[],
  id: string
): number | null {
  return callNumberById(requests).get(id) ?? null;
}

export function withCallNumbers<T extends Queueable>(
  requests: T[]
): (T & { callNumber: number | null })[] {
  const map = callNumberById(requests);
  return requests.map((r) => ({ ...r, callNumber: map.get(r.id) ?? null }));
}

export const DEFAULT_AVG_RETRIEVAL_MINUTES = 5;

export function estimatePickupMinutes(
  avgMinutes: number,
  callNumber: number
): number {
  const avg = avgMinutes > 0 ? avgMinutes : DEFAULT_AVG_RETRIEVAL_MINUTES;
  return Math.max(1, Math.round(avg * callNumber));
}

export function pickupEtaMinutes(
  status: string,
  callNumber: number | null | undefined,
  avgMinutes: number
): number | null {
  if (status === "REQUESTED" && callNumber != null && callNumber > 0) {
    return estimatePickupMinutes(avgMinutes, callNumber);
  }
  if (status === "RETRIEVING") {
    const avg = avgMinutes > 0 ? avgMinutes : DEFAULT_AVG_RETRIEVAL_MINUTES;
    return Math.max(1, Math.round(avg));
  }
  return null;
}

export function withPickupEtas<T extends Queueable & { callNumber?: number | null }>(
  requests: T[],
  avgMinutes: number
): (T & { etaMinutes: number | null })[] {
  return requests.map((r) => ({
    ...r,
    etaMinutes: pickupEtaMinutes(r.status, r.callNumber ?? null, avgMinutes),
  }));
}

export function withQueueMeta<T extends Queueable>(
  requests: T[],
  avgMinutes: number
): (T & { callNumber: number | null; etaMinutes: number | null })[] {
  return withPickupEtas(withCallNumbers(requests), avgMinutes);
}

/** Ordena operação: fila de chamadas primeiro, depois em busca, prontos e estacionados. */
export function sortOperationalQueue<T extends Queueable>(requests: T[]): T[] {
  const numbers = callNumberById(requests);
  return [...requests].sort((a, b) => {
    const ra = STATUS_RANK[a.status] ?? 99;
    const rb = STATUS_RANK[b.status] ?? 99;
    if (ra !== rb) return ra - rb;
    if (a.status === "REQUESTED") {
      return (numbers.get(a.id) ?? 999) - (numbers.get(b.id) ?? 999);
    }
    return requestedAtMs(a.requestedAt) - requestedAtMs(b.requestedAt);
  });
}
