import type { Metadata } from "next";
import Link from "next/link";
import { Button, Card, CardContent, CardHeader, CardTitle, PageHeader } from "ues-ui";
import { PaginationControls } from "@/components/pagination-controls";
import { getSessionHistory } from "@/lib/client/server";
import { formatDate } from "@/lib/format";
import { parsePage } from "@/lib/pagination";

export const metadata: Metadata = { title: "Sesiones" };

export default async function SessionsPage({ searchParams }: PageProps<"/sessions">) {
  const { pagina } = await searchParams;
  const { sessions, info } = await getSessionHistory(parsePage(pagina));

  return (
    <div className="mx-auto grid w-full max-w-3xl gap-6 px-4 py-8 sm:px-6">
      <PageHeader
        title="Sesiones"
        actions={<Button asChild size="sm" variant="outline"><Link href="/learn">Nueva sesión</Link></Button>}
      />
      <Card>
        <CardHeader>
          <CardTitle>Historial de sesiones</CardTitle>
          <PaginationControls
            label="Paginación de sesiones"
            info={info}
            hrefForPage={(page) => page === 1 ? "/sessions" : `/sessions?pagina=${page}`}
          />
        </CardHeader>
        <CardContent>
          {sessions.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aún no hay sesiones.</p>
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
                        {formatDate(createdAt)}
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
