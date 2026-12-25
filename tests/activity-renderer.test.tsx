import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ActivityRenderer } from "@/components/learning/activity-renderer";

// jsdom no incluye ResizeObserver, que usan los controles de Radix.
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
afterEach(cleanup);

const quiz = {
  type: "quiz",
  activityId: "q-1",
  question: "¿Cuál es la pendiente?",
  options: [{ id: "a", label: "Dos" }, { id: "b", label: "Tres" }],
};

describe("ActivityRenderer", () => {
  it("no monta un tipo desconocido", () => {
    render(<ActivityRenderer block={{ type: "script", code: "alert(1)" }} onEvent={vi.fn()} />);
    expect(screen.getByRole("alert").textContent).toContain("No pudimos mostrar esta actividad");
    expect(screen.queryByText(/alert\(1\)/)).toBeNull();
  });

  it("envía una sola vez el quiz y muestra el feedback", async () => {
    const onEvent = vi.fn().mockResolvedValue({ feedback: { result: "correct", message: "Exacto." } });
    render(<ActivityRenderer block={quiz} onEvent={onEvent} />);
    await userEvent.click(screen.getByRole("radio", { name: /Dos/ }));
    await userEvent.dblClick(screen.getByRole("button", { name: "Comprobar respuesta" }));
    expect(await screen.findByText("Exacto.")).toBeTruthy();
    expect(onEvent).toHaveBeenCalledTimes(1);
    expect(onEvent).toHaveBeenCalledWith({ action: "quiz.submit", activityId: "q-1", payload: { optionId: "a", hintUsed: false } });
  });

  it("permite reintentar si falla el envío", async () => {
    const onEvent = vi.fn().mockRejectedValue(new Error("red"));
    render(<ActivityRenderer block={quiz} onEvent={onEvent} />);
    await userEvent.click(screen.getByRole("radio", { name: /Dos/ }));
    await userEvent.click(screen.getByRole("button", { name: "Comprobar respuesta" }));
    expect(await screen.findByText(/No se pudo enviar/)).toBeTruthy();
    expect((screen.getByRole("button", { name: "Comprobar respuesta" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("no revela la tarjeta hasta que se pide", async () => {
    render(<ActivityRenderer block={{ type: "flashcard", front: "¿Qué es η?", back: "La tasa de aprendizaje" }} onEvent={vi.fn()} />);
    expect(screen.queryByText("La tasa de aprendizaje")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Mostrar respuesta" }));
    expect(screen.getByText("La tasa de aprendizaje")).toBeTruthy();
  });
});
