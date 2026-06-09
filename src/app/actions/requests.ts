"use server";

import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { sendSms, buildClientLink } from "@/lib/sms";
import { generateTicketCode, generateToken } from "@/lib/format";
import { RequestStatus } from "@/lib/constants";
import { revalidatePath } from "next/cache";

const OPERATORS = [
  "MANOBRISTA",
  "SUPERVISOR",
  "ADMIN_ESTABELECIMENTO",
  "ADMIN_MASTER",
];

export type ActionResult = { ok: boolean; message?: string; link?: string };

async function getEstablishmentId(): Promise<string | null> {
  const session = await getSession();
  if (!session) return null;
  if (session.establishmentId) return session.establishmentId;
  // Admin Master sem estabelecimento: usa o primeiro disponível (demo)
  const first = await prisma.establishment.findFirst({
    where: { active: true },
    select: { id: true },
  });
  return first?.id ?? null;
}

export async function checkInVehicle(formData: FormData): Promise<ActionResult> {
  const session = await getSession();
  if (!session || !OPERATORS.includes(session.role)) {
    return { ok: false, message: "Sem permissão." };
  }

  const establishmentId = await getEstablishmentId();
  if (!establishmentId) {
    return { ok: false, message: "Estabelecimento não encontrado." };
  }

  const customerPhone = String(formData.get("customerPhone") ?? "").trim();
  const vehiclePlate = String(formData.get("vehiclePlate") ?? "")
    .trim()
    .toUpperCase();
  const vehicleModel = String(formData.get("vehicleModel") ?? "").trim();
  const vehicleColor = String(formData.get("vehicleColor") ?? "").trim();
  const customerName = String(formData.get("customerName") ?? "").trim();
  const spot = String(formData.get("spot") ?? "").trim();

  if (!customerPhone || !vehiclePlate) {
    return { ok: false, message: "Telefone do cliente e placa são obrigatórios." };
  }

  const establishment = await prisma.establishment.findUnique({
    where: { id: establishmentId },
  });

  const token = generateToken();
  const ticketCode = generateTicketCode();

  // Fotos do veículo (data URLs compactadas no cliente)
  const photos = formData
    .getAll("photos")
    .map((p) => String(p))
    .filter((p) => p.startsWith("data:image"));

  const request = await prisma.serviceRequest.create({
    data: {
      ticketCode,
      establishmentId,
      customerName: customerName || null,
      customerPhone,
      vehiclePlate,
      vehicleModel: vehicleModel || null,
      vehicleColor: vehicleColor || null,
      spot: spot || null,
      checkedInById: session.userId,
      status: RequestStatus.PARKED,
      accessToken: token,
      tokenExpires: new Date(Date.now() + 12 * 3600000),
      basePrice: establishment?.basePrice ?? 30,
      photos: photos.length
        ? { create: photos.map((data) => ({ data })) }
        : undefined,
    },
  });

  const link = buildClientLink(token);
  await sendSms({
    to: customerPhone,
    body: `Ola! Seu veiculo (${vehiclePlate}) foi recebido pelo valet do ${establishment?.name ?? "estabelecimento"}. Ticket ${ticketCode}. Para solicitar e pagar, acesse: ${link}`,
    link,
    requestId: request.id,
  });

  revalidatePath("/manobrista");
  revalidatePath("/painel");
  revalidatePath("/supervisor");
  return { ok: true, message: `Check-in realizado! Ticket ${ticketCode}.`, link };
}

const FLOW: Record<string, string> = {
  PARKED: "RETRIEVING",
  REQUESTED: "RETRIEVING",
  RETRIEVING: "READY",
  READY: "DELIVERED",
};

export async function advanceStatus(
  requestId: string
): Promise<ActionResult> {
  const session = await getSession();
  if (!session || !OPERATORS.includes(session.role)) {
    return { ok: false, message: "Sem permissão." };
  }

  const req = await prisma.serviceRequest.findUnique({
    where: { id: requestId },
  });
  if (!req) return { ok: false, message: "Solicitação não encontrada." };

  const next = FLOW[req.status];
  if (!next) {
    return { ok: false, message: "Não é possível avançar este status." };
  }

  const data: Record<string, unknown> = { status: next };
  if (next === "RETRIEVING") {
    data.retrievingAt = new Date();
    data.retrievedById = session.userId;
    if (!req.requestedAt) data.requestedAt = new Date();
  }
  if (next === "READY") data.readyAt = new Date();
  if (next === "DELIVERED") {
    data.deliveredAt = new Date();
    // Em demo: se ainda não pago, marca como pago em dinheiro na entrega.
    if (req.paymentStatus !== "PAID") {
      data.paymentStatus = "PAID";
      data.paymentMethod = "CASH";
    }
  }

  await prisma.serviceRequest.update({ where: { id: requestId }, data });

  revalidatePath("/manobrista");
  revalidatePath("/painel");
  revalidatePath("/supervisor");
  return { ok: true, message: "Status atualizado." };
}

export async function cancelRequest(requestId: string): Promise<ActionResult> {
  const session = await getSession();
  if (!session || !OPERATORS.includes(session.role)) {
    return { ok: false, message: "Sem permissão." };
  }
  await prisma.serviceRequest.update({
    where: { id: requestId },
    data: { status: "CANCELLED" },
  });
  revalidatePath("/manobrista");
  revalidatePath("/painel");
  return { ok: true, message: "Solicitação cancelada." };
}

// Reenvia o link por SMS ao cliente
export async function resendLink(requestId: string): Promise<ActionResult> {
  const session = await getSession();
  if (!session || !OPERATORS.includes(session.role)) {
    return { ok: false, message: "Sem permissão." };
  }
  const req = await prisma.serviceRequest.findUnique({
    where: { id: requestId },
    include: { establishment: { select: { name: true } } },
  });
  if (!req) return { ok: false, message: "Solicitação não encontrada." };
  const link = buildClientLink(req.accessToken);
  await sendSms({
    to: req.customerPhone,
    body: `Acesse o acompanhamento do seu veiculo (${req.vehiclePlate}) - Ticket ${req.ticketCode}: ${link}`,
    link,
    requestId: req.id,
  });
  return { ok: true, message: "Link reenviado por SMS.", link };
}
