import { describe, expect, it } from "vitest";
import { simulateGradientDescent } from "@/lib/gradient";

describe("simulateGradientDescent", () => {
  it.each([
    [0.15, "converge"],
    [1, "oscila"],
    [1.1, "diverge"],
  ] as const)("con tasa %s, %s", (learningRate, behavior) => {
    expect(simulateGradientDescent({ initialX: 4, learningRate, iterations: 6 }).behavior).toBe(behavior);
  });

  it("aplica x - η·2x en cada paso", () => {
    const { points } = simulateGradientDescent({ initialX: 4, learningRate: 0.25, iterations: 2 });
    expect(points.map((p) => p.x)).toEqual([4, 2, 1]);
    expect(points.map((p) => p.loss)).toEqual([16, 4, 1]);
  });

  it("ya está en el mínimo si x inicial es cero", () => {
    expect(simulateGradientDescent({ initialX: 0, learningRate: 1.1, iterations: 5 }).behavior).toBe("mínimo");
  });

  it("se detiene antes de producir valores no finitos", () => {
    const { points } = simulateGradientDescent({ initialX: 1e150, learningRate: 100, iterations: 50 });
    expect(points.length).toBeLessThan(51);
    expect(points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.loss))).toBe(true);
  });
});
