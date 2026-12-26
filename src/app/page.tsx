import { getLocale } from "@/lib/i18n/server";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import type { Metadata } from "next";
import { LiveSimulator } from "@/components/landing/live-simulator";
import { RouteComparison } from "@/components/landing/route-comparison";
import { StartActions } from "@/components/landing/start-actions";
import { Mark } from "@/components/layout/mark";

export async function generateMetadata(): Promise<Metadata> {
  const en = (await getLocale()) === "en";
  return { title: { absolute: en ? "CogniFlow · Build on what you know" : "CogniFlow · Aprende desde lo que ya sabes" }, description: en ? "Choose a topic, answer a few questions, and follow a path that starts where you need it." : "Elige un tema, responde unas preguntas y sigue una ruta que empieza donde la necesitas." };
}

const steps = [
  { title: "Dinos qué quieres aprender", text: "Elige un tema o escríbelo con tus palabras, e indica cuánto tiempo tienes." },
  { title: "Responde unas preguntas", text: "Sirven para encontrar tu punto de partida. Si prefieres, puedes omitirlas." },
  { title: "Practica y ajusta la ruta", text: "Lees, respondes y experimentas. Lo que te cuesta se refuerza antes de avanzar." },
];

export default async function LandingPage() {
  const en = (await getLocale()) === "en";
  const localizedSteps = en ? [
    { title: "Tell us what you want to learn", text: "Choose a topic or describe it in your own words, and tell us how much time you have." },
    { title: "Answer a few questions", text: "These help find your starting point. You can skip them if you prefer." },
    { title: "Practice and adjust your path", text: "Read, answer, and experiment. Difficult concepts are reinforced before you move on." },
  ] : steps;
  return (
    <div className="min-h-svh">
      <a
        href="#contenido"
        className="sr-only z-50 rounded-md bg-card px-3 py-2 text-sm focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        {en ? "Skip to content" : "Saltar al contenido"}
      </a>
      <header className="border-b">
        <div className="mx-auto flex min-h-14 max-w-6xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-2 sm:px-6">
          <p className="flex items-center gap-2.5 font-semibold">
            <Mark className="size-6 shrink-0 text-primary dark:text-brand-foreground" />
            CogniFlow
          </p>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3"><LanguageSwitcher /><StartActions placement="header" /></div>
        </div>
      </header>

      <main id="contenido" tabIndex={-1} className="outline-none">
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[5fr_6fr] lg:gap-14 lg:py-20">
          <div className="grid gap-6">
            <h1 className="text-4xl leading-[1.08] font-semibold tracking-tight text-balance sm:text-5xl">
              {en ? "Build on what you already know" : "Aprende desde lo que ya sabes"}
            </h1>
            <p className="max-w-prose text-lg text-pretty text-muted-foreground">
              {en ? "CogniFlow finds what you need to understand a topic and builds a path from there, without repeating what you know or skipping what you need." : "CogniFlow busca qué te falta para entender un tema y arma la ruta desde ahí. Sin repetir lo que dominas ni saltarte lo que necesitas."}
            </p>
            <StartActions placement="hero" />
          </div>
          <RouteComparison locale={en ? "en" : "es"} />
        </section>

        <section aria-labelledby="prueba" className="border-y bg-muted">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1fr_2fr] lg:gap-14 lg:py-20">
            <div className="grid gap-3">
              <h2 id="prueba" className="text-3xl font-semibold tracking-tight text-balance">
                {en ? "Move the controls and see what happens" : "Mueve los controles y mira qué pasa"}
              </h2>
              <p className="text-pretty text-muted-foreground">
                {en ? "This is a CogniFlow activity. Raise the learning rate above 1 and watch each step move away from the minimum." : "Esta es una actividad de CogniFlow. Sube la tasa de aprendizaje por encima de 1 y verás cómo cada paso se aleja del mínimo."}
              </p>
            </div>
            <LiveSimulator />
          </div>
        </section>

        <section aria-labelledby="como" className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 lg:py-20">
          <h2 id="como" className="text-3xl font-semibold tracking-tight">
            {en ? "How it works" : "Cómo funciona"}
          </h2>
          <ol className="grid gap-8 md:grid-cols-3">
            {localizedSteps.map(({ title, text }, index) => (
              <li key={title} className="grid content-start gap-2 border-t pt-5">
                <span aria-hidden className="tabular text-sm text-brand-foreground">
                  {index + 1}
                </span>
                <h3 className="text-lg font-semibold">{title}</h3>
                <p className="text-pretty text-muted-foreground">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="bg-sidebar text-sidebar-foreground">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-14 sm:px-6 md:flex-row md:items-center">
            <h2 className="max-w-lg text-3xl font-semibold tracking-tight text-balance text-sidebar-accent-foreground">
              {en ? "Find your starting point" : "Encuentra tu punto de partida"}
            </h2>
            <StartActions placement="closing" />
          </div>
        </section>
      </main>

      <footer className="mx-auto grid max-w-6xl gap-1 px-4 py-8 text-sm text-muted-foreground sm:px-6">
        <p>{en ? "CogniFlow is in development: the catalog covers machine learning fundamentals." : "CogniFlow está en desarrollo: el catálogo cubre fundamentos de Machine Learning."}</p>
        <p>{en ? "It is not endorsed by the University of El Salvador." : "No cuenta con el aval de la Universidad de El Salvador."}</p>
      </footer>
    </div>
  );
}
