import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CallNumber } from "@/components/call-number";
import { timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import { MapPin, Megaphone } from "lucide-react";
import { PickupEta } from "@/components/pickup-eta";
import { isUrgentRequest } from "@/lib/queue";

export type CallQueueItem = {
  id: string;
  callNumber: number;
  vehiclePlate: string;
  ticketCode: string;
  spot: string | null;
  requestedAt: string | Date | null;
  establishmentName?: string | null;
  etaMinutes?: number | null;
};

export function CallQueueList({
  items,
  showEstablishment = false,
}: {
  items: CallQueueItem[];
  showEstablishment?: boolean;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <Megaphone className="h-4 w-4 text-primary" />
          Ordem de chamadas
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-1.5 pb-4">
        {items.length === 0 && (
          <p className="py-3 text-center text-sm text-muted-foreground">
            Nenhuma chamada no momento.
          </p>
        )}
        {items.map((item) => {
          const first = item.callNumber === 1;
          const urgent = isUrgentRequest({
            status: "REQUESTED",
            requestedAt: item.requestedAt,
          });
          return (
            <div
              key={item.id}
              className={cn(
                "flex items-center gap-3 rounded-lg border px-3 py-2",
                urgent && "border-red-300",
                first && !urgent && "border-primary bg-primary/5",
                first && urgent && "border-red-400 bg-red-50"
              )}
            >
              <CallNumber n={item.callNumber} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="font-mono text-sm font-bold tracking-tight">
                  {item.vehiclePlate}
                </p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {item.ticketCode}
                  {item.spot ? ` · Vaga ${item.spot}` : ""}
                  {showEstablishment && item.establishmentName
                    ? ` · ${item.establishmentName}`
                    : ""}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-0.5 text-[11px] text-muted-foreground">
                {urgent && (
                  <span className="font-semibold text-red-600">URGENTE</span>
                )}
                {item.spot && (
                  <span className="hidden items-center gap-1 sm:inline-flex">
                    <MapPin className="h-3 w-3" />
                    {item.spot}
                  </span>
                )}
                <span>{timeAgo(item.requestedAt)}</span>
                <PickupEta minutes={item.etaMinutes} />
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
