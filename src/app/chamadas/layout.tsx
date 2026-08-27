import type { ReactNode } from "react";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { Logo } from "@/components/logo";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { ROLE_HOME, ROLE_LABELS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

const ALLOWED = [
  "SUPERVISOR",
  "GERENTE",
  "ADMIN_ESTABELECIMENTO",
  "ADMIN_MASTER",
  "ATENDENTE",
];

export default async function ChamadasLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await requireRole(ALLOWED);
  const establishment = session.establishmentId
    ? await prisma.establishment.findUnique({
        where: { id: session.establishmentId },
        select: { name: true },
      })
    : null;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="flex items-center justify-between gap-4 border-b px-6 py-3">
        <div className="flex items-center gap-4">
          <Logo />
          <div className="hidden sm:block">
            <p className="text-sm font-semibold leading-tight">
              Ordem de chamadas
            </p>
            <p className="text-xs text-muted-foreground">
              {establishment?.name ?? "Rede"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant="secondary" className="hidden md:inline-flex">
            {ROLE_LABELS[session.role] ?? session.role}
          </Badge>
          <Link
            href={ROLE_HOME[session.role] ?? "/painel"}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            <ArrowLeft className="mr-1 h-4 w-4" />
            Voltar
          </Link>
        </div>
      </header>
      <main className="flex-1 p-4 sm:p-6">{children}</main>
    </div>
  );
}
