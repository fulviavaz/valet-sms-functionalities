import Link from "next/link";
import { Logo } from "@/components/logo";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Building2,
  Users,
  Smartphone,
  Check,
  DollarSign,
  BarChart3,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";

const FEATURES = [
  {
    icon: Building2,
    title: "Estabelecimentos",
    subtitle: "Dashboard completo",
    desc: "Gerencie solicitações, equipe, preços e relatórios em uma plataforma integrada.",
    items: [
      "Gestão de solicitações em tempo real",
      "Cadastro e gestão de manobristas",
      "Relatórios e analytics",
    ],
  },
  {
    icon: Users,
    title: "Manobristas",
    subtitle: "App móvel otimizado",
    desc: "Interface mobile dedicada para check-in, gestão de solicitações e performance.",
    items: [
      "Check-in rápido de veículos",
      "Gestão de solicitações ativas",
      "Métricas de performance",
    ],
  },
  {
    icon: Smartphone,
    title: "Clientes",
    subtitle: "Experiência premium",
    desc: "Link temporário por SMS para pagamento, solicitação e acompanhamento.",
    items: [
      "Sem cadastro ou apps",
      "Pagamento integrado + gorjeta",
      "Acompanhamento em tempo real",
    ],
  },
];

const ROLES = [
  { icon: Building2, label: "Admin Estabelecimento" },
  { icon: DollarSign, label: "Usuário Financeiro" },
  { icon: BarChart3, label: "Supervisor" },
  { icon: Users, label: "Manobrista" },
  { icon: ShieldCheck, label: "Admin Master" },
];

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Logo />
          <Link href="/login" className={cn(buttonVariants())}>
            Entrar
          </Link>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-6 py-16 text-center md:py-24">
          <span className="inline-flex items-center rounded-full border bg-accent px-3 py-1 text-xs font-medium text-primary">
            Sistema de Valet por SMS
          </span>
          <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-bold tracking-tight md:text-6xl">
            O valet do seu estabelecimento,{" "}
            <span className="text-primary">100% por SMS</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-muted-foreground">
            Check-in de veículos em segundos, solicitação e pagamento do cliente
            por um link temporário via SMS — sem apps, sem cadastro.
          </p>
          <div className="mt-8 flex justify-center gap-3">
            <Link href="/login" className={cn(buttonVariants({ size: "lg" }))}>
              Acessar plataforma <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </div>
        </section>

        {/* Features */}
        <section className="mx-auto max-w-6xl px-6 pb-16">
          <div className="grid gap-6 md:grid-cols-3">
            {FEATURES.map((f) => (
              <div
                key={f.title}
                className="rounded-2xl border bg-card p-6 shadow-sm transition hover:shadow-md"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-primary">
                    <f.icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-semibold">{f.title}</h3>
                    <p className="text-xs text-muted-foreground">
                      {f.subtitle}
                    </p>
                  </div>
                </div>
                <p className="mt-4 text-sm text-muted-foreground">{f.desc}</p>
                <ul className="mt-4 space-y-2">
                  {f.items.map((it) => (
                    <li key={it} className="flex items-center gap-2 text-sm">
                      <Check className="h-4 w-4 shrink-0 text-emerald-500" />
                      {it}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* Roles */}
        <section className="border-t bg-card/50">
          <div className="mx-auto max-w-6xl px-6 py-16 text-center">
            <h2 className="text-2xl font-bold tracking-tight md:text-3xl">
              Cinco níveis de acesso
            </h2>
            <p className="mt-3 text-muted-foreground">
              Cada perfil enxerga exatamente o que precisa.
            </p>
            <div className="mx-auto mt-8 flex max-w-xl flex-col gap-2">
              {ROLES.map((r) => (
                <div
                  key={r.label}
                  className="flex items-center gap-3 rounded-xl border bg-background px-4 py-3 text-left"
                >
                  <r.icon className="h-4 w-4 text-primary" />
                  <span className="text-sm font-medium">{r.label}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 py-6 text-sm text-muted-foreground md:flex-row">
          <Logo />
          <p>© {new Date().getFullYear()} Valet SMS · Demonstração</p>
        </div>
      </footer>
    </div>
  );
}
