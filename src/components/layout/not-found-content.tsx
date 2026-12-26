import Link from "next/link";
import { Button, Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "ues-ui";
import { getLocale } from "@/lib/i18n/server";

export async function NotFoundContent() {
  const en = (await getLocale()) === "en";
  return (
    <Empty className="h-full min-h-80">
      <EmptyHeader>
        <EmptyTitle>{en ? "Page not found" : "No encontramos esta página"}</EmptyTitle>
        <EmptyDescription>{en ? "The session may not exist or the link may be incomplete." : "Puede que la sesión no exista o que el enlace esté incompleto."}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button asChild>
          <Link href="/learn">{en ? "Go to Learn" : "Ir a Aprender"}</Link>
        </Button>
      </EmptyContent>
    </Empty>
  );
}
