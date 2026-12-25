import type { Metadata } from "next";
import { ResetForm } from "@/components/auth/reset-form";

export const metadata: Metadata = { title: "Crear contraseña nueva", referrer: "no-referrer" };

export default function ResetPage() {
  return <ResetForm />;
}
