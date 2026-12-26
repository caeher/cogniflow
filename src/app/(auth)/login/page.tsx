import { getLocale } from "@/lib/i18n/server";
import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/login-form";
import { AccountGate } from "@/components/auth/account-gate";
import { canRecoverPassword } from "@/lib/client/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getLocale()) === "en" ? "Sign in" : "Iniciar sesión" };
}

export default async function LoginPage() {
  return <AccountGate allow={["guest"]}><LoginForm recoveryEnabled={await canRecoverPassword()} /></AccountGate>;
}
