import Link from "next/link";
import { Logo } from "@/components/logo";
import { ROLE_LABELS } from "@/lib/constants";
import { logoutAction } from "@/app/login/actions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { LogOut } from "lucide-react";

type NavItem = { href: string; label: string };

export function AppHeader({
  role,
  name,
  establishmentName,
  nav = [],
}: {
  role: string;
  name: string;
  establishmentName?: string | null;
  nav?: NavItem[];
}) {
  return (
    <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Logo />
          {nav.length > 0 && (
            <nav className="hidden items-center gap-1 md:flex">
              {nav.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition hover:bg-accent hover:text-primary"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          )}
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden text-right sm:block">
            <p className="text-sm font-medium leading-tight">{name}</p>
            <p className="text-xs text-muted-foreground leading-tight">
              {establishmentName ?? "Plataforma"}
            </p>
          </div>
          <Badge variant="secondary" className="hidden lg:inline-flex">
            {ROLE_LABELS[role] ?? role}
          </Badge>
          <form action={logoutAction}>
            <Button variant="ghost" size="icon" type="submit" title="Sair">
              <LogOut className="h-4 w-4" />
            </Button>
          </form>
        </div>
      </div>
    </header>
  );
}
