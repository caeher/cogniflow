import { Button, Progress, Stepper } from "ues-ui";
import { Mark } from "@/components/layout/mark";
import { useLocale } from "@/lib/i18n/client";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { useSignOut } from "@/lib/account";

const steps = [
  { label: "Tema", description: "Qué quieres estudiar" },
  { label: "Nivel", description: "Cuánto sabes y cuánto tiempo tienes" },
  { label: "Diagnóstico", description: "Unas preguntas breves" },
  { label: "Tu ruta", description: "Por dónde empezar" },
];

/** Franja superior en móvil; columna fija a toda la altura en escritorio. */
export function StepsPanel({ step }: { step: number }) {
  const { status, endSession } = useSignOut();
  const en = useLocale().locale === "en";
  const labels = en ? [{ label: "Topic", description: "What you want to study" }, { label: "Level", description: "What you know and how much time you have" }, { label: "Assessment", description: "A few short questions" }, { label: "Your path", description: "Where to start" }] : steps;
  return (
    <aside aria-label={en ? "Steps" : "Pasos"} className="bg-sidebar lg:sticky lg:top-0 lg:h-svh lg:overflow-y-auto">
      {/* El panel es oscuro en ambos temas: "dark" da a sus componentes los colores que contrastan. */}
      <div className="dark flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-3 text-foreground sm:px-6 lg:min-h-full lg:flex-col lg:flex-nowrap lg:items-start lg:gap-10 lg:p-10">
        <p className="flex items-center gap-2.5 font-semibold">
          <Mark className="size-6 shrink-0" />
          CogniFlow
        </p>
        <LanguageSwitcher />
        <Button variant="ghost" size="sm" className="lg:order-last lg:-ml-3" disabled={status === "pending"} onClick={() => void endSession()}>
          {status === "pending" ? (en ? "Signing out…" : "Cerrando sesión…") : (en ? "Sign out" : "Cerrar sesión")}
        </Button>
        {status === "error" && <p role="alert" className="text-sm">{en ? "Could not sign out. Please try again." : "No se pudo cerrar la sesión. Inténtalo de nuevo."}</p>}
        <div className="grid w-full gap-2 lg:hidden">
          <p className="text-sm text-muted-foreground">
            {en ? "Step" : "Paso"} {step + 1} {en ? "of" : "de"} {steps.length} · {labels[step].label}
          </p>
          <Progress value={((step + 1) / steps.length) * 100} aria-label={en ? "Getting started progress" : "Avance de los primeros pasos"} />
        </div>
        <Stepper
          className="hidden lg:block"
          steps={labels.map((item, index) => ({
            ...item,
            status: index < step ? "complete" : index === step ? "current" : "upcoming",
          }))}
        />
      </div>
    </aside>
  );
}
