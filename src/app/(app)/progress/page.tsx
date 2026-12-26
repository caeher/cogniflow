import type { Metadata } from "next";
import Link from "next/link";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  PageHeader,
  ProgressRing,
  StatCard,
  StatGrid,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Timeline,
  TimelineItem,
} from "ues-ui";
import { MasteryChart } from "@/components/learning/mastery-chart";
import { PaginationControls } from "@/components/pagination-controls";
import { formatDate, formatScore, masteryLabels, resultLabels } from "@/lib/format";
import { getDemoSessions, getGraph, getProgress } from "@/lib/client/server";
import { pageInfo, parsePage } from "@/lib/pagination";

export const metadata: Metadata = { title: "Progreso" };

export default async function ProgressPage({ searchParams }: PageProps<"/progress">) {
  const { perfil, conceptos, respuestas } = await searchParams;
  const profiles = getDemoSessions();
  const profile = profiles.find(({ id }) => id === perfil)?.id ?? profiles[0]?.id ?? "";
  const { mastery, evidence, concepts, evidencePage } = await getProgress(profile, parsePage(respuestas));
  const titles = new Map((concepts ?? getGraph().concepts).map(({ slug, title }) => [slug, title]));
  const title = (slug: string) => titles.get(slug) ?? slug;

  const count = (status: string) => mastery.filter((item) => item.status === status).length;
  const provisional = count("provisional");
  const evidenceTotal = mastery.reduce((total, item) => total + item.evidenceCount, 0);
  const conceptPage = pageInfo(mastery.length, 6, parsePage(conceptos));
  const visibleMastery = mastery.slice(conceptPage.offset, conceptPage.end);

  function progressHref(concept: number, answer: number) {
    const query = new URLSearchParams();
    if (profile) query.set("perfil", profile);
    if (concept > 1) query.set("conceptos", String(concept));
    if (answer > 1) query.set("respuestas", String(answer));
    return query.size ? `/progress?${query}` : "/progress";
  }

  return (
    <div className="mx-auto grid w-full max-w-5xl grid-cols-1 gap-6 px-4 py-8 sm:px-6">
      <PageHeader
        title="Progreso"
        description="Dominio estimado a partir de tus respuestas. No mide inteligencia ni capacidad."
        actions={
          profiles.length > 0 && (
            <nav aria-label="Perfil de ejemplo" className="flex gap-1">
              {profiles.map(({ id, title }) => (
                <Button key={id} asChild size="sm" variant={id === profile ? "secondary" : "ghost"}>
                  <Link href={`/progress?perfil=${id}`} aria-current={id === profile ? "page" : undefined}>
                    {title.split(" · ")[0]}
                  </Link>
                </Button>
              ))}
            </nav>
          )
        }
      />

      <StatGrid>
        <StatCard label="Dominio provisional" value={provisional} sub={`de ${mastery.length} conceptos`} />
        <StatCard label="Por reforzar" value={count("reinforce")} sub="conceptos que requieren práctica" />
        <StatCard label="Sin evidencia" value={count("unknown")} sub="conceptos sin respuestas evaluadas" />
        <StatCard label="Evidencias" value={evidenceTotal} sub="preguntas distintas evaluadas" />
      </StatGrid>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader>
            <CardTitle>Dominio por concepto</CardTitle>
            <PaginationControls
              label="Paginación de conceptos"
              info={conceptPage}
              hrefForPage={(page) => progressHref(page, evidencePage.page)}
            />
          </CardHeader>
          <CardContent className="grid gap-4">
            {visibleMastery.length === 0 && (
              <p className="text-sm text-muted-foreground">Crea una sesión para empezar a medir tu progreso.</p>
            )}
            {visibleMastery.length > 0 && (visibleMastery.some(({ score }) => score !== null)
              ? <MasteryChart data={visibleMastery.map((item) => ({ concept: title(item.concept), score: item.score }))} />
              : <p className="text-sm text-muted-foreground">Estos conceptos aún no tienen respuestas evaluadas.</p>
            )}
            {visibleMastery.length > 0 && <Table aria-label="Detalle del dominio por concepto">
              <TableHeader>
                <TableRow>
                  <TableHead>Concepto</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Dominio</TableHead>
                  <TableHead className="text-right">Evidencias</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleMastery.map((item) => (
                  <TableRow key={item.concept}>
                    <TableCell className="font-medium">{title(item.concept)}</TableCell>
                    <TableCell>
                      <Badge variant={masteryLabels[item.status].variant}>{masteryLabels[item.status].label}</Badge>
                    </TableCell>
                    <TableCell className="tabular text-right">{formatScore(item.score)}</TableCell>
                    <TableCell className="tabular text-right">{item.evidenceCount}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>}
          </CardContent>
        </Card>
        <div className="grid min-w-0 gap-6">
          {mastery.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Conceptos con dominio provisional</CardTitle>
              </CardHeader>
              <CardContent className="grid place-items-center">
                <ProgressRing
                  value={provisional}
                  max={mastery.length}
                  size={148}
                  label={`${provisional} de ${mastery.length}`}
                  aria-label="Conceptos con dominio provisional"
                />
              </CardContent>
            </Card>
          )}
          <Card>
            <CardHeader>
              <CardTitle>{profile ? "Muestra de respuestas" : "Historial de respuestas evaluadas"}</CardTitle>
              <PaginationControls
                label="Paginación de respuestas"
                info={evidencePage}
                hrefForPage={(page) => progressHref(conceptPage.page, page)}
              />
            </CardHeader>
            <CardContent>
              {evidence.length === 0 ? (
                <p className="text-sm text-muted-foreground">Todavía no hay respuestas evaluadas.</p>
              ) : (
                <Timeline>
                  {evidence.map((item) => (
                    <TimelineItem key={item.id} title={item.activity} tone={resultLabels[item.result].variant}>
                      {title(item.concept)} · {resultLabels[item.result].label}
                      <br />
                      <time dateTime={item.createdAt}>{formatDate(item.createdAt)}</time>
                    </TimelineItem>
                  ))}
                </Timeline>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
