import { create, all } from "mathjs";

const math = create(all, {});

export type CalcParams = { a: number; b: number; c: number };

function scopeAt(x: number, params: CalcParams) {
  return {
    x,
    a: params.a,
    b: params.b,
    c: params.c,
    e: Math.E,
    pi: Math.PI,
  };
}

/** Evaluate a scalar expression (bounds may use e, pi, a, b, c but not x, or x as 0). */
export function evalScalar(expr: string, params: CalcParams): number {
  const trimmed = expr.trim();
  if (!trimmed) return NaN;
  try {
    const compiled = math.compile(trimmed);
    const v = compiled.evaluate({ ...scopeAt(0, params) });
    return typeof v === "number" && Number.isFinite(v) ? v : NaN;
  } catch {
    return NaN;
  }
}

/** Composite Simpson's rule (must use even number of subintervals). */
export function numericIntegral(integrand: string, params: CalcParams, a: number, b: number): number {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return NaN;
  if (a === b) return 0;

  const compiled = math.compile(integrand);
  const f = (x: number): number => {
    try {
      const y = compiled.evaluate(scopeAt(x, params));
      return typeof y === "number" && Number.isFinite(y) ? y : NaN;
    } catch {
      return NaN;
    }
  };

  const n = 256;
  const h = (b - a) / n;
  let sum = f(a) + f(b);
  for (let i = 1; i < n; i++) {
    const x = a + i * h;
    const fi = f(x);
    if (!Number.isFinite(fi)) return NaN;
    sum += fi * (i % 2 === 0 ? 2 : 4);
  }
  return (sum * h) / 3;
}

export function numericDerivative(integrand: string, params: CalcParams, atX: number, h = 1e-5): number {
  const compiled = math.compile(integrand);
  const f = (x: number): number => {
    try {
      const y = compiled.evaluate(scopeAt(x, params));
      return typeof y === "number" && Number.isFinite(y) ? y : NaN;
    } catch {
      return NaN;
    }
  };
  return (f(atX + h) - f(atX - h)) / (2 * h);
}

/** Symbolic ∂/∂x then evaluate at x0; falls back to numeric derivative. */
export function derivativeAt(expr: string, params: CalcParams, x0: number): number {
  try {
    const node = math.derivative(math.parse(expr), "x");
    const compiled = node.compile();
    const v = compiled.evaluate(scopeAt(x0, params));
    if (typeof v === "number" && Number.isFinite(v)) return v;
  } catch {
    // fall through
  }
  return numericDerivative(expr, params, x0);
}

/** Split `integral(...)` or `deriv(...)` argument list at top-level commas. */
export function splitTopLevelArgs(s: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === "(") depth++;
    else if (ch === ")") depth--;
    else if (ch === "," && depth === 0) {
      parts.push(s.slice(start, i).trim());
      start = i + 1;
    }
  }
  parts.push(s.slice(start).trim());
  return parts;
}

/** Find first `name(` ... matching `)` and return full span + inner. */
export function extractCall(expr: string, name: string): { fullStart: number; fullEnd: number; inner: string } | null {
  const needle = `${name}(`;
  const start = expr.indexOf(needle);
  if (start === -1) return null;
  let i = start + needle.length;
  let depth = 1;
  const innerStart = i;
  while (i < expr.length && depth > 0) {
    const ch = expr[i];
    if (ch === "(") depth++;
    else if (ch === ")") depth--;
    i++;
  }
  if (depth !== 0) return null;
  const inner = expr.slice(innerStart, i - 1);
  return { fullStart: start, fullEnd: i, inner };
}

/**
 * Expands integral(expr,a,b) and deriv(expr,x0) to numeric literals (iteratively).
 * expr uses variable x; bounds may use a,b,c,pi,e.
 */
export function preprocessCalculus(expr: string, params: CalcParams): string {
  let result = expr;

  for (let guard = 0; guard < 64; guard++) {
    const call = extractCall(result, "integral");
    if (!call) break;
    const parts = splitTopLevelArgs(call.inner);
    if (parts.length !== 3) break;
    const [inner, sa, sb] = parts;
    const a = evalScalar(sa, params);
    const b = evalScalar(sb, params);
    const val = numericIntegral(inner, params, a, b);
    const lit = Number.isFinite(val) ? String(val) : "NaN";
    result = result.slice(0, call.fullStart) + lit + result.slice(call.fullEnd);
  }

  for (let guard = 0; guard < 64; guard++) {
    const call = extractCall(result, "deriv");
    if (!call) break;
    const parts = splitTopLevelArgs(call.inner);
    if (parts.length !== 2) break;
    const [inner, sx0] = parts;
    const x0 = evalScalar(sx0, params);
    const val = derivativeAt(inner, params, x0);
    const lit = Number.isFinite(val) ? String(val) : "NaN";
    result = result.slice(0, call.fullStart) + lit + result.slice(call.fullEnd);
  }

  return result;
}
