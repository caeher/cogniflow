import { getLocale } from "@/lib/i18n/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ResetForm } from "@/components/auth/reset-form";
import { canRecoverPassword } from "@/lib/client/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getLocale()) === "en" ? "Create new password" : "Crear contraseña nueva", referrer: "no-referrer" };
}

export default async function ResetPage() {
  if (!(await canRecoverPassword())) redirect("/login");
  return <ResetForm />;
}
