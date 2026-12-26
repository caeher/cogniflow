"use client";

import { EmailField, TextField } from "ues-ui";
import { z } from "zod";
import { signUp } from "@/lib/account";
import { isDemo } from "@/lib/client";
import { useLocale } from "@/lib/i18n/client";
import { AuthForm, emailRule, newPasswordRule } from "./auth-form";
import { PasswordField } from "./password-field";
import { AuthLink } from "./auth-link";

const schema = z
  .object({
    name: z.string().trim().min(2, "Escribe tu nombre.").max(80, "Usa 80 caracteres como máximo."),
    email: emailRule,
    password: newPasswordRule,
    repeat: z.string().min(1, "Repite la contraseña."),
  })
  .refine(({ password, repeat }) => password === repeat, {
    path: ["repeat"],
    message: "Las contraseñas no coinciden.",
  });

export function SignupForm() {
  const en = useLocale().locale === "en";
  return (
    <AuthForm
      title={en ? "Create your account" : "Crea tu cuenta"}
      description={<>{en ? "Already have an account? " : "¿Ya tienes una? "}<AuthLink href="/login">{en ? "Sign in" : "Inicia sesión"}</AuthLink></>}
      submitLabel={en ? "Create account" : "Crear cuenta"}
      pendingLabel={en ? "Creating…" : "Creando…"}
      schema={schema}
      onSubmit={({ name, email, password }) => signUp(name, email, password, en ? "en" : "es")}
      footer={
        isDemo && (
          <p className="text-sm text-muted-foreground">
            {en ? "Demo registration saves your name and email in this browser. Use a made-up password." : "El registro de ejemplo guarda tu nombre y correo en este navegador. Usa una contraseña inventada."}
          </p>
        )
      }
    >
      {(errors) => (
        <>
          <TextField label={en ? "Name" : "Nombre"} name="name" autoComplete="name" required error={errors.name} />
          <EmailField label={en ? "Email" : "Correo"} name="email" placeholder="nombre@ejemplo.com" required error={errors.email} />
          <PasswordField label={en ? "Password" : "Contraseña"} name="password" autoComplete="new-password" hint={en ? "At least 8 characters." : "8 caracteres como mínimo."} required error={errors.password} />
          <PasswordField label={en ? "Repeat password" : "Repite la contraseña"} name="repeat" autoComplete="new-password" required error={errors.repeat} />
        </>
      )}
    </AuthForm>
  );
}
