"use client";

import { createContext, useContext, useState, useSyncExternalStore, type ReactNode } from "react";
import { isDemo, learningClient, LearningClientError } from "@/lib/client";
import { demoAccount } from "@/lib/demo/account";
import type { Account, AccountState, Preferences } from "@/lib/learning/account-contracts";

export { demoRejectedEmail } from "@/lib/demo/account";
export type AccountStatus = "loading" | "guest" | "onboarding" | "ready";

const AccountContext = createContext<{
  state: AccountState | null;
  updatePreferences: (changes: Partial<Preferences>) => Promise<void>;
}>({
  state: null,
  async updatePreferences() {},
});

export function AccountProvider({ initial, children }: { initial: AccountState | null; children: ReactNode }) {
  const [state, setState] = useState(initial);
  return (
    <AccountContext.Provider value={{
      state,
      async updatePreferences(changes) {
        const result = await learningClient.sendAccountAction({ action: "preferences", ...changes });
        setState(result.state);
      },
    }}>
      {children}
    </AccountContext.Provider>
  );
}

export function useAccountContext() {
  return useContext(AccountContext);
}

const noopSubscribe = () => () => {};
const readNull = () => null;

export function useAccount(): { status: AccountStatus; account: Account | null } {
  const { state } = useAccountContext();
  const stored = useSyncExternalStore(
    isDemo ? demoAccount.subscribe : noopSubscribe,
    isDemo ? demoAccount.read : readNull,
    readNull,
  );
  if (isDemo && !stored) return { status: "loading", account: null };
  const account = isDemo ? (stored?.signedIn ? stored.account : null) : state?.account ?? null;
  if (!account) return { status: "guest", account: null };
  return { status: account.onboarded ? "ready" : "onboarding", account };
}

export async function signIn(email: string, password: string): Promise<boolean> {
  try {
    const { state } = await learningClient.sendAccountAction({ action: "login", email, password });
    if (!isDemo && state) window.location.replace(state.account.onboarded ? "/learn" : "/onboarding");
    return true;
  } catch (error) {
    if (error instanceof LearningClientError && error.status === 401) return false;
    throw error;
  }
}

export async function signUp(name: string, email: string, password: string, language: "es" | "en" = "es") {
  await learningClient.sendAccountAction({ action: "signup", name, email, password, language });
  if (!isDemo) {
    window.location.replace("/onboarding");
  }
}

export async function requestPasswordReset(email: string) {
  await learningClient.sendAccountAction({ action: "recover", email });
}

export async function resetPassword(token: string, password: string) {
  await learningClient.sendAccountAction({ action: "reset", token, password });
}

export async function completeOnboarding(sessionId: string) {
  await learningClient.sendAccountAction({ action: "finishOnboarding", sessionId });
}

export async function signOut() {
  await learningClient.sendAccountAction({ action: "logout" });
  if (!isDemo) window.location.replace("/login");
}

export function useSignOut() {
  const [status, setStatus] = useState<"idle" | "pending" | "error">("idle");

  async function endSession() {
    setStatus("pending");
    try {
      await signOut();
    } catch {
      setStatus("error");
    }
  }

  return { status, endSession };
}
