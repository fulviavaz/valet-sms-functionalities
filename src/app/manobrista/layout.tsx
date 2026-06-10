import { requireRole } from "@/lib/session";
import { Logo } from "@/components/logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { logoutAction } from "@/app/login/actions";
import { LogOut } from "lucide-react";

export default async function ManobristaLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireRole([
    "MANOBRISTA",
    "SUPERVISOR",
    "GERENTE",
    "ADMIN_ESTABELECIMENTO",
    "ADMIN_MASTER",
  ]);

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-lg flex-col bg-background">
      <header className="sticky top-0 z-30 flex items-center justify-between border-b bg-background/90 px-4 py-3 backdrop-blur">
        <Logo />
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="hidden sm:inline-flex">
            {session.name.split(" ")[0]}
          </Badge>
          <form action={logoutAction}>
            <Button variant="ghost" size="icon" type="submit" title="Sair">
              <LogOut className="h-4 w-4" />
            </Button>
          </form>
        </div>
      </header>
      <main className="flex-1 px-4 py-5">{children}</main>
    </div>
  );
}
