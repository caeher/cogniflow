"use client";

import { useRouter } from "next/navigation";
import { startTransition } from "react";
import { Button, Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "ues-ui";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const router = useRouter();
  const retry = () =>
    startTransition(() => {
      router.refresh();
      reset();
    });
  return (
    <Empty className="h-full min-h-80" role="alert">
      <EmptyHeader>
        <EmptyTitle>No pudimos cargar esta pantalla</EmptyTitle>
        <EmptyDescription>Vuelve a intentarlo. Si continúa, regresa más tarde.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button onClick={retry}>Reintentar</Button>
      </EmptyContent>
    </Empty>
  );
}
