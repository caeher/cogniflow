import { describe, expect, it } from "vitest";
import { blockSchema, presentationSchema } from "@/lib/genui/schema";

const text = { type: "explanation", markdown: "La pendiente indica..." };

describe("presentationSchema", () => {
  it("acepta el ejemplo de contrato de la guía", () => {
    const result = presentationSchema.safeParse({
      version: 1,
      blocks: [
        text,
        { type: "gradient", initialX: 4, learningRate: 0.15, iterations: 6 },
        {
          type: "quiz",
          activityId: "q-003",
          question: "¿Qué ocurre si aumenta demasiado la tasa?",
          options: [
            { id: "a", label: "Puede oscilar o divergir" },
            { id: "b", label: "Siempre converge" },
          ],
        },
      ],
    });
    expect(result.success).toBe(true);
  });

  it("rechaza más de 8 bloques y versiones desconocidas", () => {
    expect(presentationSchema.safeParse({ version: 1, blocks: Array(9).fill(text) }).success).toBe(false);
    expect(presentationSchema.safeParse({ version: 2, blocks: [text] }).success).toBe(false);
  });
});

describe("blockSchema", () => {
  it.each([
    ["tipo desconocido", { type: "html", html: "<b>x</b>" }],
    ["propiedad extra", { ...text, onClick: "alert(1)" }],
    ["respuesta correcta filtrada", { type: "quiz", question: "q", options: [{ id: "a", label: "a" }, { id: "b", label: "b" }], answer: "a" }],
    ["ids de opción repetidos", { type: "quiz", question: "q", options: [{ id: "a", label: "a" }, { id: "a", label: "b" }] }],
    ["número no finito", { type: "gradient", initialX: Infinity, learningRate: 0.1, iterations: 3 }],
    ["series de distinto largo", { type: "chart", labels: ["a", "b"], values: [1] }],
    ["más de 100 puntos", { type: "chart", labels: Array(101).fill("a"), values: Array(101).fill(1) }],
  ])("rechaza %s", (_name, block) => {
    expect(blockSchema.safeParse(block).success).toBe(false);
  });
});
