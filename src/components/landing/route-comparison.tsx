import { Card, CardContent, Stepper } from "ues-ui";
import { concepts, demoSessions } from "@/lib/demo/fixtures";

const stepStatus = { done: "complete", current: "current", pending: "upcoming" } as const;
const titleOf = (slug: string) => concepts.find((concept) => concept.slug === slug)?.title ?? slug;
const captions: Record<string, string> = {
  "demo-a": "Si te cuesta la pendiente",
  "demo-b": "Si ya tienes las bases",
};

/** El mismo objetivo con dos puntos de partida: los perfiles ficticios A y B. */
export function RouteComparison() {
  return (
    <figure className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {demoSessions.map(({ id, plan }) => (
          <Card key={id}>
            <CardContent className="grid gap-3">
              <div>
                <p className="text-sm text-muted-foreground">{captions[id]}</p>
                <p className="text-lg leading-snug font-semibold">
                  Empiezas en el paso {plan.steps.findIndex(({ status }) => status === "current") + 1}
                </p>
              </div>
              <Stepper steps={plan.steps.map(({ concept, status }) => ({ label: titleOf(concept), status: stepStatus[status] }))} />
            </CardContent>
          </Card>
        ))}
      </div>
      <figcaption className="text-sm text-muted-foreground">
        Dos rutas de ejemplo hacia el mismo objetivo: comprender el descenso del gradiente.
      </figcaption>
    </figure>
  );
}
