// @vitest-environment node
import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";
import { describe, expect, it, vi } from "vitest";
import type { TutorContext } from "@/lib/ai/prompts";
import { createOpenAIProvider, createProvider, InvalidOutputError, type TutorChunk, type TutorProvider } from "@/lib/ai/provider";

const context = { task: "lesson", objective: "Derivadas" } as TutorContext;

/** Simula la API: cada texto de `deltas` llega en un fragmento propio; `null` abre otro bloque de texto. */
function fakeProvider(deltas: (string | null)[], stopReason = "end_turn") {
  const request = vi.fn();
  const open = { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } };
  const events = [
    open,
    ...deltas.map((text) => (text === null ? open : { type: "content_block_delta", index: 0, delta: { type: "text_delta", text } })),
    { type: "message_delta", delta: { stop_reason: stopReason }, usage: { output_tokens: 1 } },
    { type: "message_stop" },
  ];
  const fetch = async (_url: unknown, init?: RequestInit) => {
    request(JSON.parse(String(init?.body)));
    const body = events.map((event) => `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`).join("");
    return new Response(body, { headers: { "Content-Type": "text/event-stream" } });
  };
  return { request, provider: createProvider(new Anthropic({ apiKey: "prueba", fetch, maxRetries: 0 }), "claude-opus-5-6") };
}

async function collect(provider: TutorProvider) {
  const chunks: TutorChunk[] = [];
  for await (const chunk of provider.streamTurn(context, new AbortController().signal)) chunks.push(chunk);
  return chunks;
}
const slices = (text: string, size: number) => text.match(new RegExp(`[\\s\\S]{1,${size}}`, "g"))!;
const textOf = (chunks: TutorChunk[]) => chunks.map((chunk) => (chunk.type === "text" ? chunk.delta : "")).join("");

const text = 'Línea 1\n\n$$\\frac{a}{b}$$ y "comillas" con ñ. Agua: $\\ce{H2O}$.';
const card = { type: "flashcard", front: "¿f′(x²)?", back: "2x" };
const chartLabels = { type: "chart", title: "T", xLabel: "x", yLabel: "y" };
const chart = { ...chartLabels, points: [{ label: "a", value: 1 }, { label: "b", value: 2.5 }] };
const publicChart = { ...chartLabels, labels: ["a", "b"], values: [1, 2.5] };
const diagram = {
  type: "diagram",
  title: "Cambios de estado",
  rows: [[{ id: "hielo", label: "Sólido" }], [{ id: "agua", label: "Líquido" }]],
  edges: [{ source: "hielo", target: "agua", label: null }],
};

describe("proveedor del tutor", () => {
  it.each([1, 3, 1000])("reconstruye texto y bloques con fragmentos de %s caracteres", async (size) => {
    const { provider } = fakeProvider(slices(JSON.stringify({ text, blocks: [card, chart, diagram] }), size));
    const chunks = await collect(provider);
    expect(textOf(chunks)).toBe(text);
    expect(chunks.filter(({ type }) => type === "block")).toEqual([
      { type: "block", block: card }, { type: "block", block: publicChart }, { type: "block", block: diagram },
    ]);
  });

  it("descarta los bloques que no cumplen el esquema y limita su número", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const broken = { ...chart, points: [{ label: "a" }] };
    const { provider } = fakeProvider([JSON.stringify({ text, blocks: [broken, card, card, card] })]);
    expect((await collect(provider)).filter(({ type }) => type === "block")).toHaveLength(2);
  });

  it("descarta un diagrama que conecta con un nodo inexistente", async () => {
    const broken = { ...diagram, edges: [{ ...diagram.edges[0], target: "desconocido" }] };
    const { provider } = fakeProvider([JSON.stringify({ text, blocks: [broken, card] })]);
    expect((await collect(provider)).filter(({ type }) => type === "block")).toEqual([{ type: "block", block: card }]);
  });

  it("empieza de cero si interviene el modelo de respaldo", async () => {
    const { provider } = fakeProvider(['{"text":"Rechaz', null, '{"text":"Bien","blocks":[]}']);
    const chunks = await collect(provider);
    expect(textOf(chunks.slice(chunks.findIndex(({ type }) => type === "reset")))).toBe("Bien");
  });

  it.each(["max_tokens", "refusal", "schema_enforcement_failed"])("no acepta una respuesta con stop_reason %s", async (reason) => {
    const { provider } = fakeProvider([JSON.stringify({ text, blocks: [] })], reason);
    await expect(collect(provider)).rejects.toThrow(InvalidOutputError);
  });

  it("pide la evaluación en un campo privado y restringe los bloques públicos", async () => {
    const { provider, request } = fakeProvider([JSON.stringify({ text, blocks: [] })]);
    await collect(provider);
    const body = request.mock.calls[0][0];
    expect(body).toMatchObject({ stream: true, output_config: { format: { type: "json_schema" } } });
    const assessment = body.output_config.format.schema.properties.assessment;
    expect(assessment).toMatchObject({ type: "object", required: expect.arrayContaining(["question", "answerIndex", "options"]) });
    const schema = JSON.stringify(body.output_config.format.schema);
    expect(schema).toContain("flashcard");
    expect(schema).not.toContain("quiz");
    expect(schema).toContain("assessment");
    expect(schema).toContain("answerIndex");
  });

  it("recibe la salida del onboarding estructurada de Claude", async () => {
    const output = { goalConcept: "historia", introduction: "Una ruta breve", concepts: [], diagnostic: [] };
    const { provider, request } = fakeProvider(slices(JSON.stringify(output), 5));
    const input = { goal: "Historia", language: "es", declaredLevel: "basico" } as const;
    expect(await provider.generateCurriculum(input, new AbortController().signal)).toEqual(output);
    const body = request.mock.calls[0][0];
    expect(JSON.parse(body.messages[0].content)).toEqual(input);
    expect(body.output_config.format.schema.properties).toHaveProperty("diagnostic");
  });
});

