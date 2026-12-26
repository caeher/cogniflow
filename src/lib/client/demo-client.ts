import { demoDiagnostic, demoFeedback } from "@/lib/demo/fixtures";
import { sendDemoAccountAction } from "@/lib/demo/account";
import type { LearningClient } from "./types";

function wait(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    signal?.throwIfAborted();
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(signal.reason);
    });
  });
}

const REPLY =
  "Esta es una respuesta de ejemplo: el modo de demostración **no usa el tutor**. Mientras tanto, puedes probar las actividades de esta sesión.";

/** Respuestas fijas. No evalúa, no guarda y no modifica el dominio. */
export const demoClient: LearningClient = {
  sendAccountAction: sendDemoAccountAction,
  async createSession() {
    await wait(400);
    return { sessionId: "demo-a", diagnostic: demoDiagnostic };
  },
  async skipDiagnostic() {},
  async sendEvent(_sessionId, event) {
    await wait(300);
    return event.action === "quiz.submit" ? { feedback: demoFeedback[event.activityId]?.[event.payload.optionId] } : {};
  },
  async sendTurn({ turnId }, onProgress, signal) {
    await wait(500, signal);
    const words = REPLY.split(" ");
    for (let count = 1; count <= words.length; count++) {
      onProgress({ text: words.slice(0, count).join(" "), blocks: [] });
      await wait(40, signal);
    }
    return { message: { id: turnId, role: "assistant", text: REPLY } };
  },
};
