import type { Metadata } from "next";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "./globals.css";
import { Providers } from "@/components/layout/providers";
import { getAccountState } from "@/lib/client/server";

export const metadata: Metadata = {
  title: { default: "CogniFlow", template: "%s · CogniFlow" },
  description: "Aprendizaje adaptativo que ajusta la ruta a lo que ya sabes.",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body>
        <Providers account={await getAccountState()}>{children}</Providers>
      </body>
    </html>
  );
}
