"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, EmailField } from "ues-ui";
import { z } from "zod";
import { requestPasswordReset } from "@/lib/account";
import { isDemo } from "@/lib/client";
import { useLocale } from "@/lib/i18n/client";
import { AuthForm, emailRule } from "./auth-form";
import { AuthLink } from "./auth-link";

const schema = z.object({ email: emailRule });

export function RecoverForm() {
  const en = useLocale().locale === "en";
  const [sentTo, setSentTo] = useState<string>();

  if (sentTo) {
    return (
      <div className="grid gap-6" role="status">
        <div className="grid gap-1.5">
          <h1 className="text-2xl font-semibold tracking-tight">{en ? "Check your email" : "Revisa tu correo"}</h1>
          <p className="text-sm text-muted-foreground">
            {en ? "If " : "Si "}<span className="font-medium break-all text-foreground">{sentTo}</span>{en ? " has an account, it will receive a link to create a new password." : " tiene una cuenta, recibirá un enlace para crear otra contraseña."}
          </p>
        </div>
        <Button asChild>
          <Link href="/login">{en ? "Back to sign in" : "Volver a iniciar sesión"}</Link>
        </Button>
        <Button variant="ghost" onClick={() => setSentTo(undefined)}>
          {en ? "Use another email" : "Usar otro correo"}
        </Button>
        {isDemo && <p className="text-sm text-muted-foreground">{en ? "Demo email." : "Envío de ejemplo."}</p>}
      </div>
    );
  }

  return (
    <AuthForm
      title={en ? "Reset your password" : "Recupera tu contraseña"}
      description={en ? "Enter your email and we will send you a link to create a new password." : "Escribe tu correo y te enviaremos un enlace para crear otra."}
      submitLabel={en ? "Send link" : "Enviar enlace"}
      pendingLabel={en ? "Sending…" : "Enviando…"}
      schema={schema}
      onSubmit={async ({ email }) => {
        await requestPasswordReset(email);
        setSentTo(email);
      }}
      footer={
        <p className="text-sm">
          <AuthLink href="/login">{en ? "Back to sign in" : "Volver a iniciar sesión"}</AuthLink>
        </p>
      }
    >
      {(errors) => <EmailField label={en ? "Email" : "Correo"} name="email" placeholder="nombre@ejemplo.com" required error={errors.email} />}
    </AuthForm>
  );
}
