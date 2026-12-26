"use client";

import { useState } from "react";
import { ToggleGroup, ToggleGroupItem } from "ues-ui";
import { useLocale } from "@/lib/i18n/client";
import type { Language } from "@/lib/learning/types";

type LanguageToggleProps = {
  label: string;
  value: Language;
  onChange: (language: Language) => void;
  disabled?: boolean;
  showLabel?: boolean;
};

export function LanguageToggle({ label, value, onChange, disabled, showLabel }: LanguageToggleProps) {
  return (
    <div className="inline-flex w-fit flex-wrap items-center gap-x-3 gap-y-2">
      {showLabel && <span className="text-sm font-medium">{label}</span>}
      <ToggleGroup
        type="single"
        orientation="horizontal"
        variant="outline"
        size="sm"
        aria-label={label}
        value={value}
        disabled={disabled}
        onValueChange={(next) => {
          if (next === "es" || next === "en") onChange(next);
        }}
      >
        <ToggleGroupItem value="es" lang="es">Español</ToggleGroupItem>
        <ToggleGroupItem value="en" lang="en">English</ToggleGroupItem>
      </ToggleGroup>
    </div>
  );
}

export function LanguageSwitcher() {
  const { locale, setLocale } = useLocale();
  const [error, setError] = useState(false);
  const [pending, setPending] = useState(false);
  async function change(value: Language) {
    setPending(true);
    setError(false);
    try {
      await setLocale(value);
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="inline-flex flex-col items-start gap-1 text-sm">
      <LanguageToggle label={locale === "en" ? "Language" : "Idioma"} value={locale} disabled={pending} onChange={change} />
      {error && <span role="alert">{locale === "en" ? "Could not save language." : "No se pudo guardar el idioma."}</span>}
    </div>
  );
}
