import { cn } from "@/lib/utils";

const SIZES = {
  sm: "h-6 w-6 text-xs",
  md: "h-8 w-8 text-sm",
  lg: "h-14 w-14 text-2xl",
  xl: "h-20 w-20 text-4xl",
} as const;

export function CallNumber({
  n,
  size = "sm",
  className,
}: {
  n: number;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const first = n === 1;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-bold tabular-nums",
        first
          ? "bg-primary text-primary-foreground"
          : "bg-muted text-foreground",
        SIZES[size],
        className
      )}
      title={`Chamada ${n}`}
    >
      {n}
    </span>
  );
}
