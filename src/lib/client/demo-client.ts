import * as englishDemo from "@/lib/demo/fixtures-en";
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
  async createSession(input) {
    await wait(400);
    return { sessionId: "demo-a", diagnostic: input.language === "en" ? englishDemo.demoDiagnostic : demoDiagnostic };
  },
  async skipDiagnostic() {},
  async sendEvent(_sessionId, event) {
    await wait(300);
    return event.action === "quiz.submit" ? { feedback: (document.documentElement.lang === "en" ? englishDemo.demoFeedback : demoFeedback)[event.activityId]?.[event.payload.optionId] } : {};
  },
  async sendTurn({ turnId }, onProgress, signal) {
    await wait(500, signal);
    const reply = document.documentElement.lang === "en" ? "This is an example response: demo mode **does not use the tutor**. You can try the activities in this session." : REPLY;
    const words = reply.split(" ");
    for (let count = 1; count <= words.length; count++) {
      onProgress({ text: words.slice(0, count).join(" "), blocks: [] });
      await wait(40, signal);
    }
    return { message: { id: turnId, role: "assistant", text: reply } };
  },
};
