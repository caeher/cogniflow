import { getLocale } from "@/lib/i18n/server";
import type { Metadata } from "next";
import { SettingsForm } from "@/components/settings-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getLocale()) === "en" ? "Settings" : "Ajustes" };
}

export default function SettingsPage() {
  return <SettingsForm />;
}
