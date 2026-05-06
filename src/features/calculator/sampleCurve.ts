import { create, all } from "mathjs";
import { preprocessCalculus } from "./calculus";

const math = create(all, {});

export type Params = { a: number; b: number; c: number };

export function sampleExpression(
  expression: string,
  params: Params,
  xMin: number,
  xMax: number,
  samples: number
): { points: [number, number][]; error: string | null } {
  const pts: [number, number][] = [];
  let error: string | null = null;

  try {
    const expanded = preprocessCalculus(expression.trim(), params);
    const compiled = math.compile(expanded);
    const step = (xMax - xMin) / Math.max(1, samples - 1);
    for (let i = 0; i < samples; i++) {
      const x = xMin + i * step;
      const scope = {
        x,
        a: params.a,
        b: params.b,
        c: params.c,
        e: Math.E,
        pi: Math.PI,
      };
      const yRaw = compiled.evaluate(scope);
      const y = typeof yRaw === "number" && Number.isFinite(yRaw) ? yRaw : NaN;
      if (Number.isFinite(y)) {
        pts.push([x, y]);
      }
    }
  } catch (e) {
    error = e instanceof Error ? e.message : "Invalid expression.";
  }

  return { points: pts, error };
}

export function yExtent(points: [number, number][]): { min: number; max: number } {
  if (points.length === 0) return { min: -1, max: 1 };
  let min = points[0][1];
  let max = points[0][1];
  for (const [, y] of points) {
    if (y < min) min = y;
    if (y > max) max = y;
  }
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const pad = (max - min) * 0.08 || 0.5;
  return { min: min - pad, max: max + pad };
}
