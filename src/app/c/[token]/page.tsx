import { prisma } from "@/lib/prisma";
import { ClientView } from "./client-view";
import { AutoRefresh } from "@/components/auto-refresh";
import { Logo } from "@/components/logo";
import { getClientQueuePosition } from "@/lib/data";
import { Car } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function ClientPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  const req = await prisma.serviceRequest.findUnique({
    where: { accessToken: token },
    include: {
      establishment: { select: { name: true } },
      photos: { select: { data: true }, orderBy: { createdAt: "asc" } },
    },
  });

  if (!req) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center">
        <Logo />
        <Car className="mt-4 h-12 w-12 text-muted-foreground/30" />
        <h1 className="text-xl font-bold">Link inválido</h1>
        <p className="max-w-xs text-sm text-muted-foreground">
          Este link de acompanhamento não foi encontrado. Verifique o SMS
          recebido ou fale com o manobrista.
        </p>
      </div>
    );
  }

  const queue =
    req.status === "REQUESTED" || req.status === "RETRIEVING"
      ? await getClientQueuePosition(req.establishmentId, req.id, req.status)
      : { position: null as number | null, etaMinutes: null as number | null };

  return (
    <>
      <AutoRefresh seconds={6} />
      <ClientView
        req={{
          token,
          ticketCode: req.ticketCode,
          status: req.status,
          establishmentName: req.establishment.name,
          customerName: req.customerName,
          customerPhone: req.customerPhone,
          vehiclePlate: req.vehiclePlate,
          vehicleModel: req.vehicleModel,
          vehicleColor: req.vehicleColor,
          spot: req.spot,
          basePrice: req.basePrice,
          tipAmount: req.tipAmount,
          paymentStatus: req.paymentStatus,
          paymentMethod: req.paymentMethod,
          photos: req.photos.map((p) => p.data),
          queuePosition: queue.position,
          etaMinutes: queue.etaMinutes,
        }}
      />
    </>
  );
}
