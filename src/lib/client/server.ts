import "server-only";
import { cookies } from "next/headers";
import * as englishDemo from "@/lib/demo/fixtures-en";
import { englishConcepts } from "@/lib/demo/graph-en";
import type { Language } from "@/lib/learning/types";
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
  const locale = (await cookies()).get("cogniflow-language")?.value;
  return (locale === "en" ? englishDemo.demoSessions : demoSessions).find((session) => session.id === id) ?? null;
}

export async function getProgress(profile: string, page: number): Promise<PaginatedProgress> {
  const pageSize = 6;
  if (!isDemo) {
    const identity = await requirePageAccount();
    return orchestrator.getProgress(identity?.learnerId ?? null, page, pageSize);
  }
  const en = (await cookies()).get("cogniflow-language")?.value === "en";
  const sessions = en ? englishDemo.demoSessions : demoSessions;
  const session = sessions.find(({ id }) => id === profile) ?? sessions[0];
  const evidence = (en ? englishDemo.demoEvidence : demoEvidence)[session.id];
  const evidencePage = pageInfo(evidence.length, pageSize, page);
  return { mastery: session.mastery, evidence: evidence.slice(evidencePage.offset, evidencePage.end), evidencePage, concepts: en ? englishConcepts : concepts };
}

/** Sesiones del menú lateral: las propias o, en modo demo, las de ejemplo. */
export async function getSessions() {
  if (isDemo) return getDemoSessions((await cookies()).get("cogniflow-language")?.value === "en" ? "en" : "es");
  const identity = await requirePageAccount();
  return identity ? orchestrator.listSessions(identity.learnerId) : [];
}

export async function getSessionHistory(page: number) {
  const pageSize = 12;
  const identity = await requirePageAccount();
  if (identity) return orchestrator.getSessionHistory(identity.learnerId, page, pageSize);
  const sessions = getDemoSessions((await cookies()).get("cogniflow-language")?.value === "en" ? "en" : "es").map((session) => ({ ...session, createdAt: null }));
  const info = pageInfo(sessions.length, pageSize, page);
  return { sessions: sessions.slice(info.offset, info.end), info };
}

/** Perfiles A y B. Vacío fuera del modo demo. */
export function getDemoSessions(locale: Language = "es") {
  return isDemo ? (locale === "en" ? englishDemo.demoSessions : demoSessions).map(({ id, title }) => ({ id, title })) : [];
}

/** Ruta fija del onboarding en modo demo. Con la API, la ruta llega al crear la sesión. */
export function getDemoPlan(locale: Language = "es") {
  return isDemo ? (locale === "en" ? englishDemo.demoSessions : demoSessions)[0].plan : null;
}

export function getGraph(locale: Language = "es") {
  return { concepts: isDemo && locale === "en" ? englishConcepts : concepts, prerequisites };
}
