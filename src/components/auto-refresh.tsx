"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// Atualiza os dados da página periodicamente (sensação de tempo real).
export function AutoRefresh({ seconds = 10 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => router.refresh(), seconds * 1000);
    return () => clearInterval(id);
  }, [router, seconds]);
  return null;
}
