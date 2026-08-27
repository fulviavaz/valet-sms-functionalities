"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { requestCar, payAndTip } from "./actions";
import { formatBRL, maskPhone } from "@/lib/format";
import { STATUS_LABELS, PAYMENT_METHOD_LABELS } from "@/lib/constants";
import { CallNumber } from "@/components/call-number";
import { PickupEta } from "@/components/pickup-eta";
import {
  Car,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";

type ClientRequest = {
  token: string;
  ticketCode: string;
  status: string;
  establishmentName: string;
  customerName: string | null;
  customerPhone: string;
  vehiclePlate: string;
  vehicleModel: string | null;
  vehicleColor: string | null;
  spot: string | null;
  basePrice: number;
  tipAmount: number;
  paymentStatus: string;
  paymentMethod: string | null;
  photos: string[];
  queuePosition: number | null;
  etaMinutes: number | null;
};

const STEPS = ["PARKED", "REQUESTED", "RETRIEVING", "READY", "DELIVERED"];
const TIP_OPTIONS = [0, 5, 10, 15, 20];
const METHODS = ["PIX", "CREDIT", "DEBIT"];

export function ClientView({ req }: { req: ClientRequest }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [tip, setTip] = useState(10);
  const [method, setMethod] = useState("PIX");

  const currentStep = STEPS.indexOf(req.status);
  const isPaid = req.paymentStatus === "PAID";

  function onRequest() {
    startTransition(async () => {
      const res = await requestCar(req.token);
      if (res.ok) toast.success(res.message ?? "Solicitado!");
      else toast.error(res.message ?? "Erro");
      router.refresh();
    });
  }

  function onPay(formData: FormData) {
    startTransition(async () => {
      const res = await payAndTip(req.token, formData);
      if (res.ok) toast.success(res.message ?? "Pago!");
      else toast.error(res.message ?? "Erro");
      router.refresh();
    });
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-md flex-col gap-4 p-4">
      <div className="flex items-center justify-center py-2">
        <Logo />
      </div>

      {/* Cartão do veículo */}
      <Card className="overflow-hidden">
        <div className="bg-primary px-5 py-4 text-primary-foreground">
          <p className="text-xs opacity-80">{req.establishmentName}</p>
          <div className="mt-1 flex items-center justify-between">
            <div>
              <p className="text-2xl font-bold tracking-tight">
                {req.vehiclePlate}
              </p>
              <p className="text-sm opacity-90">
                {[req.vehicleModel, req.vehicleColor]
                  .filter(Boolean)
                  .join(" · ") || "Veículo"}
              </p>
            </div>
            <Car className="h-9 w-9 opacity-80" />
          </div>
          <p className="mt-2 font-mono text-xs opacity-80">
            Ticket {req.ticketCode}
          </p>
        </div>
        <CardContent className="space-y-1 py-3 text-sm text-muted-foreground">
          {req.spot && (
            <p className="flex items-center gap-2">
              <MapPin className="h-4 w-4" /> Vaga {req.spot}
            </p>
          )}
          <p className="flex items-center gap-2">
            <Clock className="h-4 w-4" /> {maskPhone(req.customerPhone)}
          </p>
        </CardContent>
      </Card>

      {/* Fotos do veículo */}
      {req.photos.length > 0 && (
        <Card>
          <CardContent className="py-4">
            <p className="mb-2 text-sm font-medium">
              Fotos do veículo no recebimento
            </p>
            <div className="grid grid-cols-3 gap-2">
              {req.photos.map((src, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <a key={i} href={src} target="_blank" rel="noreferrer">
                  <img
                    src={src}
                    alt={`Foto ${i + 1}`}
                    className="aspect-square w-full rounded-lg border object-cover"
                  />
                </a>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Linha do tempo */}
      <Card>
        <CardContent className="py-4">
          <div className="space-y-3">
            {STEPS.map((s, i) => {
              const done = i <= currentStep && req.status !== "CANCELLED";
              const isCurrent = i === currentStep;
              return (
                <div key={s} className="flex items-center gap-3">
                  <div
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-full border-2 text-xs",
                      done
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-muted bg-background text-muted-foreground"
                    )}
                  >
                    {done ? <Check className="h-4 w-4" /> : i + 1}
                  </div>
                  <span
                    className={cn(
                      "text-sm",
                      isCurrent
                        ? "font-semibold text-foreground"
                        : done
                          ? "text-foreground"
                          : "text-muted-foreground"
                    )}
                  >
                    {STATUS_LABELS[s]}
                  </span>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Ação principal */}
      {req.status === "PARKED" && (
        <Button size="lg" onClick={onRequest} disabled={pending}>
          {pending ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Car className="mr-2 h-4 w-4" />
          )}
          Solicitar meu veículo
        </Button>
      )}

      {req.status === "REQUESTED" && (
        <Card
          className={
            req.queuePosition === 1
              ? "border-primary bg-primary/5"
              : "border-amber-200 bg-amber-50"
          }
        >
          <CardContent className="flex items-center gap-3 py-4">
            {req.queuePosition != null ? (
              <CallNumber n={req.queuePosition} size="md" />
            ) : (
              <Loader2 className="h-5 w-5 animate-spin text-amber-700" />
            )}
            <div
              className={
                req.queuePosition === 1 ? "text-foreground" : "text-amber-900"
              }
            >
              {req.queuePosition === 1 ? (
                <>
                  <p className="font-medium">Você é o próximo</p>
                  <p className="text-sm text-muted-foreground">
                    Seu veículo é o próximo da fila de chamadas.
                  </p>
                </>
              ) : req.queuePosition != null ? (
                <>
                  <p className="font-medium">
                    Você é o {req.queuePosition}º da fila
                  </p>
                  <p className="text-sm opacity-80">
                    {req.queuePosition - 1 === 1
                      ? "1 veículo à sua frente."
                      : `${req.queuePosition - 1} veículos à sua frente.`}
                  </p>
                </>
              ) : (
                <>
                  <p className="font-medium">Solicitação recebida</p>
                  <p className="text-sm opacity-80">
                    Seu veículo entrou na fila de chamadas.
                  </p>
                </>
              )}
              {req.etaMinutes != null && (
                <p className="mt-1 text-sm">
                  Previsão: <PickupEta minutes={req.etaMinutes} />
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {req.status === "RETRIEVING" && (
        <Card className="border-blue-200 bg-blue-50">
          <CardContent className="flex items-center gap-3 py-4 text-blue-800">
            <Loader2 className="h-5 w-5 animate-spin" />
            <div>
              <p className="font-medium">Seu veículo está a caminho</p>
              <p className="text-sm opacity-80">
                O manobrista está buscando seu carro.
              </p>
              {req.etaMinutes != null && (
                <p className="mt-1 text-sm">
                  Previsão: <PickupEta minutes={req.etaMinutes} />
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {req.status === "READY" && (
        <Card className="border-emerald-200 bg-emerald-50">
          <CardContent className="flex items-center gap-3 py-4 text-emerald-800">
            <CheckCircle2 className="h-5 w-5" />
            <div>
              <p className="font-medium">Seu veículo está pronto!</p>
              <p className="text-sm opacity-80">Aguardando na portaria.</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Pagamento */}
      {!isPaid && req.status !== "CANCELLED" && (
        <Card>
          <CardContent className="space-y-4 py-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Valor do valet</span>
              <span className="font-semibold">{formatBRL(req.basePrice)}</span>
            </div>

            <div>
              <p className="mb-2 flex items-center gap-1.5 text-sm font-medium">
                <Sparkles className="h-4 w-4 text-primary" /> Gorjeta para o
                manobrista
              </p>
              <div className="grid grid-cols-5 gap-2">
                {TIP_OPTIONS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTip(t)}
                    className={cn(
                      "rounded-lg border py-2 text-sm font-medium transition",
                      tip === t
                        ? "border-primary bg-primary text-primary-foreground"
                        : "hover:border-primary"
                    )}
                  >
                    {t === 0 ? "—" : `R$${t}`}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-sm font-medium">Forma de pagamento</p>
              <div className="grid grid-cols-3 gap-2">
                {METHODS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMethod(m)}
                    className={cn(
                      "rounded-lg border py-2 text-xs font-medium transition",
                      method === m
                        ? "border-primary bg-primary text-primary-foreground"
                        : "hover:border-primary"
                    )}
                  >
                    {PAYMENT_METHOD_LABELS[m]}
                  </button>
                ))}
              </div>
            </div>

            <form action={onPay}>
              <input type="hidden" name="tip" value={tip} />
              <input type="hidden" name="method" value={method} />
              <div className="mb-3 flex items-center justify-between border-t pt-3">
                <span className="font-medium">Total</span>
                <span className="text-lg font-bold text-primary">
                  {formatBRL(req.basePrice + tip)}
                </span>
              </div>
              <Button type="submit" size="lg" className="w-full" disabled={pending}>
                {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Pagar {formatBRL(req.basePrice + tip)}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {isPaid && (
        <Card className="border-emerald-200 bg-emerald-50">
          <CardContent className="flex items-center gap-3 py-4 text-emerald-800">
            <CheckCircle2 className="h-5 w-5" />
            <div>
              <p className="font-medium">Pagamento confirmado</p>
              <p className="text-sm opacity-80">
                {formatBRL(req.basePrice + req.tipAmount)} via{" "}
                {PAYMENT_METHOD_LABELS[req.paymentMethod ?? ""] ??
                  req.paymentMethod}
                {req.tipAmount > 0 && ` · gorjeta ${formatBRL(req.tipAmount)}`}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {req.status === "DELIVERED" && (
        <p className="text-center text-sm text-muted-foreground">
          Veículo entregue. Boa viagem! 🚗
        </p>
      )}

      <p className="pb-4 text-center text-xs text-muted-foreground">
        Valet SMS · acompanhamento em tempo real
      </p>
    </div>
  );
}
