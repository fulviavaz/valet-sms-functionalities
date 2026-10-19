"use server";

import { prisma } from "@/lib/prisma";
import { createSession, destroySession, verifyPassword } from "@/lib/auth";
import { ROLE_HOME } from "@/lib/constants";
import { redirect } from "next/navigation";

export type LoginState = { error?: string };

export async function loginAction(
  _prev: LoginState,
  formData: FormData
): Promise<LoginState> {
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "Informe e-mail e senha." };
  }

  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.active) {
      return { error: "Usuário não encontrado ou inativo." };
    }

    const ok = await verifyPassword(password, user.passwordHash);
    if (!ok) {
      return { error: "Senha incorreta." };
    }

    await createSession({
      userId: user.id,
      role: user.role,
      name: user.name,
      establishmentId: user.establishmentId,
    });

    redirect(ROLE_HOME[user.role] ?? "/");
  } catch (error) {
    if (
      typeof error === "object" &&
      error &&
      "digest" in error &&
      String((error as { digest?: string }).digest).startsWith("NEXT_REDIRECT")
    ) {
      throw error;
    }
    console.error("loginAction failed", error);
    return {
      error:
        "Não foi possível entrar. Verifique a conexão com o banco e tente novamente.",
    };
  }
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}
