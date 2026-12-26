"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAccountContext } from "@/lib/account";
import { isDemo } from "@/lib/client";
import type { Language } from "@/lib/learning/types";
import { useUpdatePreferences } from "@/lib/preferences";

type LocaleContextValue = { locale: Language; setLocale: (locale: Language) => Promise<void> };
const LocaleContext = createContext<LocaleContextValue>({ locale: "es", async setLocale() {} });

export function LocaleProvider({ initial, children }: { initial: Language; children: ReactNode }) {
  const [locale, setCurrentLocale] = useState(initial);
  const { state } = useAccountContext();
  const updatePreferences = useUpdatePreferences();
  const router = useRouter();

  useEffect(() => {
    // Migrate the pre-i18n demo preference once, before writing the new cookie.
    const hasCookie = document.cookie.split("; ").some((item) => item.startsWith("cogniflow-language="));
    if (isDemo && !hasCookie) {
      try {
        const saved = JSON.parse(localStorage.getItem("cogniflow-preferences") ?? "{}");
        if (saved.language === "en") {
          document.cookie = "cogniflow-language=en; path=/; max-age=31536000; samesite=lax";
          queueMicrotask(() => { setCurrentLocale("en"); router.refresh(); });
          return;
        }
      } catch { /* Invalid legacy preferences fall back to the server locale. */ }
    }
    document.cookie = `cogniflow-language=${locale}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = locale;
  }, [locale, router]);

  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key === "cogniflow-language" && (event.newValue === "es" || event.newValue === "en")) {
        setCurrentLocale(event.newValue);
        router.refresh();
      }
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [router]);

  async function setLocale(next: Language) {
    if (isDemo || state) await updatePreferences({ language: next });
    document.cookie = `cogniflow-language=${next}; path=/; max-age=31536000; samesite=lax`;
    setCurrentLocale(next);
    try { localStorage.setItem("cogniflow-language", next); } catch { /* The cookie still persists the selection. */ }
    router.refresh();
  }

  return <LocaleContext.Provider value={{ locale, setLocale }}>{children}</LocaleContext.Provider>;
}

export function useLocale() { return useContext(LocaleContext); }
