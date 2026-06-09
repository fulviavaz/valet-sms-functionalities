import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { ArrowDown, ArrowUp, type LucideIcon } from "lucide-react";

export function TrendStatCard({
  title,
  value,
  icon: Icon,
  hint,
  change,
  changeLabel = "vs ontem",
  invertColors = false,
}: {
  title: string;
  value: string;
  icon: LucideIcon;
  hint?: string;
  change?: number;
  changeLabel?: string;
  invertColors?: boolean;
}) {
  const hasChange = typeof change === "number";
  const up = (change ?? 0) >= 0;
  // invertColors: para métricas onde "menos é melhor" (ex.: tempo médio)
  const good = invertColors ? !up : up;

  return (
    <Card>
      <CardContent className="space-y-2 p-4">
        <div className="flex items-center justify-between">
          <p className="text-xs font-medium text-muted-foreground">{title}</p>
          <Icon className="h-4 w-4 text-muted-foreground/60" />
        </div>
        <p className="text-2xl font-bold tracking-tight">{value}</p>
        <div className="flex items-center gap-2">
          {hasChange && (
            <span
              className={cn(
                "inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[11px] font-semibold",
                good
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-red-100 text-red-700"
              )}
            >
              {up ? (
                <ArrowUp className="h-3 w-3" />
              ) : (
                <ArrowDown className="h-3 w-3" />
              )}
              {Math.abs(change!).toFixed(0)}%
            </span>
          )}
          {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
        </div>
        {hasChange && (
          <p className="text-[11px] text-muted-foreground">{changeLabel}</p>
        )}
      </CardContent>
    </Card>
  );
}
