import { create, all } from "mathjs";
import { preprocessCalculus } from "./calculus";
import type { Params } from "./sampleCurve";

const math = create(all, {});

/** Try symmetric intervals [−hw, hw] from smaller to larger until most samples are finite. */
const HALF_WIDTHS = [10, 14, 20, 30, 45, 65, 95, 140, 200, 300, 450, 650, 1000, 1500];

/**
 * Picks a reasonable symmetric x-window for plotting so slow‑varying or wider functions
 * get more horizontal space automatically when the expression changes.
 */
export function suggestXDomain(expression: string, params: Params): [number, number] {
  const trimmed = expression.trim();
  if (!trimmed) return [-10, 10];

  const expanded = preprocessCalculus(trimmed, params);
  const compiled = math.compile(expanded);

  const okAt = (x: number): boolean => {
    try {
      const y = compiled.evaluate({
        x,
        a: params.a,
        b: params.b,
        c: params.c,
        e: Math.E,
        pi: Math.PI,
      });
      return typeof y === "number" && Number.isFinite(y) && Math.abs(y) < 1e12;
    } catch {
      return false;
    }
  };

  const finiteRatio = (xMin: number, xMax: number): number => {
    const n = 56;
    let ok = 0;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = xMin + t * (xMax - xMin);
      if (okAt(x)) ok++;
    }
    return ok / (n + 1);
  };

  for (const hw of HALF_WIDTHS) {
    const xMin = -hw;
    const xMax = hw;
    if (finiteRatio(xMin, xMax) >= 0.8) {
      const pad = Math.max(hw * 0.04, 0.25);
      return [-hw - pad, hw + pad];
    }
  }

  const wide = 2000;
  const pad = wide * 0.02;
  return [-wide - pad, wide + pad];
}
