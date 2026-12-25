import { Button, Progress, Stepper } from "ues-ui";
import { Mark } from "@/components/layout/mark";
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
  return (
    <aside aria-label="Pasos" className="bg-sidebar lg:sticky lg:top-0 lg:h-svh lg:overflow-y-auto">
      {/* El panel es oscuro en ambos temas: "dark" da a sus componentes los colores que contrastan. */}
      <div className="dark flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-3 text-foreground sm:px-6 lg:min-h-full lg:flex-col lg:flex-nowrap lg:items-start lg:gap-10 lg:p-10">
        <p className="flex items-center gap-2.5 font-semibold">
          <Mark className="size-6 shrink-0" />
          CogniFlow
        </p>
        <Button variant="ghost" size="sm" className="lg:order-last lg:-ml-3" disabled={status === "pending"} onClick={() => void endSession()}>
          {status === "pending" ? "Cerrando sesión…" : "Cerrar sesión"}
        </Button>
        {status === "error" && <p role="alert" className="text-sm">No se pudo cerrar la sesión. Inténtalo de nuevo.</p>}
        <div className="grid w-full gap-2 lg:hidden">
          <p className="text-sm text-muted-foreground">
            Paso {step + 1} de {steps.length} · {steps[step].label}
          </p>
          <Progress value={((step + 1) / steps.length) * 100} aria-label="Avance de los primeros pasos" />
        </div>
        <Stepper
          className="hidden lg:block"
          steps={steps.map((item, index) => ({
            ...item,
            status: index < step ? "complete" : index === step ? "current" : "upcoming",
          }))}
        />
      </div>
    </aside>
  );
}
