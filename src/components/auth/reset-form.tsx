"use client";


import { z } from "zod";
import { resetPassword } from "@/lib/account";
import { tokenInput } from "@/lib/learning/account-contracts";
import { useLocale } from "@/lib/i18n/client";
import { AuthForm, newPasswordRule } from "./auth-form";
import { PasswordField } from "./password-field";
import { AuthLink } from "./auth-link";

const schema = z.object({ password: newPasswordRule, repeat: z.string().min(1, "Repite la contraseña.") })
  .refine(({ password, repeat }) => password === repeat, { path: ["repeat"], message: "Las contraseñas no coinciden." });

export function ResetForm() {
  const en = useLocale().locale === "en";
  return (
    <AuthForm
      title={en ? "Create a new password" : "Crea una contraseña nueva"}
      description={en ? "You can sign in with it once saved." : "Podrás iniciar sesión con ella en cuanto la guardes."}
      submitLabel={en ? "Save password" : "Guardar contraseña"}
      pendingLabel={en ? "Saving…" : "Guardando…"}
      schema={schema}
      onSubmit={async ({ password }) => {
        const token = tokenInput.safeParse(new URLSearchParams(window.location.hash.slice(1)).get("token"));
        if (!token.success) return en ? "Open the link in your email or request a new one." : "Abre el enlace de tu correo o solicita uno nuevo.";
        await resetPassword(token.data, password);
        window.location.replace("/login");
      }}
      footer={<p className="text-sm"><AuthLink href="/recover">{en ? "Request another link" : "Solicitar otro enlace"}</AuthLink></p>}
    >
      {(errors) => (
        <>
          <PasswordField label={en ? "New password" : "Contraseña nueva"} name="password" autoComplete="new-password" required error={errors.password} />
          <PasswordField label={en ? "Repeat password" : "Repite la contraseña"} name="repeat" autoComplete="new-password" required error={errors.repeat} />
        </>
      )}
    </AuthForm>
  );
}
