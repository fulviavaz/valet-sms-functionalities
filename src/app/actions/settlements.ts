"use server";

import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getPendingBalance } from "@/lib/finance";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "./requests";

// Gera uma liquidação do período pendente (desde a última) para o estabelecimento.
export async function generateSettlement(
  establishmentId: string
): Promise<ActionResult> {
  const session = await getSession();
  if (!session || session.role !== "ADMIN_MASTER") {
    return { ok: false, message: "Apenas o Admin Master pode gerar liquidações." };
  }

  const balance = await getPendingBalance(establishmentId);
  if (balance.gross <= 0) {
    return { ok: false, message: "Não há receita pendente de liquidação." };
  }

  await prisma.settlement.create({
    data: {
      establishmentId,
      periodStart: balance.since,
      periodEnd: new Date(),
      grossAmount: balance.gross,
      feeAmount: balance.fee,
      netAmount: balance.net,
      requestCount: balance.requestCount,
      description: `Liquidação do período (taxa ${balance.feePct}%)`,
    },
  });

  revalidatePath("/master");
  revalidatePath("/financeiro");
  return { ok: true, message: "Liquidação gerada (pendente de pagamento)." };
}

// Estabelecimento solicita liquidação antecipada do saldo pendente.
export async function requestEarlySettlement(
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession();
  const allowed = ["ADMIN_ESTABELECIMENTO", "FINANCEIRO", "ADMIN_MASTER"];
  if (!session || !allowed.includes(session.role)) {
    return { ok: false, message: "Sem permissão." };
  }

  const establishmentId =
    session.establishmentId ??
    (String(formData.get("establishmentId") ?? "") || null);
  if (!establishmentId) {
    return { ok: false, message: "Estabelecimento não encontrado." };
  }

  const description = String(formData.get("description") ?? "").trim().slice(0, 500);
  const balance = await getPendingBalance(establishmentId);
  if (balance.gross <= 0) {
    return { ok: false, message: "Não há saldo pendente para antecipar." };
  }

  await prisma.settlement.create({
    data: {
      establishmentId,
      periodStart: balance.since,
      periodEnd: new Date(),
      grossAmount: balance.gross,
      feeAmount: balance.fee,
      netAmount: balance.net,
      requestCount: balance.requestCount,
      requestedEarly: true,
      description:
        description || `Liquidação antecipada solicitada (taxa ${balance.feePct}%)`,
    },
  });

  revalidatePath("/painel");
  revalidatePath("/financeiro");
  revalidatePath("/master");
  return {
    ok: true,
    message: "Liquidação antecipada solicitada. Processamento em 1 dia útil.",
  };
}

// Avança status: PENDING -> PROCESSING -> PAID (com método) ou marca FAILED.
export async function advanceSettlement(
  id: string,
  options?: { method?: string; fail?: boolean }
): Promise<ActionResult> {
  const session = await getSession();
  if (!session || session.role !== "ADMIN_MASTER") {
    return { ok: false, message: "Apenas o Admin Master pode processar liquidações." };
  }
  const s = await prisma.settlement.findUnique({ where: { id } });
  if (!s) return { ok: false, message: "Liquidação não encontrada." };

  if (options?.fail) {
    if (s.status === "PAID") {
      return { ok: false, message: "Liquidação já paga." };
    }
    await prisma.settlement.update({
      where: { id },
      data: { status: "FAILED" },
    });
    revalidatePath("/master");
    return { ok: true, message: "Liquidação marcada como falha." };
  }

  if (s.status === "PENDING") {
    await prisma.settlement.update({
      where: { id },
      data: { status: "PROCESSING" },
    });
    revalidatePath("/master");
    return { ok: true, message: "Liquidação em processamento." };
  }

  if (s.status === "PROCESSING") {
    const method = options?.method === "TED" ? "TED" : "PIX";
    await prisma.settlement.update({
      where: { id },
      data: {
        status: "PAID",
        method,
        transactionId: `TX-${Date.now().toString(36).toUpperCase()}`,
        paidAt: new Date(),
      },
    });
    revalidatePath("/master");
    revalidatePath("/financeiro");
    return { ok: true, message: `Liquidação paga via ${method}.` };
  }

  return { ok: false, message: "Esta liquidação não pode ser avançada." };
}
