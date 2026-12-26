import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LandingPage from "@/app/page";
import { completeOnboarding, signUp } from "@/lib/account";

const locale = vi.hoisted(() => ({ value: "es" }));
vi.mock("@/lib/i18n/server", () => ({ getLocale: async () => locale.value }));
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
beforeEach(() => { localStorage.clear(); locale.value = "es"; });
afterEach(cleanup);

const hrefs = (name: string) => screen.getAllByRole("link", { name }).map((link) => link.getAttribute("href"));

describe("portada", () => {
  it("presenta la portada en inglés cuando ese idioma está seleccionado", async () => {
    locale.value = "en";
    render(await LandingPage());
    expect(screen.getByRole("heading", { name: "Build on what you already know" })).toBeTruthy();
    expect(screen.getByText("How it works")).toBeTruthy();
  });
  it("ofrece registro y acceso a quien no tiene sesión, y monta el simulador", async () => {
    render(await LandingPage());
    expect(new Set(hrefs("Crear cuenta"))).toEqual(new Set(["/signup"]));
    expect(new Set(hrefs("Iniciar sesión"))).toEqual(new Set(["/login"]));
    expect(screen.getByText("Descenso del gradiente en f(x) = x²")).toBeTruthy();
  });

  it("lleva a la aplicación a quien ya entró", async () => {
    render(await LandingPage());
    await act(() => signUp("Ana", "ana@ejemplo.com", "inventada1"));
    expect(hrefs("Terminar el registro")[0]).toBe("/onboarding");
    await act(() => completeOnboarding("demo-a"));
    expect(hrefs("Seguir aprendiendo")[0]).toBe("/learn");
    expect(screen.queryByRole("link", { name: "Crear cuenta" })).toBeNull();
  });
});
