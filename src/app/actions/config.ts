"use server";

import { prisma } from "@/lib/prisma";
import {
  getSession,
  createSession,
  destroySession,
  hashPassword,
} from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "./requests";

const CAN_CONFIGURE = ["ADMIN_MASTER", "ADMIN_ESTABELECIMENTO"];

function resolveTarget(
  session: { role: string; establishmentId: string | null },
  formId: string | null
): string | null {
  // Admin do estabelecimento só configura o próprio; Master configura qualquer um.
  if (session.role === "ADMIN_MASTER") return formId ?? session.establishmentId;
  return session.establishmentId;
}

/* ---------- Configurações do estabelecimento ---------- */

export async function updateEstablishmentGeneral(
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession();
  if (!session || !CAN_CONFIGURE.includes(session.role)) {
    return { ok: false, message: "Sem permissão." };
  }
  const id = resolveTarget(session, String(formData.get("establishmentId") ?? "") || null);
  if (!id) return { ok: false, message: "Estabelecimento não encontrado." };

  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { ok: false, message: "Nome é obrigatório." };

  await prisma.establishment.update({
    where: { id },
    data: {
      name,
      cnpj: String(formData.get("cnpj") ?? "").trim() || null,
      address: String(formData.get("address") ?? "").trim() || null,
      phone: String(formData.get("phone") ?? "").trim() || null,
    },
  });
  revalidatePath("/painel");
  revalidatePath("/master");
  return { ok: true, message: "Dados gerais atualizados." };
}

export async function updateEstablishmentOperation(
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession();
  if (!session || !CAN_CONFIGURE.includes(session.role)) {
    return { ok: false, message: "Sem permissão." };
  }
  const id = resolveTarget(session, String(formData.get("establishmentId") ?? "") || null);
  if (!id) return { ok: false, message: "Estabelecimento não encontrado." };

  const maxActive = Number(formData.get("maxActiveRequests"));
  if (!maxActive || maxActive < 1 || maxActive > 100) {
    return { ok: false, message: "Limite de solicitações deve ser entre 1 e 100." };
  }
  const autoAccept = formData.get("autoAccept") === "on";

  // Horários por dia da semana (0=Dom..6=Sáb)
  const openingHours: Record<
    string,
    { open: string; close: string; closed: boolean }
  > = {};
  for (let d = 0; d <= 6; d++) {
    openingHours[String(d)] = {
      open: String(formData.get(`open-${d}`) ?? "08:00"),
      close: String(formData.get(`close-${d}`) ?? "22:00"),
      closed: formData.get(`closed-${d}`) === "on",
    };
  }

  await prisma.establishment.update({
    where: { id },
    data: { maxActiveRequests: maxActive, autoAccept, openingHours },
  });
  revalidatePath("/painel");
  revalidatePath("/master");
  return { ok: true, message: "Configurações de operação atualizadas." };
}

export async function updateEstablishmentPayment(
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession();
  if (!session || !CAN_CONFIGURE.includes(session.role)) {
    return { ok: false, message: "Sem permissão." };
  }
  const id = resolveTarget(session, String(formData.get("establishmentId") ?? "") || null);
  if (!id) return { ok: false, message: "Estabelecimento não encontrado." };

  await prisma.establishment.update({
    where: { id },
    data: {
      pixKeyType: String(formData.get("pixKeyType") ?? "").trim() || null,
      pixKey: String(formData.get("pixKey") ?? "").trim() || null,
      bankName: String(formData.get("bankName") ?? "").trim() || null,
      bankAgency: String(formData.get("bankAgency") ?? "").trim() || null,
      bankAccount: String(formData.get("bankAccount") ?? "").trim() || null,
      bankAccountType:
        String(formData.get("bankAccountType") ?? "").trim() || null,
    },
  });
  revalidatePath("/painel");
  revalidatePath("/master");
  return { ok: true, message: "Dados de recebimento atualizados." };
}

