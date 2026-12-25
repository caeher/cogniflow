"use client";

import { useSyncExternalStore } from "react";
import { z } from "zod";
import { createLocalStore } from "@/lib/local-store";

/**
 * Cuenta simulada en este navegador: sirve para recorrer la interfaz, no protege nada.
 * Las contraseñas no se comprueban ni se guardan. Los datos de aprendizaje se guardan por navegador (`lib/learning/learner`), no por cuenta.
 */

const accountSchema = z.object({ name: z.string(), email: z.string(), onboarded: z.boolean() });
const storedSchema = z.object({ account: accountSchema.nullable(), signedIn: z.boolean() });

export type Account = z.infer<typeof accountSchema>;
export type AccountStatus = "loading" | "guest" | "onboarding" | "ready";

/** Correo que siempre falla, para revisar el estado de error del acceso. */
export const demoRejectedEmail = "error@ejemplo.com";

const store = createLocalStore("cogniflow-account", (raw): z.infer<typeof storedSchema> => {
  try {
    return storedSchema.parse(JSON.parse(raw ?? ""));
  } catch {
    return { account: null, signedIn: false };
  }
});

const wait = () => new Promise((resolve) => setTimeout(resolve, 400));

/** Devuelve `false` si se rechazan los datos. Una cuenta desconocida entra con el onboarding ya hecho. */
export async function signIn(email: string): Promise<boolean> {
  await wait();
  if (email === demoRejectedEmail) return false;
  const saved = store.read().account;
  const account = saved?.email === email ? saved : { name: email.split("@")[0], email, onboarded: true };
  store.write({ account, signedIn: true });
  return true;
}

export async function signUp(name: string, email: string) {
  await wait();
  store.write({ account: { name, email, onboarded: false }, signedIn: true });
}

/** No envía ningún correo. */
export async function requestPasswordReset() {
  await wait();
}

export function completeOnboarding() {
  const { account, signedIn } = store.read();
  if (account) store.write({ account: { ...account, onboarded: true }, signedIn });
}

export function signOut() {
  store.write({ account: store.read().account, signedIn: false });
}

export function useAccount(): { status: AccountStatus; account: Account | null } {
  // En el servidor no se conoce la cuenta.
  const stored = useSyncExternalStore(store.subscribe, store.read, () => null);
  if (!stored) return { status: "loading", account: null };
  if (!stored.signedIn || !stored.account) return { status: "guest", account: null };
  return { status: stored.account.onboarded ? "ready" : "onboarding", account: stored.account };
}
