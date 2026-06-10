"use server";

import { prisma } from "@/lib/prisma";
import { getSession, hashPassword } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "./requests";

const ADMINS = ["ADMIN_ESTABELECIMENTO", "ADMIN_MASTER"];
const OPERATORS = [
  "MANOBRISTA",
  "SUPERVISOR",
  "GERENTE",
  "ATENDENTE",
  "ADMIN_ESTABELECIMENTO",
  "ADMIN_MASTER",
];

const PAYMENT_METHODS = ["CASH", "PIX", "CREDIT", "DEBIT"];

async function resolveEstablishmentId(
  sessionEstId: string | null
): Promise<string | null> {
  if (sessionEstId) return sessionEstId;
  const first = await prisma.establishment.findFirst({ select: { id: true } });
  return first?.id ?? null;
}

// Pagamento no balcão / manual
export async function markOfflinePayment(
  requestId: string,
  method = "CASH"
): Promise<ActionResult> {
  const session = await getSession();
  if (!session || !OPERATORS.includes(session.role)) {
    return { ok: false, message: "Sem permissão." };
  }
  if (!PAYMENT_METHODS.includes(method)) {
    return { ok: false, message: "Método de pagamento inválido." };
  }
  const req = await prisma.serviceRequest.findUnique({ where: { id: requestId } });
  if (!req) return { ok: false, message: "Solicitação não encontrada." };
  if (req.paymentStatus === "PAID") {
    return { ok: false, message: "Já está pago." };
  }
  if (req.status === "CANCELLED") {
    return { ok: false, message: "Solicitação cancelada." };
  }
  await prisma.serviceRequest.update({
    where: { id: requestId },
    data: { paymentStatus: "PAID", paymentMethod: method, offlinePayment: true },
  });
  revalidatePath("/painel");
  revalidatePath("/supervisor");
  revalidatePath("/financeiro");
  return { ok: true, message: "Pagamento offline registrado." };
}

/* ---------- Preços ---------- */

export async function updatePlatformFee(
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession();
  if (!session || !ADMINS.includes(session.role)) {
    return { ok: false, message: "Sem permissão." };
  }
  const fee = Number(formData.get("platformFeePct"));
  if (isNaN(fee) || fee < 0 || fee > 100) {
    return { ok: false, message: "Informe uma taxa válida (0-100)." };
  }
  const estId = await resolveEstablishmentId(session.establishmentId);
  if (!estId) return { ok: false, message: "Estabelecimento não encontrado." };
  await prisma.establishment.update({
    where: { id: estId },
    data: { platformFeePct: fee },
  });
  revalidatePath("/painel");
  return { ok: true, message: "Taxa da plataforma atualizada." };
}

export async function createPriceRule(
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession();
  if (!session || !ADMINS.includes(session.role)) {
    return { ok: false, message: "Sem permissão." };
  }
  const estId = await resolveEstablishmentId(session.establishmentId);
  if (!estId) return { ok: false, message: "Estabelecimento não encontrado." };

  const name = String(formData.get("name") ?? "").trim();
  const basePrice = Number(formData.get("basePrice"));
  const multiplier = Number(formData.get("multiplier") ?? 1) || 1;
  const weekdays = String(formData.get("weekdays") ?? "0,1,2,3,4,5,6");
  const startTime = String(formData.get("startTime") ?? "00:00");
  const endTime = String(formData.get("endTime") ?? "23:59");

  if (!name || !basePrice || basePrice <= 0) {
    return { ok: false, message: "Nome e preço base são obrigatórios." };
  }
  await prisma.priceRule.create({
    data: { establishmentId: estId, name, basePrice, multiplier, weekdays, startTime, endTime },
  });
  revalidatePath("/painel");
  return { ok: true, message: "Regra de preço criada." };
}

export async function togglePriceRule(id: string): Promise<ActionResult> {
  const session = await getSession();
  if (!session || !ADMINS.includes(session.role))
    return { ok: false, message: "Sem permissão." };
  const r = await prisma.priceRule.findUnique({ where: { id } });
  if (!r) return { ok: false, message: "Não encontrada." };
  await prisma.priceRule.update({ where: { id }, data: { active: !r.active } });
  revalidatePath("/painel");
  return { ok: true, message: "Regra atualizada." };
}

