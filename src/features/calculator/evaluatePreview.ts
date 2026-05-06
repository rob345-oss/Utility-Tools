import { create, all } from "mathjs";
import { preprocessCalculus } from "./calculus";

const math = create(all, {});

export type PreviewParams = { a: number; b: number; c: number };

/**
 * Scalar preview at x = 0 with current a, b, c — shown on the right side of each line.
 * Understands integral(expr,a,b) and deriv(expr,x0) via preprocessCalculus.
 */
export function evaluatePreview(expression: string, params: PreviewParams): string | null {
  const trimmed = expression.trim();
  if (!trimmed) return null;

  try {
    const expanded = preprocessCalculus(trimmed, params);
    const compiled = math.compile(expanded);
    const scope = {
      x: 0,
      a: params.a,
      b: params.b,
      c: params.c,
      e: Math.E,
      pi: Math.PI,
    };
    const raw = compiled.evaluate(scope);

    const t = math.typeOf(raw);
    if (t === "Matrix" || t === "DenseMatrix" || t === "SparseMatrix") return null;

    const text = math.format(raw, { precision: 14 });
    if (text.includes("\n")) return null;

    const singleLine = text.replace(/\s+/g, " ").trim();
    return singleLine.length > 36 ? `${singleLine.slice(0, 33)}…` : singleLine;
  } catch {
    return null;
  }
}
