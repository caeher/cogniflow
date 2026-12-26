import { getLocale } from "@/lib/i18n/server";
import type { Metadata } from "next";
import { SignupForm } from "@/components/auth/signup-form";
import { AccountGate } from "@/components/auth/account-gate";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getLocale()) === "en" ? "Create account" : "Crear cuenta" };
}

export default function SignupPage() {
  return <AccountGate allow={["guest"]}><SignupForm /></AccountGate>;
}
