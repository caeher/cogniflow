import "server-only";
import { isDemo } from "@/lib/client";
import { demoEvidence, demoSessions } from "@/lib/demo/fixtures";
import { concepts, prerequisites } from "./graph";
import { getLearnerId } from "./learner";
import * as orchestrator from "./orchestrator";
import type { LearningSession, Progress } from "./types";

/** Lecturas de las páginas de servidor: datos demo u orquestador, según la configuración. */

export async function getSession(id: string): Promise<LearningSession | null> {
  if (!isDemo) {
    const learnerId = await getLearnerId();
    return learnerId ? orchestrator.getSession(learnerId, id) : null;
  }
  return demoSessions.find((session) => session.id === id) ?? null;
}

export async function getProgress(profile: string): Promise<Progress> {
  if (!isDemo) return orchestrator.getProgress(await getLearnerId());
  const session = demoSessions.find(({ id }) => id === profile) ?? demoSessions[0];
  return { mastery: session.mastery, evidence: demoEvidence[session.id] };
}

/** Sesiones del menú lateral: las propias o, en modo demo, las de ejemplo. */
export async function getSessions() {
  if (isDemo) return getDemoSessions();
  const learnerId = await getLearnerId();
  return learnerId ? orchestrator.listSessions(learnerId) : [];
}

/** Perfiles A y B. Vacío fuera del modo demo. */
export function getDemoSessions() {
  return isDemo ? demoSessions.map(({ id, title }) => ({ id, title })) : [];
}

/** Ruta fija del onboarding en modo demo. Con la API, la ruta llega al crear la sesión. */
export function getDemoPlan() {
  return isDemo ? demoSessions[0].plan : null;
}

export function getGraph() {
  return { concepts, prerequisites };
}
