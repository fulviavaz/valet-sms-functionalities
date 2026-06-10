"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { checkInVehicle } from "@/app/actions/requests";
import { Camera, Car, Loader2, Plus, X } from "lucide-react";

// Compacta uma imagem (File) para um data URL JPEG reduzido.
function compressImage(file: File, maxSize = 1280, quality = 0.6): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > height && width > maxSize) {
          height = (height * maxSize) / width;
          width = maxSize;
        } else if (height > maxSize) {
          width = (width * maxSize) / height;
          height = maxSize;
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("canvas"));
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = reject;
      img.src = reader.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function CheckinDialog({
  triggerClassName,
  fullWidth,
}: {
  triggerClassName?: string;
  fullWidth?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [photos, setPhotos] = useState<string[]>([]);
  const [noPhone, setNoPhone] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  async function onPickFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    try {
      const compressed = await Promise.all(files.map((f) => compressImage(f)));
      setPhotos((prev) => [...prev, ...compressed]);
    } catch {
      toast.error("Não foi possível processar a foto.");
    }
    // permite capturar a mesma origem novamente
    if (fileRef.current) fileRef.current.value = "";
  }

  function removePhoto(idx: number) {
    setPhotos((prev) => prev.filter((_, i) => i !== idx));
  }

  function onSubmit(formData: FormData) {
    for (const p of photos) formData.append("photos", p);
    startTransition(async () => {
      const res = await checkInVehicle(formData);
      if (res.ok) {
        toast.success(res.message ?? "Check-in realizado!", {
          description: res.link
            ? `Link enviado por SMS: ${res.link}`
            : res.pin
              ? `Imprima o ticket com o PIN ${res.pin} e entregue ao cliente.`
              : undefined,
          duration: res.pin && !res.link ? 15000 : 5000,
        });
        setOpen(false);
        setPhotos([]);
        setNoPhone(false);
        router.refresh();
      } else {
        toast.error(res.message ?? "Erro no check-in");
      }
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) {
          setPhotos([]);
          setNoPhone(false);
        }
      }}
    >
      <Button
        className={triggerClassName}
        size={fullWidth ? "lg" : "default"}
        onClick={() => setOpen(true)}
      >
        <Plus className="mr-1 h-4 w-4" /> Novo check-in
      </Button>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Car className="h-5 w-5 text-primary" /> Check-in de veículo
          </DialogTitle>
          <DialogDescription>
            Registre o veículo e tire fotos. Um link será enviado por SMS ao
            cliente para solicitar e pagar.
          </DialogDescription>
        </DialogHeader>
        <form action={onSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="vehiclePlate">Placa *</Label>
              <Input
                id="vehiclePlate"
                name="vehiclePlate"
                placeholder="ABC1D23"
                required
                autoFocus
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="spot">Vaga</Label>
              <Input id="spot" name="spot" placeholder="A12" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="vehicleModel">Modelo</Label>
              <Input id="vehicleModel" name="vehicleModel" placeholder="Honda Civic" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="vehicleColor">Cor</Label>
              <Input id="vehicleColor" name="vehicleColor" placeholder="Preto" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="customerName">Nome do cliente</Label>
            <Input id="customerName" name="customerName" placeholder="Opcional" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="customerPhone">
              Celular do cliente {noPhone ? "" : "*"}
            </Label>
            <Input
              id="customerPhone"
              name="customerPhone"
              placeholder="+55 11 99999-9999"
              required={!noPhone}
              disabled={noPhone}
            />
            <label className="flex items-center gap-2 pt-1 text-sm text-muted-foreground">
              <input
                type="checkbox"
                name="noPhone"
                checked={noPhone}
                onChange={(e) => setNoPhone(e.target.checked)}
                className="h-4 w-4"
              />
              Cliente sem celular — gerar ticket com PIN para retirada no balcão
            </label>
          </div>

          {/* Fotos do veículo */}
          <div className="space-y-2">
            <Label>Fotos do veículo</Label>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              capture="environment"
              multiple
              className="hidden"
              onChange={onPickFiles}
            />
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={() => fileRef.current?.click()}
            >
              <Camera className="mr-2 h-4 w-4" />
              {photos.length === 0 ? "Tirar foto" : "Adicionar outra foto"}
            </Button>
            {photos.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {photos.map((src, i) => (
                  <div key={i} className="relative aspect-square">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={src}
                      alt={`Foto ${i + 1}`}
                      className="h-full w-full rounded-lg border object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => removePhoto(i)}
                      className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-white shadow"
                      aria-label="Remover foto"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            {photos.length > 0 && (
              <p className="text-xs text-muted-foreground">
                {photos.length} foto(s) anexada(s)
              </p>
            )}
          </div>

          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {noPhone
                ? "Confirmar check-in e gerar PIN"
                : "Confirmar check-in e enviar SMS"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
