"use server";

import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getPendingBalance } from "@/lib/finance";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "./requests";

const CAN_REQUEST = ["ADMIN_ESTABELECIMENTO", "FINANCEIRO", "ADMIN_MASTER"];
const MIN_TRANSFER = 10;

export async function createTransferRequest(
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession();
  if (!session || !CAN_REQUEST.includes(session.role)) {
    return { ok: false, message: "Sem permissão." };
  }

  let establishmentId = session.establishmentId;
  if (!establishmentId) {
    establishmentId = String(formData.get("establishmentId") ?? "") || null;
  }
  if (!establishmentId) {
    return { ok: false, message: "Estabelecimento não encontrado." };
  }

  const beneficiary = String(formData.get("beneficiary") ?? "").trim();
  const amount = Number(formData.get("amount"));
  const pixKey = String(formData.get("pixKey") ?? "").trim();
  const bankName = String(formData.get("bankName") ?? "").trim();
  const bankAgency = String(formData.get("bankAgency") ?? "").trim();
  const bankAccount = String(formData.get("bankAccount") ?? "").trim();
  const accountType = String(formData.get("accountType") ?? "CORRENTE");
  const notes = String(formData.get("notes") ?? "").trim().slice(0, 500);

  if (!beneficiary) return { ok: false, message: "Informe o beneficiário." };
  if (!amount || amount < MIN_TRANSFER) {
    return { ok: false, message: `Valor mínimo de repasse é R$ ${MIN_TRANSFER},00.` };
  }
  if (!pixKey && (!bankName || !bankAgency || !bankAccount)) {
    return {
      ok: false,
      message: "Informe a chave PIX ou os dados bancários completos.",
    };
  }

  const balance = await getPendingBalance(establishmentId);
  if (amount > balance.available) {
    return {
      ok: false,
      message: `Valor acima do saldo disponível (R$ ${balance.available.toFixed(2)}).`,
    };
  }

  await prisma.transferRequest.create({
    data: {
      establishmentId,
      beneficiary,
      amount,
      pixKey: pixKey || null,
      bankName: bankName || null,
      bankAgency: bankAgency || null,
      bankAccount: bankAccount || null,
      accountType,
      notes: notes || null,
      requestedById: session.userId,
    },
  });

  revalidatePath("/painel");
  revalidatePath("/financeiro");
  revalidatePath("/master");
  return {
    ok: true,
    message: "Repasse solicitado. Análise em até 2 dias úteis.",
  };
}

export async function approveTransfer(id: string): Promise<ActionResult> {
  const session = await getSession();
  if (!session || session.role !== "ADMIN_MASTER") {
    return { ok: false, message: "Apenas o Admin Master pode aprovar repasses." };
  }
  const t = await prisma.transferRequest.findUnique({ where: { id } });
  if (!t) return { ok: false, message: "Repasse não encontrado." };
  if (t.status !== "PENDING") {
    return { ok: false, message: "Apenas repasses pendentes podem ser aprovados." };
  }
  await prisma.transferRequest.update({
    where: { id },
    data: {
      status: "APPROVED",
      processedById: session.userId,
      processedAt: new Date(),
    },
  });
  revalidatePath("/master");
  return { ok: true, message: "Repasse aprovado." };
}

export async function rejectTransfer(
  id: string,
  reason: string
): Promise<ActionResult> {
  const session = await getSession();
  if (!session || session.role !== "ADMIN_MASTER") {
    return { ok: false, message: "Apenas o Admin Master pode rejeitar repasses." };
  }
  const cleanReason = reason.trim().slice(0, 500);
  if (!cleanReason) {
    return { ok: false, message: "Informe o motivo da rejeição." };
  }
  const t = await prisma.transferRequest.findUnique({ where: { id } });
  if (!t) return { ok: false, message: "Repasse não encontrado." };
  if (t.status !== "PENDING") {
    return { ok: false, message: "Apenas repasses pendentes podem ser rejeitados." };
  }
  await prisma.transferRequest.update({
    where: { id },
    data: {
      status: "REJECTED",
      rejectionReason: cleanReason,
      processedById: session.userId,
      processedAt: new Date(),
    },
  });
  revalidatePath("/master");
  return { ok: true, message: "Repasse rejeitado." };
}

export async function markTransferPaid(id: string): Promise<ActionResult> {
  const session = await getSession();
  if (!session || session.role !== "ADMIN_MASTER") {
    return { ok: false, message: "Apenas o Admin Master pode marcar como pago." };
  }
  const t = await prisma.transferRequest.findUnique({ where: { id } });
  if (!t) return { ok: false, message: "Repasse não encontrado." };
  if (t.status !== "APPROVED") {
    return { ok: false, message: "Aprove o repasse antes de marcar como pago." };
  }
  await prisma.transferRequest.update({
    where: { id },
    data: {
      status: "PAID",
      processedById: session.userId,
      processedAt: new Date(),
    },
  });
  revalidatePath("/master");
  return { ok: true, message: "Repasse marcado como pago." };
}
