"use client";

import { useLocale } from "@/lib/i18n/client";
import { useRouter } from "next/navigation";
import { startTransition } from "react";
import { Button, Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "ues-ui";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const en = useLocale().locale === "en";
  const router = useRouter();
  const retry = () =>
    startTransition(() => {
      router.refresh();
      reset();
    });
  return (
    <Empty className="h-full min-h-80" role="alert">
      <EmptyHeader>
        <EmptyTitle>{en ? "Could not load this page" : "No pudimos cargar esta pantalla"}</EmptyTitle>
        <EmptyDescription>{en ? "Please try again. If the problem continues, come back later." : "Vuelve a intentarlo. Si continúa, regresa más tarde."}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button onClick={retry}>{en ? "Try again" : "Reintentar"}</Button>
      </EmptyContent>
    </Empty>
  );
}
