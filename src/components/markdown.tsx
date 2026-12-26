"use client";

import "katex/contrib/mhchem";
import "katex/dist/katex.min.css";
import "streamdown/styles.css";
import { createMathPlugin } from "@streamdown/math";
import { Streamdown, type Components } from "streamdown";

const plugins = { math: createMathPlugin({ singleDollarTextMath: true }) };

const components: Components = {
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="text-brand-foreground underline underline-offset-4">
      {children}
    </a>
  ),
};

/** Markdown del tutor, también a medio escribir. Descarta el HTML y las imágenes, que cargarían recursos remotos. */
export function Markdown({ children, streaming = false }: { children: string; streaming?: boolean }) {
  return (
    <Streamdown
      mode={streaming ? "streaming" : "static"}
      isAnimating={streaming}
      caret="block"
      plugins={plugins}
      components={components}
      controls={false}
      skipHtml
      disallowedElements={["img"]}
      // Streamdown enmarca tablas y código con el color de la barra lateral, que aquí es oscura.
      className="min-w-0 text-sm leading-relaxed [--color-sidebar:var(--muted)] [--sidebar:var(--muted)] [&_.katex-display]:overflow-x-auto [&_.katex-display]:overflow-y-hidden [&_.katex-display>.katex]:w-max [&_.katex-display>.katex]:min-w-full"
    >
      {children}
    </Streamdown>
  );
}
