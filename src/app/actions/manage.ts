"use server";

import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { hashPassword } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "./requests";

export async function createEstablishment(
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession();
  if (!session || session.role !== "ADMIN_MASTER") {
    return { ok: false, message: "Apenas o Admin Master pode criar estabelecimentos." };
  }
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { ok: false, message: "Nome é obrigatório." };

  await prisma.establishment.create({
    data: {
      name,
      cnpj: String(formData.get("cnpj") ?? "").trim() || null,
      address: String(formData.get("address") ?? "").trim() || null,
      phone: String(formData.get("phone") ?? "").trim() || null,
      basePrice: Number(formData.get("basePrice") ?? 30) || 30,
    },
  });
  revalidatePath("/master");
  return { ok: true, message: "Estabelecimento criado." };
}

export async function toggleEstablishment(
  id: string
): Promise<ActionResult> {
  const session = await getSession();
  if (!session || session.role !== "ADMIN_MASTER") {
    return { ok: false, message: "Sem permissão." };
  }
  const est = await prisma.establishment.findUnique({ where: { id } });
  if (!est) return { ok: false, message: "Não encontrado." };
  await prisma.establishment.update({
    where: { id },
    data: { active: !est.active },
  });
  revalidatePath("/master");
  return { ok: true, message: "Status atualizado." };
}

const CAN_MANAGE_VALETS = ["ADMIN_ESTABELECIMENTO", "ADMIN_MASTER"];

export async function createValet(formData: FormData): Promise<ActionResult> {
  const session = await getSession();
  if (!session || !CAN_MANAGE_VALETS.includes(session.role)) {
    return { ok: false, message: "Sem permissão." };
  }
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const phone = String(formData.get("phone") ?? "").trim();
  const password = String(formData.get("password") ?? "").trim() || "123456";

  if (!name || !email) {
    return { ok: false, message: "Nome e e-mail são obrigatórios." };
  }

  let establishmentId = session.establishmentId;
  if (!establishmentId) {
    const first = await prisma.establishment.findFirst({ select: { id: true } });
    establishmentId = first?.id ?? null;
  }
  if (!establishmentId) {
    return { ok: false, message: "Nenhum estabelecimento disponível." };
  }

  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) return { ok: false, message: "E-mail já cadastrado." };

  await prisma.user.create({
    data: {
      name,
      email,
      phone: phone || null,
      passwordHash: await hashPassword(password),
      role: "MANOBRISTA",
      establishmentId,
    },
  });
  revalidatePath("/painel");
  return { ok: true, message: `Manobrista ${name} cadastrado.` };
}

export async function toggleValet(id: string): Promise<ActionResult> {
  const session = await getSession();
  if (!session || !CAN_MANAGE_VALETS.includes(session.role)) {
    return { ok: false, message: "Sem permissão." };
  }
  const u = await prisma.user.findUnique({ where: { id } });
  if (!u) return { ok: false, message: "Não encontrado." };
  await prisma.user.update({ where: { id }, data: { active: !u.active } });
  revalidatePath("/painel");
  return { ok: true, message: "Status atualizado." };
}

export async function updatePricing(
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession();
  if (!session || !CAN_MANAGE_VALETS.includes(session.role)) {
    return { ok: false, message: "Sem permissão." };
  }
  const basePrice = Number(formData.get("basePrice"));
  if (!basePrice || basePrice <= 0) {
    return { ok: false, message: "Informe um preço válido." };
  }
  let establishmentId = session.establishmentId;
  if (!establishmentId) {
    const first = await prisma.establishment.findFirst({ select: { id: true } });
    establishmentId = first?.id ?? null;
  }
  if (!establishmentId) return { ok: false, message: "Estabelecimento não encontrado." };

  await prisma.establishment.update({
    where: { id: establishmentId },
    data: { basePrice },
  });
  revalidatePath("/painel");
  return { ok: true, message: "Preço atualizado." };
}
