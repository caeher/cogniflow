"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, EmailField } from "ues-ui";
import { z } from "zod";
import { requestPasswordReset } from "@/lib/account";
import { isDemo } from "@/lib/client";
import { AuthForm, emailRule } from "./auth-form";
import { AuthLink } from "./auth-link";

const schema = z.object({ email: emailRule });

export function RecoverForm() {
  const [sentTo, setSentTo] = useState<string>();

  if (sentTo) {
    return (
      <div className="grid gap-6" role="status">
        <div className="grid gap-1.5">
          <h1 className="text-2xl font-semibold tracking-tight">Revisa tu correo</h1>
          <p className="text-sm text-muted-foreground">
            Si <span className="font-medium break-all text-foreground">{sentTo}</span> tiene una cuenta, recibirá un enlace para
            crear otra contraseña.
          </p>
        </div>
        <Button asChild>
          <Link href="/login">Volver a iniciar sesión</Link>
        </Button>
        <Button variant="ghost" onClick={() => setSentTo(undefined)}>
          Usar otro correo
        </Button>
        {isDemo && <p className="text-sm text-muted-foreground">Envío de ejemplo.</p>}
      </div>
    );
  }

  return (
    <AuthForm
      title="Recupera tu contraseña"
      description="Escribe tu correo y te enviaremos un enlace para crear otra."
      submitLabel="Enviar enlace"
      pendingLabel="Enviando…"
      schema={schema}
      onSubmit={async ({ email }) => {
        await requestPasswordReset(email);
        setSentTo(email);
      }}
      footer={
        <p className="text-sm">
          <AuthLink href="/login">Volver a iniciar sesión</AuthLink>
        </p>
      }
    >
      {(errors) => <EmailField label="Correo" name="email" placeholder="nombre@ejemplo.com" required error={errors.email} />}
    </AuthForm>
  );
}