/* ---------- Usuários do estabelecimento ---------- */

const ASSIGNABLE_ROLES = [
  "ADMIN_ESTABELECIMENTO",
  "FINANCEIRO",
  "GERENTE",
  "SUPERVISOR",
  "MANOBRISTA",
  "ATENDENTE",
];

function generateTempPassword(): string {
  const chars =
    "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  let pwd = "";
  for (let i = 0; i < 12; i++) {
    pwd += chars[Math.floor(Math.random() * chars.length)];
  }
  return pwd;
}

export async function createEstablishmentUser(
  formData: FormData
): Promise<ActionResult & { tempPassword?: string }> {
  const session = await getSession();
  if (!session || !CAN_CONFIGURE.includes(session.role)) {
    return { ok: false, message: "Sem permissão." };
  }
  const establishmentId = resolveTarget(
    session,
    String(formData.get("establishmentId") ?? "") || null
  );
  if (!establishmentId) {
    return { ok: false, message: "Estabelecimento não encontrado." };
  }

  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const phone = String(formData.get("phone") ?? "").trim();
  const role = String(formData.get("role") ?? "ATENDENTE");

  if (!name || !email) {
    return { ok: false, message: "Nome e e-mail são obrigatórios." };
  }
  if (!ASSIGNABLE_ROLES.includes(role)) {
    return { ok: false, message: "Cargo inválido." };
  }

  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) return { ok: false, message: "E-mail já cadastrado." };

  const tempPassword = generateTempPassword();
  await prisma.user.create({
    data: {
      name,
      email,
      phone: phone || null,
      role,
      passwordHash: await hashPassword(tempPassword),
      establishmentId,
    },
  });

  revalidatePath("/painel");
  revalidatePath("/master");
  return {
    ok: true,
    message: `Usuário ${name} criado.`,
    tempPassword,
  };
}

export async function toggleEstablishmentUser(
  id: string
): Promise<ActionResult> {
  const session = await getSession();
  if (!session || !CAN_CONFIGURE.includes(session.role)) {
    return { ok: false, message: "Sem permissão." };
  }
  const u = await prisma.user.findUnique({ where: { id } });
  if (!u) return { ok: false, message: "Usuário não encontrado." };
  if (u.id === session.userId) {
    return { ok: false, message: "Você não pode desativar a si mesmo." };
  }
  await prisma.user.update({
    where: { id },
    data: { active: !u.active, status: u.active ? "INACTIVE" : "ACTIVE" },
  });
  revalidatePath("/painel");
  revalidatePath("/master");
  return { ok: true, message: "Usuário atualizado." };
}

/* ---------- Impersonation (Entrar como) ---------- */

export async function impersonateEstablishment(
  establishmentId: string
): Promise<ActionResult> {
  const session = await getSession();
  if (!session || session.role !== "ADMIN_MASTER") {
    return { ok: false, message: "Apenas o Admin Master pode entrar como estabelecimento." };
  }

  const admin = await prisma.user.findFirst({
    where: {
      establishmentId,
      role: "ADMIN_ESTABELECIMENTO",
      active: true,
    },
  });
  if (!admin) {
    return {
      ok: false,
      message: "Este estabelecimento não tem admin ativo para impersonar.",
    };
  }

  await createSession({
    userId: admin.id,
    role: admin.role,
    name: admin.name,
    establishmentId: admin.establishmentId,
    impersonatorId: session.userId,
  });

  redirect("/painel");
}

export async function stopImpersonation(): Promise<void> {
  const session = await getSession();
  if (!session?.impersonatorId) {
    redirect("/login");
  }
  const master = await prisma.user.findUnique({
    where: { id: session.impersonatorId },
  });
  if (!master || master.role !== "ADMIN_MASTER" || !master.active) {
    await destroySession();
    redirect("/login");
  }

  await createSession({
    userId: master.id,
    role: master.role,
    name: master.name,
    establishmentId: master.establishmentId,
  });

  redirect("/master");
}
