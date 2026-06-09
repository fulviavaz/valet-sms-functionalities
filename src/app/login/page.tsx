import { Logo, LogoMark } from "@/components/logo";
import { LoginForm } from "./login-form";
import { Car, MessageSquare, ShieldCheck } from "lucide-react";

export default function LoginPage() {
  return (
    <main className="flex min-h-screen flex-col lg:flex-row">
      {/* Lado da marca */}
      <div className="relative hidden flex-1 flex-col justify-between overflow-hidden bg-primary p-10 text-primary-foreground lg:flex">
        <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-white/10" />
        <div className="absolute -bottom-24 -left-10 h-80 w-80 rounded-full bg-white/5" />
        <Logo
          showText
          textClassName="text-white text-xl"
          className="[&_svg]:text-white relative z-10"
        />
        <div className="relative z-10 space-y-6">
          <h1 className="text-4xl font-bold leading-tight">
            Valet inteligente,
            <br /> do check-in ao pagamento.
          </h1>
          <ul className="space-y-3 text-white/90">
            <li className="flex items-center gap-3">
              <Car className="h-5 w-5" /> Check-in rápido de veículos
            </li>
            <li className="flex items-center gap-3">
              <MessageSquare className="h-5 w-5" /> Cliente solicita e paga por
              SMS, sem app
            </li>
            <li className="flex items-center gap-3">
              <ShieldCheck className="h-5 w-5" /> 5 níveis de acesso e relatórios
              em tempo real
            </li>
          </ul>
        </div>
        <p className="relative z-10 text-sm text-white/60">
          © {new Date().getFullYear()} Valet SMS · Demonstração
        </p>
      </div>

      {/* Lado do formulário */}
      <div className="flex flex-1 items-center justify-center bg-background p-6">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          <div className="mb-6 hidden lg:flex">
            <LogoMark className="h-10 w-10 text-primary" />
          </div>
          <h2 className="mb-1 text-2xl font-bold tracking-tight">
            Acesse sua conta
          </h2>
          <p className="mb-6 text-sm text-muted-foreground">
            Entre para gerenciar o sistema de valet.
          </p>
          <LoginForm />
        </div>
      </div>
    </main>
  );
}
