import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AccountGate } from "@/components/auth/account-gate";
import { LoginForm } from "@/components/auth/login-form";
import { SignupForm } from "@/components/auth/signup-form";
import { OnboardingFlow } from "@/components/onboarding/onboarding-flow";
import { demoRejectedEmail, signIn, signOut, signUp } from "@/lib/account";
import { concepts, demoSessions } from "@/lib/demo/fixtures";

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });

const stored = () => JSON.parse(localStorage.getItem("cogniflow-account") ?? "null");
const click = (name: string | RegExp, role = "button") => userEvent.click(screen.getByRole(role, { name }));

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});
afterEach(cleanup);

describe("acceso", () => {
  it("rechaza el registro si las contraseñas no coinciden", async () => {
    render(<SignupForm />);
    await userEvent.type(screen.getByLabelText(/^Nombre/), "Ana");
    await userEvent.type(screen.getByLabelText(/^Correo/), "ana@ejemplo.com");
    await userEvent.type(screen.getByLabelText(/^Contraseña/), "inventada1");
    await userEvent.type(screen.getByLabelText(/^Repite/), "inventada2");
    await click("Crear cuenta");
    expect(await screen.findByText("Las contraseñas no coinciden.")).toBeTruthy();
    expect(stored()).toBeNull();
  });

  it("registra sin guardar la contraseña", async () => {
    render(<SignupForm />);
    await userEvent.type(screen.getByLabelText(/^Nombre/), "Ana");
    await userEvent.type(screen.getByLabelText(/^Correo/), "Ana@Ejemplo.com");
    await userEvent.type(screen.getByLabelText(/^Contraseña/), "inventada1");
    await userEvent.type(screen.getByLabelText(/^Repite/), "inventada1");
    await click("Crear cuenta");
    await waitFor(() =>
      expect(stored()).toEqual({ account: { name: "Ana", email: "ana@ejemplo.com", onboarded: false }, signedIn: true }),
    );
  });

  it("muestra el error de acceso", async () => {
    render(<LoginForm recoveryEnabled={false} />);
    await userEvent.type(screen.getByLabelText(/^Correo/), demoRejectedEmail);
    await userEvent.type(screen.getByLabelText(/^Contraseña/), "x");
    await click("Iniciar sesión");
    expect(await screen.findByText(/no coinciden/)).toBeTruthy();
    expect(stored()).toBeNull();
  });

  it("muestra el enlace de recuperación solo cuando está habilitado", () => {
    const { rerender } = render(<LoginForm recoveryEnabled={false} />);
    const recoveryLink = { name: "¿Olvidaste tu contraseña?" };
    expect(screen.queryByRole("link", recoveryLink)).toBeNull();
    rerender(<LoginForm recoveryEnabled />);
    expect(screen.getByRole("link", recoveryLink).getAttribute("href")).toBe("/recover");
  });

  it("lleva a cada persona a su pantalla", async () => {
    render(<AccountGate allow={["ready"]}>Contenido</AccountGate>);
    expect(router.replace).toHaveBeenLastCalledWith("/login");
    await signUp("Ana", "ana@ejemplo.com", "inventada1");
    await waitFor(() => expect(router.replace).toHaveBeenLastCalledWith("/onboarding"));
    expect(screen.queryByText("Contenido")).toBeNull();
    await signOut();
    await signIn("ana@ejemplo.com", "inventada1");
    expect(stored().account.onboarded).toBe(false);
    await signIn("otra@ejemplo.com", "inventada1");
    expect(await screen.findByText("Contenido")).toBeTruthy();
  });
});

describe("onboarding", () => {
  it("recorre los pasos, conserva lo elegido y abre la sesión", async () => {
    await signUp("Ana", "ana@ejemplo.com", "inventada1");
    render(<OnboardingFlow concepts={concepts} plan={demoSessions[0].plan} />);

    await click(/Otro tema/, "radio");
    await click("Continuar");
    expect(await screen.findByText("Escribe qué quieres estudiar.")).toBeTruthy();
    await userEvent.type(screen.getByRole("textbox"), "Regla de la cadena");
    await click("Continuar");

    await click(/Tengo nociones/, "radio");
    await click("Anterior");
    expect((screen.getByRole("textbox") as HTMLTextAreaElement).value).toBe("Regla de la cadena");
    await click("Continuar");
    await click("Ir a las preguntas");
    await screen.findByRole("button", { name: "Siguiente" });

    for (const next of ["Siguiente", "Siguiente", "Ver mi ruta"]) {
      const answers = screen.getByRole("radiogroup", { name: "Opciones de respuesta" });
      await userEvent.click(within(answers).getAllByRole("radio")[0]);
      await click(next);
    }
    expect(screen.getByRole("heading", { name: "Empezarás por: Pendiente" })).toBeTruthy();
    expect(screen.getByText("Regla de la cadena")).toBeTruthy();
    expect(screen.getByText("Tengo nociones")).toBeTruthy();
    expect(stored().account.onboarded).toBe(false);

    await click("Empezar a aprender");
    expect(stored().account.onboarded).toBe(true);
    expect(router.push).toHaveBeenCalledWith("/learn/demo-a");
  }, 15000);
});
