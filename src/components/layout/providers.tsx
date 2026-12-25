"use client";

import type { ReactNode } from "react";
import { getThemeScript, ThemeProvider, TooltipProvider } from "ues-ui";
import { AccountProvider } from "@/lib/account";
import type { AccountState } from "@/lib/learning/account-contracts";

const THEME_KEY = "cogniflow-theme";

export function Providers({ children, account }: { children: ReactNode; account: AccountState | null }) {
  return (
    <>
      {/* Aplica el tema antes de pintar. Contenido propio de ues-ui, sin datos de usuario. */}
      <script suppressHydrationWarning dangerouslySetInnerHTML={{ __html: getThemeScript(THEME_KEY, "system") }} />
      <ThemeProvider storageKey={THEME_KEY} defaultTheme="system">
        <AccountProvider initial={account}>
          <TooltipProvider>{children}</TooltipProvider>
        </AccountProvider>
      </ThemeProvider>
    </>
  );
}
