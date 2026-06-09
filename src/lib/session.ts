import "server-only";
import { redirect } from "next/navigation";
import { getSession, type SessionPayload } from "@/lib/auth";
import { ROLE_HOME } from "@/lib/constants";

export async function requireSession(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}

// Garante que o usuário tem um dos papéis permitidos; senão redireciona
// para a "casa" do papel dele (ou login).
export async function requireRole(
  allowed: string[]
): Promise<SessionPayload> {
  const session = await requireSession();
  if (!allowed.includes(session.role)) {
    redirect(ROLE_HOME[session.role] ?? "/login");
  }
  return session;
}