export async function deletePriceRule(id: string): Promise<ActionResult> {
  const session = await getSession();
  if (!session || !ADMINS.includes(session.role))
    return { ok: false, message: "Sem permissão." };
  await prisma.priceRule.delete({ where: { id } });
  revalidatePath("/painel");
  return { ok: true, message: "Regra removida." };
}

export async function createSpecialDate(
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession();
  if (!session || !ADMINS.includes(session.role))
    return { ok: false, message: "Sem permissão." };
  const estId = await resolveEstablishmentId(session.establishmentId);
  if (!estId) return { ok: false, message: "Estabelecimento não encontrado." };

  const name = String(formData.get("name") ?? "").trim();
  const dateStr = String(formData.get("date") ?? "");
  const multiplier = Number(formData.get("multiplier") ?? 1.5) || 1.5;
  if (!name || !dateStr) {
    return { ok: false, message: "Nome e data são obrigatórios." };
  }
  await prisma.specialDate.create({
    data: { establishmentId: estId, name, date: new Date(dateStr), multiplier },
  });
  revalidatePath("/painel");
  return { ok: true, message: "Data especial adicionada." };
}

export async function toggleSpecialDate(id: string): Promise<ActionResult> {
  const session = await getSession();
  if (!session || !ADMINS.includes(session.role))
    return { ok: false, message: "Sem permissão." };
  const s = await prisma.specialDate.findUnique({ where: { id } });
  if (!s) return { ok: false, message: "Não encontrada." };
  await prisma.specialDate.update({ where: { id }, data: { active: !s.active } });
  revalidatePath("/painel");
  return { ok: true, message: "Data atualizada." };
}

export async function deleteSpecialDate(id: string): Promise<ActionResult> {
  const session = await getSession();
  if (!session || !ADMINS.includes(session.role))
    return { ok: false, message: "Sem permissão." };
  await prisma.specialDate.delete({ where: { id } });
  revalidatePath("/painel");
  return { ok: true, message: "Data removida." };
}

/* ---------- Equipe ---------- */

export async function createTeamMember(
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession();
  if (!session || !ADMINS.includes(session.role)) {
    return { ok: false, message: "Sem permissão." };
  }
  const estId = await resolveEstablishmentId(session.establishmentId);
  if (!estId) return { ok: false, message: "Estabelecimento não encontrado." };

  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const phone = String(formData.get("phone") ?? "").trim();
  const sector = String(formData.get("sector") ?? "").trim();
  const role = String(formData.get("role") ?? "MANOBRISTA");
  const password = String(formData.get("password") ?? "").trim() || "123456";

  if (!name || !email) {
    return { ok: false, message: "Nome e e-mail são obrigatórios." };
  }
  if (!["MANOBRISTA", "SUPERVISOR"].includes(role)) {
    return { ok: false, message: "Função inválida." };
  }
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) return { ok: false, message: "E-mail já cadastrado." };

  await prisma.user.create({
    data: {
      name,
      email,
      phone: phone || null,
      sector: sector || null,
      passwordHash: await hashPassword(password),
      role,
      status: "PENDING",
      establishmentId: estId,
    },
  });
  revalidatePath("/painel");
  return { ok: true, message: `${name} adicionado (pendente).` };
}

export async function setTeamMemberStatus(
  id: string,
  status: string
): Promise<ActionResult> {
  const session = await getSession();
  if (!session || !ADMINS.includes(session.role)) {
    return { ok: false, message: "Sem permissão." };
  }
  if (!["ACTIVE", "PENDING", "INACTIVE"].includes(status)) {
    return { ok: false, message: "Status inválido." };
  }
  await prisma.user.update({
    where: { id },
    data: { status, active: status === "ACTIVE" },
  });
  revalidatePath("/painel");
  return { ok: true, message: "Status atualizado." };
}
