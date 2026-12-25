"use client";

import { EmailField, PasswordField, TextField } from "ues-ui";
import { z } from "zod";
import { signUp } from "@/lib/account";
import { AuthForm, emailRule } from "./auth-form";
import { AuthLink } from "./auth-link";

const schema = z
  .object({
    name: z.string().trim().min(2, "Escribe tu nombre.").max(80, "Usa 80 caracteres como máximo."),
    email: emailRule,
    password: z.string().min(8, "Usa 8 caracteres como mínimo."),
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
      // Al registrarse, AccountGate lleva al onboarding.
      onSubmit={({ name, email }) => signUp(name, email)}
      footer={
        <p className="text-sm text-muted-foreground">
          Registro de ejemplo: el nombre y el correo se guardan solo en este navegador. No uses una contraseña real.
        </p>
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
