"use server";

import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { sendSms, buildClientLink } from "@/lib/sms";
import { generateTicketCode, generateToken, generatePin } from "@/lib/format";
import { RequestStatus } from "@/lib/constants";
import { revalidatePath } from "next/cache";

const OPERATORS = [
  "MANOBRISTA",
  "SUPERVISOR",
  "GERENTE",
  "ATENDENTE",
  "ADMIN_ESTABELECIMENTO",
  "ADMIN_MASTER",
];

export type ActionResult = {
  ok: boolean;
  message?: string;
  link?: string;
  pin?: string;
};

// Aplica template de SMS configurável (se existir) substituindo variáveis.
async function renderSmsTemplate(
  establishmentId: string,
  type: string,
  vars: Record<string, string>,
  fallback: string
): Promise<string> {
  const template = await prisma.smsTemplate.findFirst({
    where: {
      type,
      active: true,
      OR: [{ establishmentId }, { establishmentId: null }],
    },
    orderBy: { establishmentId: { sort: "desc", nulls: "last" } },
  });
  let body = template?.message ?? fallback;
  for (const [key, value] of Object.entries(vars)) {
    body = body.replaceAll(`{${key}}`, value);
  }
  return body;
}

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

  const noPhone = formData.get("noPhone") === "on";
  const customerPhone = noPhone
    ? ""
    : String(formData.get("customerPhone") ?? "").trim();
  const vehiclePlate = String(formData.get("vehiclePlate") ?? "")
    .trim()
    .toUpperCase();
  const vehicleModel = String(formData.get("vehicleModel") ?? "").trim();
  const vehicleColor = String(formData.get("vehicleColor") ?? "").trim();
  const customerName = String(formData.get("customerName") ?? "").trim();
  const spot = String(formData.get("spot") ?? "").trim();

  if (!vehiclePlate) {
    return { ok: false, message: "A placa é obrigatória." };
  }
  if (!noPhone && !customerPhone) {
    return {
      ok: false,
      message:
        "Informe o telefone do cliente ou marque a opção de cliente sem celular.",
    };
  }

  const establishment = await prisma.establishment.findUnique({
    where: { id: establishmentId },
  });

  // Limite de solicitações ativas configurado por estabelecimento
  const maxActive = establishment?.maxActiveRequests ?? 20;
  const activeNow = await prisma.serviceRequest.count({
    where: {
      establishmentId,
      status: { in: ["PARKED", "REQUESTED", "RETRIEVING", "READY"] },
    },
  });
  if (activeNow >= maxActive) {
    return {
      ok: false,
      message: `Limite de ${maxActive} solicitações ativas atingido.`,
    };
  }

  const token = generateToken();
  const ticketCode = generateTicketCode();
  const pinCode = generatePin();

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
      channel: noPhone ? "BALCAO" : "LINK",
      checkedInById: session.userId,
      status: RequestStatus.PARKED,
      accessToken: token,
      tokenExpires: new Date(Date.now() + 12 * 3600000),
      pinCode,
      basePrice: establishment?.basePrice ?? 30,
      photos: photos.length
        ? { create: photos.map((data) => ({ data })) }
        : undefined,
    },
  });

  const link = buildClientLink(token);

  if (customerPhone) {
    const body = await renderSmsTemplate(
      establishmentId,
      "WELCOME",
      {
        nome: customerName || "cliente",
        placa: vehiclePlate,
        modelo: vehicleModel || "veículo",
        ticket: ticketCode,
        link,
      },
      `Ola! Seu veiculo (${vehiclePlate}) foi recebido pelo valet do ${establishment?.name ?? "estabelecimento"}. Ticket ${ticketCode}. Para solicitar e pagar, acesse: ${link}`
    );
    await sendSms({ to: customerPhone, body, link, requestId: request.id });
  }

  revalidatePath("/manobrista");
  revalidatePath("/painel");
  revalidatePath("/supervisor");

  if (!customerPhone) {
    return {
      ok: true,
      message: `Check-in realizado! Ticket ${ticketCode}. Imprima o ticket com o PIN ${pinCode} para o cliente retirar no balcão.`,
      pin: pinCode,
    };
  }
  return {
    ok: true,
    message: `Check-in realizado! Ticket ${ticketCode}. PIN ${pinCode}.`,
    link,
    pin: pinCode,
  };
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
    // Quem inicia a busca passa a ser o designado, se ninguém foi designado antes.
    if (!req.assignedToId) data.assignedToId = session.userId;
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

  // Notifica o cliente nas transições relevantes (usa template se configurado)
  if (req.customerPhone && (next === "RETRIEVING" || next === "READY")) {
    const type = next === "RETRIEVING" ? "ON_WAY" : "READY";
    const fallback =
      next === "RETRIEVING"
        ? `Seu veiculo (${req.vehiclePlate}) esta a caminho! Ticket ${req.ticketCode}.`
        : `Seu veiculo (${req.vehiclePlate}) esta pronto para retirada! Ticket ${req.ticketCode}.`;
    const body = await renderSmsTemplate(
      req.establishmentId,
      type,
      {
        nome: req.customerName ?? "cliente",
        placa: req.vehiclePlate,
        modelo: req.vehicleModel ?? "veículo",
        ticket: req.ticketCode,
        link: buildClientLink(req.accessToken),
      },
      fallback
    );
    await sendSms({ to: req.customerPhone, body, requestId: req.id });
  }

  revalidatePath("/manobrista");
  revalidatePath("/painel");
  revalidatePath("/supervisor");
  return { ok: true, message: "Status atualizado." };
}

// Designa (ou remove a designação de) um manobrista para a solicitação.
export async function assignRequest(
  requestId: string,
  valetId?: string
): Promise<ActionResult> {
  const session = await getSession();
  if (!session || !OPERATORS.includes(session.role)) {
    return { ok: false, message: "Sem permissão." };
  }
  const req = await prisma.serviceRequest.findUnique({
    where: { id: requestId },
    select: { id: true, status: true, assignedToId: true },
  });
  if (!req) return { ok: false, message: "Solicitação não encontrada." };
  if (["DELIVERED", "CANCELLED"].includes(req.status)) {
    return { ok: false, message: "Solicitação já finalizada." };
  }

  const targetId = valetId ?? session.userId;
  if (req.assignedToId === targetId) {
    return { ok: false, message: "Este carro já está designado a você." };
  }

  await prisma.serviceRequest.update({
    where: { id: requestId },
    data: { assignedToId: targetId },
  });

  revalidatePath("/manobrista");
  revalidatePath("/painel");
  revalidatePath("/supervisor");
  return { ok: true, message: "Carro designado." };
}

export async function unassignRequest(requestId: string): Promise<ActionResult> {
  const session = await getSession();
  if (!session || !OPERATORS.includes(session.role)) {
    return { ok: false, message: "Sem permissão." };
  }
  await prisma.serviceRequest.update({
    where: { id: requestId },
    data: { assignedToId: null },
  });
  revalidatePath("/manobrista");
  revalidatePath("/painel");
  revalidatePath("/supervisor");
  return { ok: true, message: "Designação removida." };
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
  if (!req.customerPhone) {
    return {
      ok: false,
      message: "Cliente sem celular cadastrado — use o ticket com PIN.",
    };
  }
  const link = buildClientLink(req.accessToken);
  await sendSms({
    to: req.customerPhone,
    body: `Acesse o acompanhamento do seu veiculo (${req.vehiclePlate}) - Ticket ${req.ticketCode}: ${link}`,
    link,
    requestId: req.id,
  });
  return { ok: true, message: "Link reenviado por SMS.", link };
}
