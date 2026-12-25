"use client";

import { useSyncExternalStore } from "react";
import type { Language } from "@/lib/learning/types";
import { createLocalStore } from "@/lib/local-store";

export type Preferences = { language: Language; showReasons: boolean };

const KEY = "cogniflow-preferences";
const defaults: Preferences = { language: "es", showReasons: true };
function parse(raw: string | null): Preferences {
  try {
    const saved = JSON.parse(raw ?? "{}") as Partial<Preferences>;
    return {
      language: saved.language === "en" ? "en" : "es",
      showReasons: saved.showReasons !== false,
    };
  } catch {
    return defaults;
  }
}

const store = createLocalStore(KEY, parse);

export function updatePreferences(changes: Partial<Preferences>) {
  store.write({ ...store.read(), ...changes });
}

/** Preferencias guardadas en este navegador. */
export function usePreferences(): Preferences {
  return useSyncExternalStore(store.subscribe, store.read, () => defaults);
}
