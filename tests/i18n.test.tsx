import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { LocaleProvider, useLocale } from "@/lib/i18n/client";
import { AccountProvider } from "@/lib/account";
import { demoDiagnostic as englishDiagnostic, demoSessions as englishSessions } from "@/lib/demo/fixtures-en";
import { demoDiagnostic, demoSessions } from "@/lib/demo/fixtures";
import { presentationSchema } from "@/lib/genui/schema";
import { accountAction } from "@/lib/learning/account-contracts";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

function CurrentLocale() {
  return <output>{useLocale().locale}</output>;
}

beforeEach(() => {
  localStorage.clear();
  document.cookie = "cogniflow-language=; path=/; max-age=0";
  refresh.mockClear();
});
afterEach(cleanup);

describe("i18n", () => {
  it("persists a language change and updates the document language", async () => {
    render(<AccountProvider initial={null}><LocaleProvider initial="es"><LanguageSwitcher /></LocaleProvider></AccountProvider>);
    expect(screen.getByRole("radio", { name: "Español", checked: true })).toBeTruthy();
    await userEvent.click(screen.getByRole("radio", { name: "English" }));
    await waitFor(() => expect(screen.getByRole("radio", { name: "English", checked: true })).toBeTruthy());
    expect(document.documentElement.lang).toBe("en");
    expect(document.cookie).toContain("cogniflow-language=en");
    expect(JSON.parse(localStorage.getItem("cogniflow-preferences") ?? "{}").language).toBe("en");
    await userEvent.click(screen.getByRole("radio", { name: "English" }));
    expect(screen.getByRole("radio", { name: "English", checked: true })).toBeTruthy();
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("restores the legacy demo language preference", async () => {
    localStorage.setItem("cogniflow-preferences", JSON.stringify({ language: "en", showReasons: true }));
    render(<AccountProvider initial={null}><LocaleProvider initial="es"><CurrentLocale /></LocaleProvider></AccountProvider>);
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("en"));
    expect(document.cookie).toContain("cogniflow-language=en");
  });

  it("keeps demo identifiers and activity schemas aligned across languages", () => {
    expect(englishSessions.map((s) => s.id)).toEqual(demoSessions.map((s) => s.id));
    expect(englishDiagnostic.map((q) => q.id)).toEqual(demoDiagnostic.map((q) => q.id));
    for (const session of englishSessions) {
      for (const message of session.messages) {
        if (message.presentation) presentationSchema.parse(message.presentation);
      }
    }
  });

  it("accepts a selected language at registration", () => {
    expect(accountAction.parse({ action: "signup", name: "Ana", email: "ana@example.com", password: "password1", language: "en" }).action).toBe("signup");
    expect(accountAction.safeParse({ action: "signup", name: "Ana", email: "ana@example.com", password: "password1", language: "fr" }).success).toBe(false);
  });
});
