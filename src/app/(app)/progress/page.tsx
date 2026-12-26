import { getLocale } from "@/lib/i18n/server";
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
import { formatLocalizedDate, formatScore, masteryLabels, resultLabels, englishMasteryLabels, englishResultLabels } from "@/lib/format";
import { getDemoSessions, getGraph, getProgress } from "@/lib/client/server";
import { pageInfo, parsePage } from "@/lib/pagination";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getLocale()) === "en" ? "Progress" : "Progreso" };
}

export default async function ProgressPage({ searchParams }: PageProps<"/progress">) {
  const locale = await getLocale();
  const en = locale === "en";
  const masteryText = en ? englishMasteryLabels : masteryLabels;
  const resultText = en ? englishResultLabels : resultLabels;
  const { perfil, conceptos, respuestas } = await searchParams;
  const profiles = getDemoSessions(locale);
  const profile = profiles.find(({ id }) => id === perfil)?.id ?? profiles[0]?.id ?? "";
  const { mastery, evidence, concepts, evidencePage } = await getProgress(profile, parsePage(respuestas));
  const titles = new Map((concepts ?? getGraph(locale).concepts).map(({ slug, title }) => [slug, title]));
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
        title={en ? "Progress" : "Progreso"}
        description={en ? "Mastery estimated from your answers. It does not measure intelligence or ability." : "Dominio estimado a partir de tus respuestas. No mide inteligencia ni capacidad."}
        actions={
          profiles.length > 0 && (
            <nav aria-label={en ? "Example profile" : "Perfil de ejemplo"} className="flex gap-1">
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
        <StatCard label={en ? "Provisional mastery" : "Dominio provisional"} value={provisional} sub={en ? `of ${mastery.length} concepts` : `de ${mastery.length} conceptos`} />
        <StatCard label={en ? "Needs practice" : "Por reforzar"} value={count("reinforce")} sub={en ? "concepts requiring practice" : "conceptos que requieren práctica"} />
        <StatCard label={en ? "No evidence" : "Sin evidencia"} value={count("unknown")} sub={en ? "concepts without assessed answers" : "conceptos sin respuestas evaluadas"} />
        <StatCard label={en ? "Evidence" : "Evidencias"} value={evidenceTotal} sub={en ? "distinct questions assessed" : "preguntas distintas evaluadas"} />
      </StatGrid>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader>
            <CardTitle>{en ? "Mastery by concept" : "Dominio por concepto"}</CardTitle>
            <PaginationControls
              en={en}
              label={en ? "Concept pages" : "Paginación de conceptos"}
              info={conceptPage}
              hrefForPage={(page) => progressHref(page, evidencePage.page)}
            />
          </CardHeader>
          <CardContent className="grid gap-4">
            {visibleMastery.length === 0 && (
              <p className="text-sm text-muted-foreground">{en ? "Create a session to start tracking your progress." : "Crea una sesión para empezar a medir tu progreso."}</p>
            )}
            {visibleMastery.length > 0 && (visibleMastery.some(({ score }) => score !== null)
              ? <MasteryChart data={visibleMastery.map((item) => ({ concept: title(item.concept), score: item.score }))} />
              : <p className="text-sm text-muted-foreground">{en ? "These concepts have no assessed answers yet." : "Estos conceptos aún no tienen respuestas evaluadas."}</p>
            )}
            {visibleMastery.length > 0 && <Table aria-label={en ? "Mastery by concept details" : "Detalle del dominio por concepto"}>
              <TableHeader>
                <TableRow>
                  <TableHead>{en ? "Concept" : "Concepto"}</TableHead>
                  <TableHead>{en ? "Status" : "Estado"}</TableHead>
                  <TableHead className="text-right">{en ? "Mastery" : "Dominio"}</TableHead>
                  <TableHead className="text-right">{en ? "Evidence" : "Evidencias"}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleMastery.map((item) => (
                  <TableRow key={item.concept}>
                    <TableCell className="font-medium">{title(item.concept)}</TableCell>
                    <TableCell>
                      <Badge variant={masteryText[item.status].variant}>{masteryText[item.status].label}</Badge>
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
                <CardTitle>{en ? "Concepts with provisional mastery" : "Conceptos con dominio provisional"}</CardTitle>
              </CardHeader>
              <CardContent className="grid place-items-center">
                <ProgressRing
                  value={provisional}
                  max={mastery.length}
                  size={148}
                  label={`${provisional} ${en ? "of" : "de"} ${mastery.length}`}
                  aria-label={en ? "Concepts with provisional mastery" : "Conceptos con dominio provisional"}
                />
              </CardContent>
            </Card>
          )}
          <Card>
            <CardHeader>
              <CardTitle>{profile ? (en ? "Sample answers" : "Muestra de respuestas") : (en ? "Assessed answer history" : "Historial de respuestas evaluadas")}</CardTitle>
              <PaginationControls
              en={en}
                label={en ? "Answer pages" : "Paginación de respuestas"}
                info={evidencePage}
                hrefForPage={(page) => progressHref(conceptPage.page, page)}
              />
            </CardHeader>
            <CardContent>
              {evidence.length === 0 ? (
                <p className="text-sm text-muted-foreground">{en ? "No assessed answers yet." : "Todavía no hay respuestas evaluadas."}</p>
              ) : (
                <Timeline>
                  {evidence.map((item) => (
                    <TimelineItem key={item.id} title={item.activity} tone={resultText[item.result].variant}>
                      {title(item.concept)} · {resultText[item.result].label}
                      <br />
                      <time dateTime={item.createdAt}>{formatLocalizedDate(item.createdAt, locale)}</time>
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
