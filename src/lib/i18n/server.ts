import "server-only";
import { cookies } from "next/headers";
import { getAccountState } from "@/lib/client/server";
import type { Language } from "@/lib/learning/types";

export async function getLocale(): Promise<Language> {
  const account = await getAccountState();
  if (account) return account.preferences.language;
  return (await cookies()).get("cogniflow-language")?.value === "en" ? "en" : "es";
}
