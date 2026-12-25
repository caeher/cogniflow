export type GradientInput = { initialX: number; learningRate: number; iterations: number };
export type GradientBehavior = "converge" | "oscila" | "diverge" | "mínimo";
export type GradientPoint = { step: number; x: number; loss: number };

/** Descenso del gradiente sobre f(x) = x², con derivada 2x. Se detiene ante valores no finitos. */
export function simulateGradientDescent({ initialX, learningRate, iterations }: GradientInput) {
  const points: GradientPoint[] = [{ step: 0, x: initialX, loss: initialX ** 2 }];
  for (let step = 1; step <= iterations; step++) {
    const previous = points[points.length - 1].x;
    const x = previous - learningRate * 2 * previous;
    const loss = x ** 2;
    if (!Number.isFinite(x) || !Number.isFinite(loss)) break;
    points.push({ step, x, loss });
  }
  return { points, behavior: classify(initialX, learningRate) };
}

/** Cada paso multiplica x por (1 - 2η): el módulo de ese factor decide el comportamiento. */
function classify(initialX: number, learningRate: number): GradientBehavior {
  if (initialX === 0) return "mínimo";
  if (learningRate === 1) return "oscila";
  return learningRate > 0 && learningRate < 1 ? "converge" : "diverge";
}
