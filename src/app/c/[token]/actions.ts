"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/app/actions/requests";

// Cliente solicita o veículo (PARKED -> REQUESTED)
export async function requestCar(token: string): Promise<ActionResult> {
  const req = await prisma.serviceRequest.findUnique({
    where: { accessToken: token },
  });
  if (!req) return { ok: false, message: "Solicitação não encontrada." };
  if (req.status !== "PARKED") {
    return { ok: false, message: "Seu veículo já foi solicitado." };
  }
  await prisma.serviceRequest.update({
    where: { id: req.id },
    data: { status: "REQUESTED", requestedAt: new Date() },
  });
  revalidatePath(`/c/${token}`);
  revalidatePath("/manobrista");
  revalidatePath("/painel");
  return { ok: true, message: "Veículo solicitado! O manobrista já foi avisado." };
}

// Cliente paga e dá gorjeta
export async function payAndTip(
  token: string,
  formData: FormData
): Promise<ActionResult> {
  const req = await prisma.serviceRequest.findUnique({
    where: { accessToken: token },
  });
  if (!req) return { ok: false, message: "Solicitação não encontrada." };
  if (req.paymentStatus === "PAID") {
    return { ok: false, message: "Pagamento já realizado." };
  }
  const method = String(formData.get("method") ?? "PIX");
  const tip = Number(formData.get("tip") ?? 0) || 0;

  await prisma.serviceRequest.update({
    where: { id: req.id },
    data: {
      paymentStatus: "PAID",
      paymentMethod: method,
      tipAmount: tip,
    },
  });
  revalidatePath(`/c/${token}`);
  revalidatePath("/painel");
  revalidatePath("/financeiro");
  return { ok: true, message: "Pagamento confirmado. Obrigado!" };
}
