import { getLocale } from "@/lib/i18n/server";
import type { Metadata } from "next";
import Link from "next/link";
import { Button, Card, CardContent, CardHeader, CardTitle, PageHeader } from "ues-ui";
import { PaginationControls } from "@/components/pagination-controls";
import { getSessionHistory } from "@/lib/client/server";
import { formatLocalizedDate } from "@/lib/format";
import { parsePage } from "@/lib/pagination";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getLocale()) === "en" ? "Sessions" : "Sesiones" };
}

export default async function SessionsPage({ searchParams }: PageProps<"/sessions">) {
  const locale = await getLocale();
  const en = locale === "en";
  const { pagina } = await searchParams;
  const { sessions, info } = await getSessionHistory(parsePage(pagina));

  return (
    <div className="mx-auto grid w-full max-w-3xl gap-6 px-4 py-8 sm:px-6">
      <PageHeader
        title={en ? "Sessions" : "Sesiones"}
        actions={<Button asChild size="sm" variant="outline"><Link href="/learn">{en ? "New session" : "Nueva sesión"}</Link></Button>}
      />
      <Card>
        <CardHeader>
          <CardTitle>{en ? "Session history" : "Historial de sesiones"}</CardTitle>
          <PaginationControls
            en={en}
            label={en ? "Session pages" : "Paginación de sesiones"}
            info={info}
            hrefForPage={(page) => page === 1 ? "/sessions" : `/sessions?pagina=${page}`}
          />
        </CardHeader>
        <CardContent>
          {sessions.length === 0 ? (
            <p className="text-sm text-muted-foreground">{en ? "No sessions yet." : "Aún no hay sesiones."}</p>
          ) : (
            <ul className="divide-y divide-border">
              {sessions.map(({ id, title, createdAt }) => (
                <li key={id}>
                  <Link
                    href={`/learn/${id}`}
                    className="flex flex-col gap-x-4 gap-y-1 rounded-md px-3 py-3 hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring sm:flex-row sm:items-baseline sm:justify-between"
                  >
                    <span className="min-w-0 font-medium wrap-break-word">{title}</span>
                    {createdAt && (
                      <time className="shrink-0 text-sm text-muted-foreground" dateTime={createdAt}>
                        {formatLocalizedDate(createdAt, locale)}
                      </time>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
