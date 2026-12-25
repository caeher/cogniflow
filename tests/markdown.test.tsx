import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Markdown } from "@/components/markdown";

afterEach(cleanup);

describe("Markdown", () => {
  it("muestra formato y fórmulas", () => {
    const { container } = render(<Markdown>{"### Título\n\nUna **palabra** y $x^2$"}</Markdown>);
    expect(screen.getByRole("heading", { name: "Título" })).toBeTruthy();
    expect(screen.getByText("palabra")).toBeTruthy();
    expect(container.querySelector(".katex")).toBeTruthy();
  });

  it("cierra el formato a medio escribir", () => {
    const { container } = render(<Markdown streaming>{"Una **palabra a med"}</Markdown>);
    expect(container.textContent).not.toContain("**");
    expect(screen.getByText("palabra a med")).toBeTruthy();
  });

  it.each([false, true])("no monta HTML, imágenes ni enlaces peligrosos (streaming: %s)", (streaming) => {
    const source = [
      "Texto",
      "<img src=x onerror=alert(1)>",
      '<iframe src="https://ejemplo.com"></iframe>',
      "<button>Pulsa</button>",
      "![seguimiento](https://ejemplo.com/p.png)",
      "[enlace](javascript:alert(1))",
    ].join("\n\n");
    const { container } = render(<Markdown streaming={streaming}>{source}</Markdown>);
    expect(container.textContent).toContain("Texto");
    expect(container.querySelector("img, iframe, button, script")).toBeNull();
    expect(container.innerHTML).not.toMatch(/javascript:|onerror="/);
  });
});
