import "server-only";
import { prisma } from "@/lib/prisma";

type SendSmsInput = {
  to: string;
  body: string;
  link?: string;
  requestId?: string;
};

/**
 * Envia SMS. No modo "demo" (padrão), apenas registra o SMS no banco
 * (tabela SmsLog) — sem custo e sem provider externo. O link fica visível
 * nos painéis para a demonstração.
 *
 * Para enviar SMS reais, defina SMS_PROVIDER=twilio e as credenciais no .env.
 */
export async function sendSms({ to, body, link, requestId }: SendSmsInput) {
  const provider = process.env.SMS_PROVIDER ?? "demo";
  let status = "SENT";

  if (provider === "twilio") {
    try {
      await sendViaTwilio(to, body);
    } catch (err) {
      console.error("[SMS] Falha ao enviar via Twilio:", err);
      status = "FAILED";
    }
  } else {
    // Modo demo: apenas loga no console do servidor.
    console.log(`\n[SMS DEMO] Para: ${to}\n${body}\n`);
  }

  await prisma.smsLog.create({
    data: { to, body, link, requestId, status },
  });

  return { status };
}

async function sendViaTwilio(to: string, body: string) {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER;
  if (!sid || !token || !from) {
    throw new Error("Credenciais Twilio ausentes");
  }
  const url = `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`;
  const params = new URLSearchParams({ To: to, From: from, Body: body });
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params.toString(),
  });
  if (!res.ok) {
    throw new Error(`Twilio respondeu ${res.status}: ${await res.text()}`);
  }
}

export function buildClientLink(token: string): string {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  return `${base}/c/${token}`;
}
