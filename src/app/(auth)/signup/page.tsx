import type { Metadata } from "next";
import { SignupForm } from "@/components/auth/signup-form";
import { AccountGate } from "@/components/auth/account-gate";

export const metadata: Metadata = { title: "Crear cuenta" };

export default function SignupPage() {
  return <AccountGate allow={["guest"]}><SignupForm /></AccountGate>;
}
