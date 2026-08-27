import type { ReactNode } from "react";
import { requireRole } from "@/lib/session";
import { getActiveRequests, getAvgRetrievalMinutes } from "@/lib/data";
import { AutoRefresh } from "@/components/auto-refresh";
import { CallNumber } from "@/components/call-number";
import { PickupEta } from "@/components/pickup-eta";
import { buildCallQueue, isUrgentRequest, withQueueMeta } from "@/lib/queue";
import { timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Car, CheckCircle2, MapPin, Megaphone } from "lucide-react";

export const dynamic = "force-dynamic";

const ALLOWED = [
  "SUPERVISOR",
  "GERENTE",
  "ADMIN_ESTABELECIMENTO",
  "ADMIN_MASTER",
  "ATENDENTE",
];

export default async function ChamadasPage() {
  const session = await requireRole(ALLOWED);
  const scope = { establishmentId: session.establishmentId };
  const [rows, avgMinutes] = await Promise.all([
    getActiveRequests(scope),
    getAvgRetrievalMinutes(scope),
  ]);
  const active = withQueueMeta(rows, avgMinutes);
  const queue = buildCallQueue(active);
  const retrieving = active.filter((r) => r.status === "RETRIEVING");
  const ready = active.filter((r) => r.status === "READY");
  const showEstablishment = !session.establishmentId;

  return (
    <div className="flex h-[calc(100vh-4.5rem)] min-h-[480px] flex-col gap-4 lg:flex-row">
      <AutoRefresh seconds={5} />

      <section className="flex min-h-0 flex-1 flex-col">
        <div className="mb-3 flex items-center gap-2">
          <Megaphone className="h-5 w-5 text-primary" />
          <h1 className="text-lg font-semibold sm:text-xl">Próximas chamadas</h1>
          <span className="rounded-full bg-muted px-2.5 py-0.5 text-sm font-medium">
            {queue.length}
          </span>
        </div>

        {queue.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed text-center">
            <Car className="mb-3 h-14 w-14 text-muted-foreground/30" />
            <p className="text-xl font-semibold">Nenhuma chamada no momento</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Os veículos solicitados aparecerão aqui na ordem da fila.
            </p>
          </div>
        ) : (
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
            {queue.map((r) => {
              const first = r.callNumber === 1;
              const urgent = isUrgentRequest(r);
              return (
                <div
                  key={r.id}
                  className={cn(
                    "flex items-center gap-4 rounded-2xl border p-4 sm:p-5",
                    urgent
                      ? "border-red-400 bg-red-50"
                      : first
                        ? "border-primary bg-primary text-primary-foreground"
                        : "bg-card"
                  )}
                >
                  <CallNumber
                    n={r.callNumber}
                    size={first ? "xl" : "lg"}
                    className={
                      first && !urgent
                        ? "bg-primary-foreground text-primary"
                        : undefined
                    }
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p
                        className={cn(
                          "font-mono font-bold tracking-tight",
                          first ? "text-4xl sm:text-5xl" : "text-2xl sm:text-3xl"
                        )}
                      >
                        {r.vehiclePlate}
                      </p>
                      {urgent && (
                        <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">
                          URGENTE
                        </span>
                      )}
                    </div>
                    <p
                      className={cn(
                        "mt-1 text-sm sm:text-base",
                        first && !urgent
                          ? "opacity-90"
                          : "text-muted-foreground"
                      )}
                    >
                      {r.ticketCode}
                      {r.spot ? ` · Vaga ${r.spot}` : ""}
                      {showEstablishment ? ` · ${r.establishment.name}` : ""}
                      {` · ${timeAgo(r.requestedAt)}`}
                    </p>
                    {r.etaMinutes != null && (
                      <p
                        className={cn(
                          "mt-1 text-sm font-medium sm:text-base",
                          first && !urgent
                            ? "opacity-90"
                            : "text-muted-foreground"
                        )}
                      >
                        <PickupEta
                          minutes={r.etaMinutes}
                          className={
                            first && !urgent
                              ? "text-primary-foreground"
                              : undefined
                          }
                        />
                      </p>
                    )}
                  </div>
                  {r.spot && (
                    <div
                      className={cn(
                        "hidden items-center gap-1 text-sm font-medium sm:flex",
                        first && !urgent
                          ? "opacity-90"
                          : "text-muted-foreground"
                      )}
                    >
                      <MapPin className="h-4 w-4" />
                      {r.spot}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <aside className="flex w-full shrink-0 flex-col gap-4 lg:w-80 xl:w-96">
        <SideList
          title="A caminho"
          empty="Nenhum veículo em busca"
          icon={<Car className="h-4 w-4 text-amber-600" />}
          items={retrieving.map((r) => ({
            id: r.id,
            plate: r.vehiclePlate,
            meta: [
              r.ticketCode,
              r.spot ? `Vaga ${r.spot}` : null,
              showEstablishment ? r.establishment.name : null,
              r.etaMinutes != null ? `≈ ${r.etaMinutes} min` : null,
            ]
              .filter(Boolean)
              .join(" · "),
          }))}
          tone="amber"
        />
        <SideList
          title="Pronto na porta"
          empty="Nenhum veículo na porta"
          icon={<CheckCircle2 className="h-4 w-4 text-emerald-600" />}
          items={ready.map((r) => ({
            id: r.id,
            plate: r.vehiclePlate,
            meta: [
              r.ticketCode,
              r.spot ? `Vaga ${r.spot}` : null,
              showEstablishment ? r.establishment.name : null,
            ]
              .filter(Boolean)
              .join(" · "),
          }))}
          tone="emerald"
        />
      </aside>
    </div>
  );
}

function SideList({
  title,
  empty,
  icon,
  items,
  tone,
}: {
  title: string;
  empty: string;
  icon: ReactNode;
  items: { id: string; plate: string; meta: string }[];
  tone: "amber" | "emerald";
}) {
  return (
    <div
      className={cn(
        "flex min-h-0 flex-1 flex-col rounded-2xl border p-4",
        tone === "amber" && "border-amber-200 bg-amber-50/60",
        tone === "emerald" && "border-emerald-200 bg-emerald-50/60"
      )}
    >
      <div className="mb-3 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          {icon}
          {title}
        </h2>
        <span className="rounded-full bg-background px-2 py-0.5 text-xs font-medium">
          {items.length}
        </span>
      </div>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto">
        {items.length === 0 && (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {empty}
          </p>
        )}
        {items.map((item) => (
          <div
            key={item.id}
            className="rounded-xl border bg-background px-3 py-2.5"
          >
            <p className="font-mono text-lg font-bold tracking-tight">
              {item.plate}
            </p>
            <p className="text-xs text-muted-foreground">{item.meta}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
