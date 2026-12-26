"use client";

import { EmailField } from "ues-ui";
import { z } from "zod";
import { demoRejectedEmail, signIn } from "@/lib/account";
import { isDemo } from "@/lib/client";
import { useLocale } from "@/lib/i18n/client";
import { AuthForm, emailRule } from "./auth-form";
import { PasswordField } from "./password-field";
import { AuthLink } from "./auth-link";

const schema = z.object({ email: emailRule, password: z.string().min(1, "Escribe tu contraseña.").max(128) });

export function LoginForm({ recoveryEnabled }: { recoveryEnabled: boolean }) {
  const en = useLocale().locale === "en";
  return (
    <AuthForm
      title={en ? "Sign in" : "Inicia sesión"}
      description={<>{en ? "Don’t have an account? " : "¿Aún no tienes cuenta? "}<AuthLink href="/signup">{en ? "Create one" : "Crea una"}</AuthLink></>}
      submitLabel={en ? "Sign in" : "Iniciar sesión"}
      pendingLabel={en ? "Signing in…" : "Entrando…"}
      schema={schema}
      onSubmit={async ({ email, password }) => {
        if (!(await signIn(email, password))) return en ? "The email or password is incorrect. Please try again." : "El correo o la contraseña no coinciden. Revísalos e inténtalo de nuevo.";
      }}
      footer={
        isDemo && (
          <p className="text-sm text-muted-foreground">
            {en ? "Demo sign-in. Use a made-up email and password. Use " : "Acceso de ejemplo. Entra con un correo y una contraseña inventados. Usa "}{demoRejectedEmail}{en ? " to see the error." : " para ver el error."}
          </p>
        )
      }
    >
      {(errors) => (
        <>
          <EmailField label={en ? "Email" : "Correo"} name="email" placeholder="nombre@ejemplo.com" required error={errors.email} />
          <div className="grid gap-2">
            <PasswordField label={en ? "Password" : "Contraseña"} name="password" autoComplete="current-password" required error={errors.password} />
            {recoveryEnabled && (
              <p className="text-sm">
                <AuthLink href="/recover">{en ? "Forgot your password?" : "¿Olvidaste tu contraseña?"}</AuthLink>
              </p>
            )}
          </div>
        </>
      )}
    </AuthForm>
  );
}
