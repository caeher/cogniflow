"use client";

import { useSyncExternalStore } from "react";
import { useAccountContext } from "@/lib/account";
import { isDemo } from "@/lib/client";
import { defaultPreferences, type Preferences } from "@/lib/learning/account-contracts";
import { createLocalStore } from "@/lib/local-store";

const KEY = "cogniflow-preferences";
function parse(raw: string | null): Preferences {
  try {
    const saved = JSON.parse(raw ?? "{}") as Partial<Preferences>;
    return {
      language: saved.language === "en" ? "en" : "es",
      showReasons: saved.showReasons !== false,
    };
  } catch {
    return defaultPreferences;
  }
}

const store = createLocalStore(KEY, parse);

async function updateDemoPreferences(changes: Partial<Preferences>) {
  store.write({ ...store.read(), ...changes });
}

const noop = () => () => {};
const readDefaults = () => defaultPreferences;

export function usePreferences(): Preferences {
  const { state } = useAccountContext();
  const local = useSyncExternalStore(isDemo ? store.subscribe : noop, isDemo ? store.read : readDefaults, readDefaults);
  return isDemo ? local : state?.preferences ?? defaultPreferences;
}

export function useUpdatePreferences() {
  const { updatePreferences } = useAccountContext();
  return isDemo ? updateDemoPreferences : updatePreferences;
}
