import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusBadge } from "@/components/status-badge";
import { formatBRL, formatDateTime, maskPhone } from "@/lib/format";

type Row = {
  id: string;
  ticketCode: string;
  vehiclePlate: string;
  vehicleModel: string | null;
  customerPhone: string;
  status: string;
  basePrice: number;
  tipAmount: number;
  paymentStatus: string;
  checkedInAt: Date | string;
  checkedInBy?: { name: string } | null;
  establishment?: { name: string } | null;
};

export function RequestsTable({
  rows,
  showEstablishment = false,
}: {
  rows: Row[];
  showEstablishment?: boolean;
}) {
  return (
    <div className="overflow-x-auto rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Ticket</TableHead>
            <TableHead>Veículo</TableHead>
            {showEstablishment && <TableHead>Estabelecimento</TableHead>}
            <TableHead>Cliente</TableHead>
            <TableHead>Manobrista</TableHead>
            <TableHead>Check-in</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Total</TableHead>
            <TableHead>Pgto</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 && (
            <TableRow>
              <TableCell
                colSpan={showEstablishment ? 9 : 8}
                className="py-8 text-center text-muted-foreground"
              >
                Sem registros.
              </TableCell>
            </TableRow>
          )}
          {rows.map((r) => (
            <TableRow key={r.id}>
              <TableCell className="font-mono text-xs">{r.ticketCode}</TableCell>
              <TableCell>
                <div className="font-medium">{r.vehiclePlate}</div>
                <div className="text-xs text-muted-foreground">
                  {r.vehicleModel ?? "—"}
                </div>
              </TableCell>
              {showEstablishment && (
                <TableCell className="text-sm">
                  {r.establishment?.name ?? "—"}
                </TableCell>
              )}
              <TableCell className="text-sm">
                {maskPhone(r.customerPhone)}
              </TableCell>
              <TableCell className="text-sm">
                {r.checkedInBy?.name ?? "—"}
              </TableCell>
              <TableCell className="text-sm">
                {formatDateTime(r.checkedInAt)}
              </TableCell>
              <TableCell>
                <StatusBadge status={r.status} />
              </TableCell>
              <TableCell className="text-right font-medium">
                {formatBRL(r.basePrice + r.tipAmount)}
              </TableCell>
              <TableCell>
                <span
                  className={
                    r.paymentStatus === "PAID"
                      ? "text-xs font-medium text-emerald-600"
                      : "text-xs font-medium text-amber-600"
                  }
                >
                  {r.paymentStatus === "PAID" ? "Pago" : "Pendente"}
                </span>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

// Mapeia um registro do Prisma para o formato do board de operação.
export function toBoardRequest(r: {
  id: string;
  ticketCode: string;
  status: string;
  customerName: string | null;
  customerPhone: string;
  vehiclePlate: string;
  vehicleModel: string | null;
  vehicleColor: string | null;
  spot: string | null;
  basePrice: number;
  tipAmount: number;
  paymentStatus: string;
  checkedInAt: Date;
  requestedAt?: Date | null;
  pinCode?: string | null;
  assignedToId?: string | null;
  assignedTo?: { name: string } | null;
  checkedInBy?: { name: string } | null;
  establishment?: { name: string } | null;
  callNumber?: number | null;
  etaMinutes?: number | null;
}) {
  return {
    id: r.id,
    ticketCode: r.ticketCode,
    status: r.status,
    customerName: r.customerName,
    customerPhone: r.customerPhone,
    vehiclePlate: r.vehiclePlate,
    vehicleModel: r.vehicleModel,
    vehicleColor: r.vehicleColor,
    spot: r.spot,
    basePrice: r.basePrice,
    tipAmount: r.tipAmount,
    paymentStatus: r.paymentStatus,
    checkedInAt: r.checkedInAt.toISOString(),
    requestedAt: r.requestedAt ? r.requestedAt.toISOString() : null,
    pinCode: r.pinCode ?? null,
    assignedToId: r.assignedToId ?? null,
    assignedToName: r.assignedTo?.name ?? null,
    valetName: r.checkedInBy?.name ?? null,
    establishmentName: r.establishment?.name ?? null,
    callNumber: r.callNumber ?? null,
    etaMinutes: r.etaMinutes ?? null,
  };
}
