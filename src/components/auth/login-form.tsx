"use client";

import { EmailField, PasswordField } from "ues-ui";
import { z } from "zod";
import { demoRejectedEmail, signIn } from "@/lib/account";
import { isDemo } from "@/lib/client";
import { AuthForm, emailRule } from "./auth-form";
import { AuthLink } from "./auth-link";

const schema = z.object({ email: emailRule, password: z.string().min(1, "Escribe tu contraseña.").max(128) });

export function LoginForm({ recoveryEnabled }: { recoveryEnabled: boolean }) {
  return (
    <AuthForm
      title="Inicia sesión"
      description={<>¿Aún no tienes cuenta? <AuthLink href="/signup">Crea una</AuthLink></>}
      submitLabel="Iniciar sesión"
      pendingLabel="Entrando…"
      schema={schema}
      onSubmit={async ({ email, password }) => {
        if (!(await signIn(email, password))) return "El correo o la contraseña no coinciden. Revísalos e inténtalo de nuevo.";
      }}
      footer={
        isDemo && (
          <p className="text-sm text-muted-foreground">
            Acceso de ejemplo. Entra con un correo y una contraseña inventados. Usa {demoRejectedEmail} para ver el error.
          </p>
        )
      }
    >
      {(errors) => (
        <>
          <EmailField label="Correo" name="email" placeholder="nombre@ejemplo.com" required error={errors.email} />
          <div className="grid gap-2">
            <PasswordField label="Contraseña" name="password" autoComplete="current-password" required error={errors.password} />
            {recoveryEnabled && (
              <p className="text-sm">
                <AuthLink href="/recover">¿Olvidaste tu contraseña?</AuthLink>
              </p>
            )}
          </div>
        </>
      )}
    </AuthForm>
  );
}
