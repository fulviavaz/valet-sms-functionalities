"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { impersonateEstablishment } from "@/app/actions/config";
import { Loader2, LogIn } from "lucide-react";

export function ImpersonateButton({
  establishmentId,
  size = "sm",
}: {
  establishmentId: string;
  size?: "sm" | "default";
}) {
  const [pending, startTransition] = useTransition();

  function onClick() {
    startTransition(async () => {
      const res = await impersonateEstablishment(establishmentId);
      // Em caso de sucesso a action redireciona; só chega aqui em erro.
      if (res && !res.ok) toast.error(res.message ?? "Erro ao entrar.");
    });
  }

  return (
    <Button size={size} variant="secondary" disabled={pending} onClick={onClick}>
      {pending ? (
        <Loader2 className="mr-1 h-4 w-4 animate-spin" />
      ) : (
        <LogIn className="mr-1 h-4 w-4" />
      )}
      Entrar como
    </Button>
  );
}
