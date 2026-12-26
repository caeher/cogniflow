"use client";

import { useLocale } from "@/lib/i18n/client";
import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "ues-ui";

type Props = { sessionId: string; goal: string; view: "session" | "map"; actions?: ReactNode };

export function SessionHeader({ sessionId, goal, view, actions }: Props) {
  const en = useLocale().locale === "en";
  const links = [
    { key: "session", href: `/learn/${sessionId}`, label: en ? "Session" : "Sesión" },
    { key: "map", href: `/learn/${sessionId}/map`, label: en ? "Map" : "Mapa" },
  ];
  return (
    <header className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b px-4 py-2.5">
      <h1 className="min-w-0 flex-1 basis-56 text-base font-semibold">{goal}</h1>
      <nav aria-label={en ? "Session views" : "Vistas de la sesión"} className="flex gap-1">
        {links.map(({ key, href, label }) => (
          <Button key={key} asChild size="sm" variant={key === view ? "secondary" : "ghost"}>
            <Link href={href} aria-current={key === view ? "page" : undefined}>
              {label}
            </Link>
          </Button>
        ))}
      </nav>
      {actions}
    </header>
  );
}
