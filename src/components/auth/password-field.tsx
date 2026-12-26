"use client";
import { useState, type ComponentProps } from "react";
import { Button, TextField } from "ues-ui";
import { Eye, EyeOff } from "lucide-react";
import { useLocale } from "@/lib/i18n/client";

export function PasswordField(props: Omit<ComponentProps<typeof TextField>, "type" | "endAddon">) {
  const [visible, setVisible] = useState(false);
  const en = useLocale().locale === "en";
  const label = visible ? (en ? "Hide password" : "Ocultar contraseña") : (en ? "Show password" : "Mostrar contraseña");
  return <TextField {...props} type={visible ? "text" : "password"} endAddon={
    <Button type="button" variant="ghost" size="icon-sm" aria-label={label} onClick={() => setVisible(!visible)}>
      {visible ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
    </Button>
  } />;
}
