"use client";

import { useState, useSyncExternalStore } from "react";
import { Alert, AlertDescription, Button, Card, CardContent, PageHeader, SelectField, SwitchField, useTheme, type ThemePreference } from "ues-ui";
import { isDemo } from "@/lib/client";
import { defaultPreferences, type Preferences } from "@/lib/learning/account-contracts";
import { useLocale } from "@/lib/i18n/client";
import { useUpdatePreferences, usePreferences } from "@/lib/preferences";
import { LanguageToggle } from "./layout/language-switcher";

const noop = () => () => {};

export function SettingsForm() {
  const preferences = usePreferences();
  const updatePreferences = useUpdatePreferences();
  const { locale, setLocale } = useLocale();
  const en = locale === "en";
  const [status, setStatus] = useState<"idle" | "saving" | "error">("idle");
  const { preference, setPreference } = useTheme();
  // El tema guardado solo se conoce en el navegador.
  const mounted = useSyncExternalStore(noop, () => true, () => false);

  async function save(changes: Partial<Preferences>, restoreTheme = false) {
    setStatus("saving");
    try {
      if (changes.language) await setLocale(changes.language);
      const other = { ...changes };
      delete other.language;
      if (Object.keys(other).length) await updatePreferences(other);
      if (restoreTheme) setPreference("system");
      setStatus("idle");
    } catch {
      setStatus("error");
    }
  }

  return (
    <div className="mx-auto grid w-full max-w-2xl gap-6 px-4 py-8 sm:px-6">
      <PageHeader title={en ? "Settings" : "Ajustes"} description={isDemo ? (en ? "Changes are saved in this browser." : "Los cambios se guardan en este navegador.") : (en ? "Language and recommendations are saved to your account. Theme is saved in this browser." : "El idioma y las recomendaciones se guardan en tu cuenta. El tema se guarda en este navegador.")} />
      <Card>
        <CardContent className="grid gap-6">
          <div className="grid gap-2">
            <LanguageToggle
              label={en ? "Language" : "Idioma"}
              showLabel
              value={locale}
              disabled={status === "saving"}
              onChange={(language) => void save({ language })}
            />
            <p className="text-sm text-muted-foreground">
              {en ? "Used for the interface and new lessons." : "Se usa en la interfaz y en las lecciones nuevas."}
            </p>
          </div>
          <SelectField
            label={en ? "Theme" : "Tema"}
            options={[
              { value: "system", label: en ? "System" : "Igual que el sistema" },
              { value: "light", label: en ? "Light" : "Claro" },
              { value: "dark", label: en ? "Dark" : "Oscuro" },
            ]}
            value={mounted ? preference : "system"}
            onValueChange={(value) => setPreference(value as ThemePreference)}
          />
          <SwitchField
            label={en ? "Show the reason for each recommendation" : "Mostrar el motivo de cada recomendación"}
            hint={en ? "Shown next to the next concept in your path." : "Aparece junto al siguiente concepto de tu ruta."}
            checked={preferences.showReasons}
            disabled={status === "saving"}
            onCheckedChange={(checked) => void save({ showReasons: checked })}
          />
          {status === "error" && <Alert variant="destructive"><AlertDescription>{en ? "Could not save the setting. Please try again." : "No pudimos guardar el ajuste. Inténtalo de nuevo."}</AlertDescription></Alert>}
          <div>
            <Button variant="outline" disabled={status === "saving"} onClick={() => void save(defaultPreferences, true)}>
              {en ? "Reset settings" : "Restablecer ajustes"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
