import { Clock } from "lucide-react";
import { cn } from "@/lib/utils";

export function PickupEta({
  minutes,
  className,
}: {
  minutes: number | null | undefined;
  className?: string;
}) {
  if (minutes == null) return null;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 tabular-nums",
        className
      )}
      title="Tempo previsto para pegar o carro"
    >
      <Clock className="h-3 w-3" />
      ≈ {minutes} min
    </span>
  );
}
