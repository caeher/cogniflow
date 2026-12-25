"use client";

import { useEffect, useRef } from "react";

/** Recibe el foco al cambiar de paso, para que el lector de pantalla anuncie el nuevo. */
export function StepHeading({ title, description }: { title: string; description: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return (
    <header className="grid gap-1.5">
      <h1 ref={heading} tabIndex={-1} className="text-2xl font-semibold tracking-tight text-balance outline-none">
        {title}
      </h1>
      <p className="text-muted-foreground">{description}</p>
    </header>
  );
}
