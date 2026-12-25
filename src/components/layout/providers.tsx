"use client";

import type { ReactNode } from "react";
import { getThemeScript, ThemeProvider, TooltipProvider } from "ues-ui";

const THEME_KEY = "cogniflow-theme";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <>
      {/* Aplica el tema antes de pintar. Contenido propio de ues-ui, sin datos de usuario. */}
      <script suppressHydrationWarning dangerouslySetInnerHTML={{ __html: getThemeScript(THEME_KEY, "system") }} />
      <ThemeProvider storageKey={THEME_KEY} defaultTheme="system">
        <TooltipProvider>{children}</TooltipProvider>
      </ThemeProvider>
    </>
  );
}
