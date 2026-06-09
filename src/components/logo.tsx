import { cn } from "@/lib/utils";

/**
 * Logo da marca (V azul). Recriado em SVG.
 * Para usar a arte original, substitua /public/logo.jpeg e troque o <svg> por
 * uma <Image src="/logo.jpeg" />.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 110"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("h-8 w-8", className)}
      aria-hidden
    >
      <path
        d="M14 18 L58 92"
        stroke="currentColor"
        strokeWidth={20}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M58 92 L106 18"
        stroke="currentColor"
        strokeWidth={20}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M40 18 L70 70"
        stroke="currentColor"
        strokeWidth={14}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Logo({
  className,
  showText = true,
  textClassName,
}: {
  className?: string;
  showText?: boolean;
  textClassName?: string;
}) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <LogoMark className="h-8 w-8 text-primary" />
      {showText && (
        <span className={cn("text-lg font-bold tracking-tight", textClassName)}>
          Valet<span className="text-primary">SMS</span>
        </span>
      )}
    </div>
  );
}
