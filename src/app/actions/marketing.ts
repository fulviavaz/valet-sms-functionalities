"use server";

import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { sendSms } from "@/lib/sms";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "./requests";

const CAN_MANAGE = ["ADMIN_MASTER", "ADMIN_ESTABELECIMENTO"];
const MAX_CAMPAIGN_RECIPIENTS = 100;

async function resolveEstablishmentId(
  formData: FormData
): Promise<string | null> {
  const session = await getSession();
  if (!session) return null;
  if (session.establishmentId) return session.establishmentId;
  return String(formData.get("establishmentId") ?? "") || null;
}

/* ---------- Templates ---------- */

export async function createSmsTemplate(
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession();
  if (!session || !CAN_MANAGE.includes(session.role)) {
    return { ok: false, message: "Sem permissão." };
  }
  const establishmentId = await resolveEstablishmentId(formData);
  const type = String(formData.get("type") ?? "WELCOME");
  const name = String(formData.get("name") ?? "").trim();
  const message = String(formData.get("message") ?? "").trim();

  if (!name || !message) {
    return { ok: false, message: "Nome e mensagem são obrigatórios." };
  }
  if (!["WELCOME", "ON_WAY", "READY", "CANCELLED", "PROMO"].includes(type)) {
    return { ok: false, message: "Tipo de template inválido." };
  }

  await prisma.smsTemplate.create({
    data: { establishmentId, type, name, message },
  });
  revalidatePath("/master");
  revalidatePath("/painel");
  return { ok: true, message: "Template criado." };
}

export async function updateSmsTemplate(
  id: string,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession();
  if (!session || !CAN_MANAGE.includes(session.role)) {
    return { ok: false, message: "Sem permissão." };
  }
  const name = String(formData.get("name") ?? "").trim();
  const message = String(formData.get("message") ?? "").trim();
  if (!name || !message) {
    return { ok: false, message: "Nome e mensagem são obrigatórios." };
  }
  await prisma.smsTemplate.update({ where: { id }, data: { name, message } });
  revalidatePath("/master");
  revalidatePath("/painel");
  return { ok: true, message: "Template atualizado." };
}

export async function toggleSmsTemplate(id: string): Promise<ActionResult> {
  const session = await getSession();
  if (!session || !CAN_MANAGE.includes(session.role)) {
    return { ok: false, message: "Sem permissão." };
  }
  const t = await prisma.smsTemplate.findUnique({ where: { id } });
  if (!t) return { ok: false, message: "Template não encontrado." };
  await prisma.smsTemplate.update({
    where: { id },
    data: { active: !t.active },
  });
  revalidatePath("/master");
  revalidatePath("/painel");
  return { ok: true, message: "Template atualizado." };
}

export async function deleteSmsTemplate(id: string): Promise<ActionResult> {
  const session = await getSession();
  if (!session || !CAN_MANAGE.includes(session.role)) {
    return { ok: false, message: "Sem permissão." };
  }
  await prisma.smsTemplate.delete({ where: { id } });
  revalidatePath("/master");
  revalidatePath("/painel");
  return { ok: true, message: "Template removido." };
}

/* ---------- Campanhas ---------- */

export async function createCampaign(
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession();
  if (!session || !CAN_MANAGE.includes(session.role)) {
    return { ok: false, message: "Sem permissão." };
  }
  const establishmentId = await resolveEstablishmentId(formData);
  const name = String(formData.get("name") ?? "").trim();
  const type = String(formData.get("type") ?? "PROMOTION");
  const audience = String(formData.get("audience") ?? "ALL");
  const message = String(formData.get("message") ?? "").trim();
  const scheduledAtStr = String(formData.get("scheduledAt") ?? "");

  if (!name || !message) {
    return { ok: false, message: "Nome e mensagem são obrigatórios." };
  }

  const scheduledAt = scheduledAtStr ? new Date(scheduledAtStr) : null;
  await prisma.smsCampaign.create({
    data: {
      establishmentId,
      name,
      type,
      audience,
      message,
      scheduledAt,
      status: scheduledAt ? "SCHEDULED" : "DRAFT",
    },
  });
  revalidatePath("/master");
  revalidatePath("/painel");
  return { ok: true, message: scheduledAt ? "Campanha agendada." : "Campanha criada como rascunho." };
}

// Envia a campanha agora para os clientes do estabelecimento (telefones únicos).
export async function sendCampaign(id: string): Promise<ActionResult> {
  const session = await getSession();
  if (!session || !CAN_MANAGE.includes(session.role)) {
    return { ok: false, message: "Sem permissão." };
  }
  const campaign = await prisma.smsCampaign.findUnique({ where: { id } });
  if (!campaign) return { ok: false, message: "Campanha não encontrada." };
  if (campaign.status === "SENT") {
    return { ok: false, message: "Campanha já enviada." };
  }
  if (campaign.status === "CANCELLED") {
    return { ok: false, message: "Campanha cancelada." };
  }

  // Público: telefones únicos dos atendimentos do estabelecimento
  const since = new Date();
  if (campaign.audience === "FREQUENT") since.setDate(since.getDate() - 30);
  else if (campaign.audience === "INACTIVE") since.setDate(since.getDate() - 180);
  else since.setFullYear(since.getFullYear() - 1);

  const requests = await prisma.serviceRequest.findMany({
    where: {
      ...(campaign.establishmentId
        ? { establishmentId: campaign.establishmentId }
        : {}),
      checkedInAt: { gte: since },
      customerPhone: { not: "" },
    },
    select: { customerPhone: true },
    distinct: ["customerPhone"],
    take: MAX_CAMPAIGN_RECIPIENTS,
  });

  let phones = requests.map((r) => r.customerPhone).filter(Boolean);
  if (campaign.audience === "INACTIVE") {
    // Inativos: clientes sem atendimento nos últimos 30 dias
    const recent = new Date();
    recent.setDate(recent.getDate() - 30);
    const recentRows = await prisma.serviceRequest.findMany({
      where: {
        ...(campaign.establishmentId
          ? { establishmentId: campaign.establishmentId }
          : {}),
        checkedInAt: { gte: recent },
      },
      select: { customerPhone: true },
      distinct: ["customerPhone"],
    });
    const recentSet = new Set(recentRows.map((r) => r.customerPhone));
    phones = phones.filter((p) => !recentSet.has(p));
  }

  if (phones.length === 0) {
    return { ok: false, message: "Nenhum destinatário encontrado para este público." };
  }

  await Promise.all(
    phones.map((to) => sendSms({ to, body: campaign.message }))
  );

  await prisma.smsCampaign.update({
    where: { id },
    data: { status: "SENT", sentAt: new Date(), sentCount: phones.length },
  });

  revalidatePath("/master");
  revalidatePath("/painel");
  return { ok: true, message: `Campanha enviada para ${phones.length} cliente(s).` };
}

export async function cancelCampaign(id: string): Promise<ActionResult> {
  const session = await getSession();
  if (!session || !CAN_MANAGE.includes(session.role)) {
    return { ok: false, message: "Sem permissão." };
  }
  const campaign = await prisma.smsCampaign.findUnique({ where: { id } });
  if (!campaign) return { ok: false, message: "Campanha não encontrada." };
  if (campaign.status === "SENT") {
    return { ok: false, message: "Campanha já enviada não pode ser cancelada." };
  }
  await prisma.smsCampaign.update({
    where: { id },
    data: { status: "CANCELLED" },
  });
  revalidatePath("/master");
  revalidatePath("/painel");
  return { ok: true, message: "Campanha cancelada." };
}
