import "server-only";
import { conceptTitle } from "./graph";
import type { Concept, Language, Mastery, Plan, Prerequisite } from "./types";

const directPrerequisites = (concept: string, edges: Prerequisite[]) =>
  edges.filter((edge) => edge.concept === concept).map((edge) => edge.prerequisite);

/** Ancestros del objetivo en orden topológico. Lanza un error si el grafo tiene ciclos. */
export function orderedPrerequisites(goal: string, edges: Prerequisite[]): string[] {
  const order: string[] = [];
  const state = new Map<string, "visiting" | "done">();
  function visit(concept: string) {
    if (state.get(concept) === "done") return;
    if (state.get(concept) === "visiting") throw new Error(`El grafo de prerrequisitos tiene un ciclo en «${concept}»`);
    state.set(concept, "visiting");
    directPrerequisites(concept, edges).forEach(visit);
    state.set(concept, "done");
    order.push(concept);
  }
  visit(goal);
  return order.slice(0, -1);
}

/** Primer prerrequisito sin dominar cuyos propios prerrequisitos sí lo están; si no hay, el objetivo. */
export function selectNextConcept(goal: string, edges: Prerequisite[], mastery: Mastery[]): string {
  const mastered = masteredSet(mastery);
  const next = orderedPrerequisites(goal, edges).find(
    (concept) => !mastered.has(concept) && directPrerequisites(concept, edges).every((item) => mastered.has(item)),
  );
  return next ?? goal;
}

/** Ruta completa con el motivo de la recomendación. */
export function buildPlan(goal: string, edges: Prerequisite[], mastery: Mastery[], concepts?: Concept[], language: Language = "es"): Plan {
  const mastered = masteredSet(mastery);
  const nextConcept = selectNextConcept(goal, edges, mastery);
  return {
    nextConcept,
    reason: explain(goal, nextConcept, mastery, (slug) => concepts?.find((item) => item.slug === slug)?.title ?? conceptTitle(slug), language),
    steps: [...orderedPrerequisites(goal, edges), goal].map((concept) => ({
      concept,
      status: concept === nextConcept ? "current" : mastered.has(concept) ? "done" : "pending",
    })),
  };
}

const masteredSet = (mastery: Mastery[]) =>
  new Set(mastery.filter(({ status }) => status === "provisional").map(({ concept }) => concept));

function explain(goal: string, next: string, mastery: Mastery[], titleOf: (slug: string) => string, language: Language): string {
  const status = mastery.find(({ concept }) => concept === next)?.status ?? "unknown";
  const title = titleOf(next);
  const goalTitle = titleOf(goal);
  if (language === "en") {
    if (next === goal) return status === "provisional"
      ? `You have provisional mastery of “${title}”. You can review it or start another session.`
      : `You can work on “${title}”. You have enough evidence on its prerequisites.`;
    if (status === "reinforce") return `Your answers show that you need more practice on “${title}” to reach “${goalTitle}”.`;
    if (status === "unknown") return `“${title}” is needed for “${goalTitle}”, and we don’t have evidence of your understanding yet.`;
    return `You’re making progress on “${title}”. A few more correct answers will help confirm you’re ready for “${goalTitle}”.`;
  }
  if (next === goal) {
    return status === "provisional"
      ? `Ya tienes dominio provisional en «${title}», tu objetivo. Puedes repasarlo o empezar otra sesión.`
      : `Puedes trabajar «${title}»: tienes evidencia suficiente en todo lo que requiere.`;
  }
  switch (status) {
    case "unknown":
      return `Recomendamos «${title}» porque aún no tenemos respuestas tuyas y es necesario para llegar a «${goalTitle}».`;
    case "reinforce":
      return `Recomendamos «${title}» porque tus respuestas muestran que aún necesitas practicarlo, y es necesario para llegar a «${goalTitle}».`;
    default:
      return `Vas bien en «${title}». Unas respuestas correctas más confirmarán que puedes avanzar hacia «${goalTitle}».`;
  }
}
