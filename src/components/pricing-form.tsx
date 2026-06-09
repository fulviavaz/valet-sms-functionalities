"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { updatePricing } from "@/app/actions/manage";
import { Loader2, Tag } from "lucide-react";

export function PricingForm({ basePrice }: { basePrice: number }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function onSubmit(formData: FormData) {
    startTransition(async () => {
      const res = await updatePricing(formData);
      if (res.ok) {
        toast.success(res.message ?? "Preço atualizado");
        router.refresh();
      } else {
        toast.error(res.message ?? "Erro");
      }
    });
  }

  return (
    <Card className="max-w-md">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Tag className="h-4 w-4 text-primary" /> Preço do valet
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form action={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="basePrice">Valor base (R$)</Label>
            <Input
              id="basePrice"
              name="basePrice"
              type="number"
              step="0.5"
              min="0"
              defaultValue={basePrice}
            />
            <p className="text-xs text-muted-foreground">
              Cobrado por veículo. A gorjeta é definida pelo cliente no
              pagamento.
            </p>
          </div>
          <Button type="submit" disabled={pending}>
            {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Salvar preço
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
