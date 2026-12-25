"use client";

import { PasswordField } from "ues-ui";
import { z } from "zod";
import { resetPassword } from "@/lib/account";
import { tokenInput } from "@/lib/learning/account-contracts";
import { AuthForm, newPasswordRule } from "./auth-form";
import { AuthLink } from "./auth-link";

const schema = z.object({ password: newPasswordRule, repeat: z.string().min(1, "Repite la contraseña.") })
  .refine(({ password, repeat }) => password === repeat, { path: ["repeat"], message: "Las contraseñas no coinciden." });

export function ResetForm() {
  return (
    <AuthForm
      title="Crea una contraseña nueva"
      description="Podrás iniciar sesión con ella en cuanto la guardes."
      submitLabel="Guardar contraseña"
      pendingLabel="Guardando…"
      schema={schema}
      onSubmit={async ({ password }) => {
        const token = tokenInput.safeParse(new URLSearchParams(window.location.hash.slice(1)).get("token"));
        if (!token.success) return "Abre el enlace de tu correo o solicita uno nuevo.";
        await resetPassword(token.data, password);
        window.location.replace("/login");
      }}
      footer={<p className="text-sm"><AuthLink href="/recover">Solicitar otro enlace</AuthLink></p>}
    >
      {(errors) => (
        <>
          <PasswordField label="Contraseña nueva" name="password" autoComplete="new-password" required error={errors.password} />
          <PasswordField label="Repite la contraseña" name="repeat" autoComplete="new-password" required error={errors.repeat} />
        </>
      )}
    </AuthForm>
  );
}
