import { requireSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { AppHeader } from "@/components/app-header";

const NAV_BY_ROLE: Record<string, { href: string; label: string }[]> = {
  ADMIN_MASTER: [
    { href: "/master", label: "Visão Geral" },
    { href: "/painel", label: "Operação" },
    { href: "/chamadas", label: "Chamadas" },
    { href: "/financeiro", label: "Financeiro" },
    { href: "/supervisor", label: "Supervisão" },
  ],
  ADMIN_ESTABELECIMENTO: [
    { href: "/painel", label: "Operação" },
    { href: "/chamadas", label: "Chamadas" },
    { href: "/financeiro", label: "Financeiro" },
    { href: "/supervisor", label: "Supervisão" },
  ],
  FINANCEIRO: [{ href: "/financeiro", label: "Financeiro" }],
  GERENTE: [
    { href: "/painel", label: "Operação" },
    { href: "/chamadas", label: "Chamadas" },
    { href: "/supervisor", label: "Supervisão" },
  ],
  SUPERVISOR: [
    { href: "/supervisor", label: "Supervisão" },
    { href: "/manobrista", label: "Operação" },
    { href: "/chamadas", label: "Chamadas" },
  ],
  ATENDENTE: [
    { href: "/painel", label: "Operação" },
    { href: "/chamadas", label: "Chamadas" },
  ],
};

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireSession();
  const establishment = session.establishmentId
    ? await prisma.establishment.findUnique({
        where: { id: session.establishmentId },
        select: { name: true },
      })
    : null;

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader
        role={session.role}
        name={session.name}
        establishmentName={establishment?.name}
        nav={NAV_BY_ROLE[session.role] ?? []}
        impersonating={!!session.impersonatorId}
      />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        {children}
      </main>
    </div>
  );
}
