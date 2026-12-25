"use client";

import { useState, useSyncExternalStore } from "react";
import { Alert, AlertDescription, Button, Card, CardContent, PageHeader, SelectField, SwitchField, useTheme, type ThemePreference } from "ues-ui";
import { isDemo } from "@/lib/client";
import { defaultPreferences, type Preferences } from "@/lib/learning/account-contracts";
import type { Language } from "@/lib/learning/types";
import { useUpdatePreferences, usePreferences } from "@/lib/preferences";

const noop = () => () => {};

export function SettingsForm() {
  const preferences = usePreferences();
  const updatePreferences = useUpdatePreferences();
  const [status, setStatus] = useState<"idle" | "saving" | "error">("idle");
  const { preference, setPreference } = useTheme();
  // El tema guardado solo se conoce en el navegador.
  const mounted = useSyncExternalStore(noop, () => true, () => false);

  async function save(changes: Partial<Preferences>, restoreTheme = false) {
    setStatus("saving");
    try {
      await updatePreferences(changes);
      if (restoreTheme) setPreference("system");
      setStatus("idle");
    } catch {
      setStatus("error");
    }
  }

  return (
    <div className="mx-auto grid w-full max-w-2xl gap-6 px-4 py-8 sm:px-6">
      <PageHeader title="Ajustes" description={isDemo ? "Los cambios se guardan en este navegador." : "El idioma y las recomendaciones se guardan en tu cuenta. El tema se guarda en este navegador."} />
      <Card>
        <CardContent className="grid gap-6">
          <SelectField
            label="Idioma de las lecciones"
            hint="Se propone al crear una sesión. Los menús siguen en español."
            options={[
              { value: "es", label: "Español" },
              { value: "en", label: "Inglés" },
            ]}
            value={preferences.language}
            disabled={status === "saving"}
            onValueChange={(value) => void save({ language: value as Language })}
          />
          <SelectField
            label="Tema"
            options={[
              { value: "system", label: "Igual que el sistema" },
              { value: "light", label: "Claro" },
              { value: "dark", label: "Oscuro" },
            ]}
            value={mounted ? preference : "system"}
            onValueChange={(value) => setPreference(value as ThemePreference)}
          />
          <SwitchField
            label="Mostrar el motivo de cada recomendación"
            hint="Aparece junto al siguiente concepto de tu ruta."
            checked={preferences.showReasons}
            disabled={status === "saving"}
            onCheckedChange={(checked) => void save({ showReasons: checked })}
          />
          {status === "error" && <Alert variant="destructive"><AlertDescription>No pudimos guardar el ajuste. Inténtalo de nuevo.</AlertDescription></Alert>}
          <div>
            <Button variant="outline" disabled={status === "saving"} onClick={() => void save(defaultPreferences, true)}>
              Restablecer ajustes
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
