"use client";

import { EmailField, PasswordField, TextField } from "ues-ui";
import { z } from "zod";
import { signUp } from "@/lib/account";
import { isDemo } from "@/lib/client";
import { AuthForm, emailRule, newPasswordRule } from "./auth-form";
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
  return (
    <AuthForm
      title="Crea tu cuenta"
      description={<>¿Ya tienes una? <AuthLink href="/login">Inicia sesión</AuthLink></>}
      submitLabel="Crear cuenta"
      pendingLabel="Creando…"
      schema={schema}
      onSubmit={({ name, email, password }) => signUp(name, email, password)}
      footer={
        isDemo && (
          <p className="text-sm text-muted-foreground">
            El registro de ejemplo guarda tu nombre y correo en este navegador. Usa una contraseña inventada.
          </p>
        )
      }
    >
      {(errors) => (
        <>
          <TextField label="Nombre" name="name" autoComplete="name" required error={errors.name} />
          <EmailField label="Correo" name="email" placeholder="nombre@ejemplo.com" required error={errors.email} />
          <PasswordField label="Contraseña" name="password" autoComplete="new-password" hint="8 caracteres como mínimo." required error={errors.password} />
          <PasswordField label="Repite la contraseña" name="repeat" autoComplete="new-password" required error={errors.repeat} />
        </>
      )}
    </AuthForm>
  );
}
