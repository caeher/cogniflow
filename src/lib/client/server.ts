import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { demoEvidence, demoSessions } from "@/lib/demo/fixtures";
import { getIdentity, isPasswordRecoveryConfigured } from "@/lib/learning/auth";
import { concepts, prerequisites } from "@/lib/learning/graph";
import * as orchestrator from "@/lib/learning/orchestrator";
import type { LearningSession, PaginatedProgress } from "@/lib/learning/types";
import { pageInfo } from "@/lib/pagination";
import { isDemo } from "./index";

/** Lecturas de LearningClient durante el renderizado de servidor. */

export async function getAccountState() {
  return isDemo ? null : (await getIdentity())?.state ?? null;
}

export async function canRecoverPassword() {
  if (isDemo) return true;
  await connection();
  return isPasswordRecoveryConfigured();
}

export async function requirePageAccount(onboarding = false) {
  if (isDemo) return null;
  const identity = await getIdentity();
  if (!identity) redirect("/login");
  if (onboarding && identity.state.account.onboarded) redirect("/learn");
  if (!onboarding && !identity.state.account.onboarded) redirect("/onboarding");
  return identity;
}

export async function getOnboardingDraft() {
  const identity = await requirePageAccount(true);
  return identity ? orchestrator.getOnboardingDraft(identity.learnerId) : null;
}

export async function getSession(id: string): Promise<LearningSession | null> {
  if (!isDemo) {
    const identity = await requirePageAccount();
    return identity ? orchestrator.getSession(identity.learnerId, id) : null;
  }
  return demoSessions.find((session) => session.id === id) ?? null;
}

export async function getProgress(profile: string, page: number): Promise<PaginatedProgress> {
  const pageSize = 6;
  if (!isDemo) {
    const identity = await requirePageAccount();
    return orchestrator.getProgress(identity?.learnerId ?? null, page, pageSize);
  }
  const session = demoSessions.find(({ id }) => id === profile) ?? demoSessions[0];
  const evidence = demoEvidence[session.id];
  const evidencePage = pageInfo(evidence.length, pageSize, page);
  return { mastery: session.mastery, evidence: evidence.slice(evidencePage.offset, evidencePage.end), evidencePage, concepts };
}

/** Sesiones del menú lateral: las propias o, en modo demo, las de ejemplo. */
export async function getSessions() {
  if (isDemo) return getDemoSessions();
  const identity = await requirePageAccount();
  return identity ? orchestrator.listSessions(identity.learnerId) : [];
}

export async function getSessionHistory(page: number) {
  const pageSize = 12;
  const identity = await requirePageAccount();
  if (identity) return orchestrator.getSessionHistory(identity.learnerId, page, pageSize);
  const sessions = getDemoSessions().map((session) => ({ ...session, createdAt: null }));
  const info = pageInfo(sessions.length, pageSize, page);
  return { sessions: sessions.slice(info.offset, info.end), info };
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
