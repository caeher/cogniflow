"use client";

import Link from "next/link";
import { Button, cn } from "ues-ui";
import { useAccount } from "@/lib/account";

type Props = { placement: "header" | "hero" | "closing" };

/** Accesos de la portada. Con la sesión abierta, llevan de vuelta a la aplicación. */
export function StartActions({ placement }: Props) {
  const { status } = useAccount();
  const size = placement === "header" ? "sm" : "lg";

  if (status === "ready" || status === "onboarding") {
    return (
      <div>
        <Button asChild size={size}>
          <Link href={status === "ready" ? "/learn" : "/onboarding"}>
            {status === "ready" ? "Seguir aprendiendo" : "Terminar el registro"}
          </Link>
        </Button>
      </div>
    );
  }
  const login = (
    <Button asChild size={size} variant={placement === "header" ? "ghost" : "outline"} className={cn(placement === "header" && "hidden sm:inline-flex")}>
      <Link href="/login">Iniciar sesión</Link>
    </Button>
  );
  return (
    <div className="flex flex-wrap items-center gap-2">
      {placement === "header" && login}
      <Button asChild size={size}>
        <Link href="/signup">Crear cuenta</Link>
      </Button>
      {placement === "hero" && login}
    </div>
  );
}
