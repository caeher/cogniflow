"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Spinner } from "ues-ui";
import { useAccount, type AccountStatus } from "@/lib/account";

type KnownStatus = Exclude<AccountStatus, "loading">;

const home: Record<KnownStatus, string> = { guest: "/login", onboarding: "/onboarding", ready: "/learn" };

/** Lleva a cada persona a la pantalla que le toca. Solo ordena la navegación: no es una medida de seguridad. */
export function AccountGate({ allow, children }: { allow: KnownStatus[]; children: ReactNode }) {
  const router = useRouter();
  const { status } = useAccount();
  const allowed = status !== "loading" && allow.includes(status);

  useEffect(() => {
    if (status !== "loading" && !allowed) router.replace(home[status]);
  }, [allowed, router, status]);

  if (allowed) return children;
  return (
    <div className="grid min-h-svh place-items-center">
      <Spinner aria-label="Cargando" className="size-6 text-muted-foreground" />
    </div>
  );
}
