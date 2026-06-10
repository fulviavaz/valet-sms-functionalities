import { NextResponse, type NextRequest } from "next/server";
import { verifySessionToken, SESSION_COOKIE } from "@/lib/auth";

const ROLE_HOME: Record<string, string> = {
  ADMIN_MASTER: "/master",
  ADMIN_ESTABELECIMENTO: "/painel",
  FINANCEIRO: "/financeiro",
  GERENTE: "/painel",
  SUPERVISOR: "/supervisor",
  MANOBRISTA: "/manobrista",
  ATENDENTE: "/painel",
};

// Prefixos de rota e quais papéis podem acessá-los
const ROUTE_ROLES: { prefix: string; roles: string[] }[] = [
  { prefix: "/master", roles: ["ADMIN_MASTER"] },
  {
    prefix: "/painel",
    roles: ["ADMIN_ESTABELECIMENTO", "GERENTE", "ATENDENTE", "ADMIN_MASTER"],
  },
  {
    prefix: "/financeiro",
    roles: ["FINANCEIRO", "ADMIN_ESTABELECIMENTO", "ADMIN_MASTER"],
  },
  {
    prefix: "/supervisor",
    roles: ["SUPERVISOR", "GERENTE", "ADMIN_ESTABELECIMENTO", "ADMIN_MASTER"],
  },
  {
    prefix: "/manobrista",
    roles: [
      "MANOBRISTA",
      "SUPERVISOR",
      "GERENTE",
      "ADMIN_ESTABELECIMENTO",
      "ADMIN_MASTER",
    ],
  },
];

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const session = token ? await verifySessionToken(token) : null;

  // Página de login: se já logado, manda para a home do papel
  if (pathname === "/login") {
    if (session) {
      return NextResponse.redirect(
        new URL(ROLE_HOME[session.role] ?? "/", req.url)
      );
    }
    return NextResponse.next();
  }

  const match = ROUTE_ROLES.find((r) => pathname.startsWith(r.prefix));
  if (!match) return NextResponse.next();

  if (!session) {
    const url = new URL("/login", req.url);
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  if (!match.roles.includes(session.role)) {
    return NextResponse.redirect(
      new URL(ROLE_HOME[session.role] ?? "/", req.url)
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/login",
    "/master/:path*",
    "/painel/:path*",
    "/financeiro/:path*",
    "/supervisor/:path*",
    "/manobrista/:path*",
  ],
};
