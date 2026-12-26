import type { Metadata } from "next";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "./globals.css";
import { Providers } from "@/components/layout/providers";
import { getAccountState } from "@/lib/client/server";
import { getLocale } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const en = (await getLocale()) === "en";
  return { title: { default: "CogniFlow", template: "%s · CogniFlow" }, description: en ? "Adaptive learning that builds on what you know." : "Aprendizaje adaptativo que ajusta la ruta a lo que ya sabes." };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [account, locale] = await Promise.all([getAccountState(), getLocale()]);
  return (
    <html lang={locale} suppressHydrationWarning>
      <body>
        <Providers account={account} locale={locale}>{children}</Providers>
      </body>
    </html>
  );
}
