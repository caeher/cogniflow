"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Alert, AlertDescription, Button } from "ues-ui";
import { z } from "zod";
import { useLocale } from "@/lib/i18n/client";
import { translateError } from "@/lib/i18n/errors";
import { LearningClientError } from "@/lib/client";

type Errors<K extends string> = Partial<Record<K, string>>;

type Props<K extends string> = {
  title: string;
  description: ReactNode;
  submitLabel: string;
  pendingLabel: string;
  schema: z.ZodType<Record<K, string>>;
  /** Devuelve un mensaje si el envío no se acepta. */
  onSubmit: (values: Record<K, string>) => Promise<string | void>;
  children: (errors: Errors<K>) => ReactNode;
  footer?: ReactNode;
};

/** Estructura, validación y envío comunes a las pantallas de acceso. */
export function AuthForm<K extends string>({ title, description, submitLabel, pendingLabel, schema, onSubmit, children, footer }: Props<K>) {
  const { locale } = useLocale();
  const [errors, setErrors] = useState<Errors<K>>({});
  const [failure, setFailure] = useState<string>();
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const result = schema.safeParse(Object.fromEntries(new FormData(form)));
    setFailure(undefined);
    if (!result.success) {
      const next: Errors<K> = {};
      for (const { path, message } of result.error.issues) next[path[0] as K] ??= translateError(message, locale);
      setErrors(next);
      const first = form.elements.namedItem(String(result.error.issues[0].path[0]));
      if (first instanceof HTMLElement) first.focus();
      return;
    }
    setErrors({});
    setPending(true);
    try {
      setFailure((await onSubmit(result.data)) ?? undefined);
    } catch (error) {
      setFailure(error instanceof LearningClientError ? translateError(error.message, locale) : (locale === "en" ? "Could not complete the request. Please try again." : "No pudimos completar la solicitud. Inténtalo de nuevo."));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid gap-6">
      <header className="grid gap-1.5">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="text-sm text-muted-foreground">{description}</p>
      </header>
      <form onSubmit={submit} noValidate className="grid gap-5">
        {children(errors)}
        {failure && (
          <Alert variant="destructive">
            <AlertDescription>{failure}</AlertDescription>
          </Alert>
        )}
        <Button type="submit" disabled={pending}>
          {pending ? pendingLabel : submitLabel}
        </Button>
      </form>
      {footer}
    </div>
  );
}

export const emailRule = z.string().trim().toLowerCase().max(254).pipe(z.email("Escribe un correo válido, como nombre@ejemplo.com."));
export const newPasswordRule = z.string().min(8, "Usa 8 caracteres como mínimo.").max(128, "Usa 128 caracteres como máximo.");
