import { AccountGate } from "@/components/auth/account-gate";

/** Pantalla completa, sin el menú de la aplicación: panel de pasos a un lado y el paso actual al otro. */
export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  // "ready" también entra: así, al terminar, la redirección no compite con la apertura de la sesión.
  return (
    <AccountGate allow={["onboarding", "ready"]}>
      <div className="grid min-h-svh grid-rows-[auto_1fr] lg:grid-cols-[22rem_minmax(0,1fr)] lg:grid-rows-1">{children}</div>
    </AccountGate>
  );
}
