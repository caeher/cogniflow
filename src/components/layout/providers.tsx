"use client";

import type { ReactNode } from "react";
import { getThemeScript, ThemeProvider, TooltipProvider } from "ues-ui";
import { AccountProvider } from "@/lib/account";
import { LocaleProvider } from "@/lib/i18n/client";
import type { Language } from "@/lib/learning/types";
import type { AccountState } from "@/lib/learning/account-contracts";

const THEME_KEY = "cogniflow-theme";

export function Providers({ children, account, locale }: { children: ReactNode; account: AccountState | null; locale: Language }) {
  return (
    <>
      {/* Aplica el tema antes de pintar. Contenido propio de ues-ui, sin datos de usuario. */}
      <script suppressHydrationWarning dangerouslySetInnerHTML={{ __html: getThemeScript(THEME_KEY, "system") }} />
      <ThemeProvider storageKey={THEME_KEY} defaultTheme="system">
        <AccountProvider initial={account}>
          <LocaleProvider initial={locale}><TooltipProvider>{children}</TooltipProvider></LocaleProvider>
        </AccountProvider>
      </ThemeProvider>
    </>
  );
}
