import { describe, expect, it } from "vitest";
import { concepts, demoFeedback, demoSessions, prerequisites } from "@/lib/demo/fixtures";
import { presentationSchema } from "@/lib/genui/schema";

const blocks = demoSessions.flatMap((s) => s.messages.flatMap((m) => m.presentation?.blocks ?? []));

describe("datos demo", () => {
  it("cumplen el esquema de presentación", () => {
    for (const message of demoSessions.flatMap((s) => s.messages)) {
      if (message.presentation) presentationSchema.parse(message.presentation);
    }
  });

  it("solo relacionan conceptos existentes", () => {
    const slugs = new Set(concepts.map((c) => c.slug));
    for (const edge of prerequisites) {
      expect(slugs.has(edge.concept) && slugs.has(edge.prerequisite)).toBe(true);
    }
  });

  it("tienen feedback para cada opción de cada quiz", () => {
    for (const block of blocks) {
      if (block.type !== "quiz" || !block.activityId) continue;
      expect(Object.keys(demoFeedback[block.activityId] ?? {}).sort()).toEqual(block.options.map((o) => o.id).sort());
    }
  });

  it("los dos perfiles comparten objetivo y difieren en el siguiente concepto", () => {
    const [a, b] = demoSessions;
    expect(a.goal).toBe(b.goal);
    expect(a.plan.nextConcept).not.toBe(b.plan.nextConcept);
  });
});
