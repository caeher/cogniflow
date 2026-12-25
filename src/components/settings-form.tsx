"use client";

import { useSyncExternalStore } from "react";
import { Button, Card, CardContent, PageHeader, SelectField, SwitchField, useTheme, type ThemePreference } from "ues-ui";
import type { Language } from "@/lib/learning/types";
import { updatePreferences, usePreferences } from "@/lib/preferences";

const noop = () => () => {};

export function SettingsForm() {
  const preferences = usePreferences();
  const { preference, setPreference } = useTheme();
  // El tema guardado solo se conoce en el navegador.
  const mounted = useSyncExternalStore(noop, () => true, () => false);

  function restore() {
    updatePreferences({ language: "es", showReasons: true });
    setPreference("system");
  }

  return (
    <div className="mx-auto grid w-full max-w-2xl gap-6 px-4 py-8 sm:px-6">
      <PageHeader title="Ajustes" description="Los cambios se guardan al momento y solo en este navegador." />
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
            onValueChange={(value) => updatePreferences({ language: value as Language })}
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
            onCheckedChange={(checked) => updatePreferences({ showReasons: checked })}
          />
          <div>
            <Button variant="outline" onClick={restore}>
              Restablecer ajustes
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
