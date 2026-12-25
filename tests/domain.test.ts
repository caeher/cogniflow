import { describe, expect, it } from "vitest";
import { blockSchema } from "@/lib/genui/schema";
import { concepts, prerequisites } from "@/lib/learning/graph";
import { applyAttempt, masteryStatus } from "@/lib/learning/mastery";
import { buildPlan, orderedPrerequisites, selectNextConcept } from "@/lib/learning/prerequisites";
import { lessons, matchGoal, questions } from "@/lib/learning/questions";
import type { Mastery } from "@/lib/learning/types";
import { demoSessions } from "@/lib/demo/fixtures";

const unknown: Mastery = { concept: "pendiente", score: null, evidenceCount: 0, lastReviewedAt: null, status: "unknown" };

describe("dominio", () => {
  it("parte de 0.5 y aplica 0.7 × anterior + 0.3 × resultado", () => {
    expect(applyAttempt(unknown, "correct", true, "t").score).toBeCloseTo(0.65);
    expect(applyAttempt(unknown, "correct_with_hint", true, "t").score).toBeCloseTo(0.53);
    expect(applyAttempt(unknown, "incorrect", true, "t").score).toBeCloseTo(0.35);
  });

  it("solo cuenta como evidencia las preguntas distintas", () => {
    const once = applyAttempt(unknown, "correct", true, "t");
    expect(applyAttempt(once, "correct", false, "t").evidenceCount).toBe(1);
  });

  it.each([
    [null, 0, "unknown"],
    [0.59, 5, "reinforce"],
    [0.6, 1, "practicing"],
    [0.95, 2, "practicing"],
    [0.8, 3, "provisional"],
  ] as const)("score %s con %s evidencias: %s", (score, evidence, status) => {
    expect(masteryStatus(score, evidence)).toBe(status);
  });
});

describe("prerrequisitos", () => {
  it("ordena los ancestros antes que quien los requiere", () => {
    const order = orderedPrerequisites("tasa", prerequisites);
    expect(order).not.toContain("vectores");
    for (const { concept, prerequisite } of prerequisites) {
      if (order.includes(concept)) expect(order.indexOf(prerequisite)).toBeLessThan(order.indexOf(concept));
    }
  });

  it("rechaza ciclos", () => {
    const cycle = [{ concept: "a", prerequisite: "b" }, { concept: "b", prerequisite: "a" }];
    expect(() => orderedPrerequisites("a", cycle)).toThrow(/ciclo/);
  });

  it("da a los perfiles A y B de la guía rutas distintas", () => {
    const [a, b] = demoSessions;
    expect(selectNextConcept("descenso", prerequisites, a.mastery)).toBe("pendiente");
    expect(selectNextConcept("descenso", prerequisites, b.mastery)).toBe("descenso");
    expect(buildPlan("descenso", prerequisites, b.mastery).steps.at(-1)).toEqual({ concept: "descenso", status: "current" });
  });
});

describe("contenido revisado", () => {
  it.each(concepts.map(({ slug }) => slug))("%s tiene preguntas suficientes y lección válida", (slug) => {
    const own = questions.filter(({ concept }) => concept === slug);
    expect(own.length).toBeGreaterThanOrEqual(3);
    for (const { answer, options } of own) expect(options.map(({ id }) => id)).toContain(answer);
    expect(lessons[slug].text).toBeTruthy();
    for (const block of lessons[slug].blocks) blockSchema.parse(block);
  });

  it("tiene ids únicos", () => {
    expect(new Set(questions.map(({ id }) => id)).size).toBe(questions.length);
  });

  it.each([
    ["Quiero entender el descenso del gradiente", "descenso"],
    ["¿Cómo elijo la tasa de aprendizaje?", "tasa"],
    ["Entender qué mide una función de pérdida", "perdida"],
    ["How do derivatives work?", "derivadas"],
    ["Regla de la cadena", null],
  ])("relaciona «%s» con %s", (goal, concept) => {
    expect(matchGoal(goal)).toBe(concept);
  });
});
