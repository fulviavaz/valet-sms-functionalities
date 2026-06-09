"use client";

import { useActionState, useState } from "react";
import { loginAction, type LoginState } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";

const DEMO_ACCOUNTS = [
  { label: "Admin Master", email: "master@valet.com" },
  { label: "Admin Estabelecimento", email: "admin@valet.com" },
  { label: "Financeiro", email: "financeiro@valet.com" },
  { label: "Supervisor", email: "supervisor@valet.com" },
  { label: "Manobrista", email: "manobrista@valet.com" },
];

export function LoginForm() {
  const [state, formAction, pending] = useActionState<LoginState, FormData>(
    loginAction,
    {}
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  return (
    <div className="w-full max-w-sm space-y-6">
      <form action={formAction} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">E-mail</Label>
          <Input
            id="email"
            name="email"
            type="email"
            placeholder="voce@empresa.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Senha</Label>
          <Input
            id="password"
            name="password"
            type="password"
            placeholder="••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </div>

        {state.error && (
          <p className="text-sm font-medium text-destructive">{state.error}</p>
        )}

        <Button type="submit" className="w-full" disabled={pending}>
          {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Entrar
        </Button>
      </form>

      <div className="rounded-lg border bg-muted/40 p-4">
        <p className="mb-3 text-xs font-medium text-muted-foreground">
          Contas de demonstração (senha: <span className="font-mono">123456</span>)
        </p>
        <div className="flex flex-wrap gap-2">
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.email}
              type="button"
              onClick={() => {
                setEmail(acc.email);
                setPassword("123456");
              }}
              className="rounded-full border bg-background px-3 py-1 text-xs font-medium transition hover:border-primary hover:text-primary"
            >
              {acc.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