describe("tutor con OpenAI Responses", () => {
  function openAIProvider(deltas: string[], terminal = "response.completed") {
    const request = vi.fn();
    const client = new OpenAI({
      apiKey: "test",
      maxRetries: 0,
      fetch: async (url, init) => {
        request(String(url), JSON.parse(String(init?.body)));
        const events = [
          ...deltas.map((delta) => ({ type: "response.output_text.delta", delta })),
          ...(terminal ? [{ type: terminal }] : []),
        ];
        const body = events.map((event) => `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`).join("");
        return new Response(body, { headers: { "Content-Type": "text/event-stream" } });
      },
    });
    return { provider: createOpenAIProvider(client, "gpt-5.4-mini"), request };
  }

  it("envía el contexto del tutor y transmite texto y bloques permitidos, sin IDs del modelo", async () => {
    const quiz = { type: "quiz", question: "¿?", options: [{ id: "a", label: "a" }, { id: "b", label: "b" }] };
    const { provider, request } = openAIProvider(slices(JSON.stringify({
      text,
      blocks: [{ ...card, activityId: "inventada" }, quiz, chart],
    }), 3));
    const chunks = await collect(provider);
    expect(textOf(chunks)).toBe(text);
    expect(chunks.filter(({ type }) => type === "block")).toEqual([{ type: "block", block: card }, { type: "block", block: publicChart }]);
    const [url, body] = request.mock.calls[0];
    expect(url).toBe("https://api.openai.com/v1/responses");
    expect(body).toMatchObject({
      model: "gpt-5.4-mini",
      stream: true,
      store: false,
      input: JSON.stringify(context),
      text: { format: { type: "json_schema", strict: true } },
    });
    expect(JSON.stringify(body.text.format.schema)).toContain('"anyOf"');
    expect(JSON.stringify(body.text.format.schema)).not.toMatch(/"quiz"|"activityId"|"oneOf"/);
    expect(body.text.format.schema.properties.assessment).toMatchObject({
      type: "object",
      properties: { answerIndex: { type: "integer" }, options: { minItems: 3, maxItems: 5 } },
    });
  });

  it.each(["response.refusal.delta", "response.incomplete", ""])("rechaza un turno sin confirmación de fin (%s)", async (terminal) => {
    const { provider } = openAIProvider([JSON.stringify({ text, blocks: [] })], terminal);
    await expect(collect(provider)).rejects.toThrow(InvalidOutputError);
  });

  it("rechaza JSON truncado incluso si llega un evento completed", async () => {
    const { provider } = openAIProvider(['{"text":"Hola","blocks":[']);
    await expect(collect(provider)).rejects.toThrow(InvalidOutputError);
  });

  it("usa el esfuerzo predeterminado si el modelo configurado rechaza el nivel", async () => {
    const delta = JSON.stringify({ text, blocks: [] });
    const fetch = vi.fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(Response.json({
        error: { code: "unsupported_value", param: "reasoning.effort", message: "Esfuerzo no admitido" },
      }, { status: 400 }))
      .mockResolvedValueOnce(new Response([
        `data: ${JSON.stringify({ type: "response.output_text.delta", delta })}\n\n`,
        'data: {"type":"response.completed"}\n\n',
      ].join(""), { headers: { "Content-Type": "text/event-stream" } }));
    const provider = createOpenAIProvider(new OpenAI({ apiKey: "test", fetch, maxRetries: 0 }), "otro-modelo", "high");
    expect(textOf(await collect(provider))).toBe(text);
    const bodies = fetch.mock.calls.map(([, init]) => JSON.parse(String(init?.body)));
    expect(bodies).toHaveLength(2);
    expect(bodies[0]).toMatchObject({ reasoning: { effort: "high" } });
    expect(bodies[1]).not.toHaveProperty("reasoning");
  });
});
