import { getLocale } from "@/lib/i18n/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RecoverForm } from "@/components/auth/recover-form";
import { canRecoverPassword } from "@/lib/client/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getLocale()) === "en" ? "Reset password" : "Recuperar contraseña" };
}

export default async function RecoverPage() {
  if (!(await canRecoverPassword())) redirect("/login");
  return <RecoverForm />;
}
