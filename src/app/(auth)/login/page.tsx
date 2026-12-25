import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/login-form";
import { AccountGate } from "@/components/auth/account-gate";

export const metadata: Metadata = { title: "Iniciar sesión" };

export default function LoginPage() {
  return <AccountGate allow={["guest"]}><LoginForm /></AccountGate>;
}
