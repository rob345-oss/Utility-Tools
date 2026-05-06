import functionPlot from "function-plot";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { suggestXDomain } from "./adaptiveXWindow";
import { CalculatorKeypad } from "./CalculatorKeypad";
import { evaluatePreview } from "./evaluatePreview";
import { sampleExpression, yExtent } from "./sampleCurve";
import styles from "./CalculatorPage.module.css";

const DEFAULT_EXPR = "a * sin(x) + b * cos(x / 2) + c";

export function CalculatorPage() {
  const plotRef = useRef<HTMLDivElement>(null);
  const plotHostRef = useRef<HTMLDivElement>(null);
  const paramsRef = useRef({ a: 1, b: 0, c: 0 });
  const lineRefs = useRef<(HTMLInputElement | null)[]>([]);

  const [lines, setLines] = useState<string[]>([DEFAULT_EXPR]);
  const [activeLineIndex, setActiveLineIndex] = useState(0);
  const [a, setA] = useState(1);
  const [b, setB] = useState(0);
  const [c, setC] = useState(0);
  const [xMin, setXMin] = useState(-10);
  const [xMax, setXMax] = useState(10);
  const [plotWidth, setPlotWidth] = useState(800);

  const plotExpression = useMemo(() => {
    const row = lines.map((l) => l.trim()).find((t) => t.length > 0);
    return row ?? "";
  }, [lines]);

  const params = useMemo(() => ({ a, b, c }), [a, b, c]);
  paramsRef.current = params;

  const { points, error: plotError } = useMemo(() => {
    if (!plotExpression) return { points: [] as [number, number][], error: null as string | null };
    return sampleExpression(plotExpression, params, xMin, xMax, 512);
  }, [plotExpression, params, xMin, xMax]);

  const yDom = useMemo(() => yExtent(points), [points]);

  const previews = useMemo(
    () => lines.map((line) => evaluatePreview(line, params)),
    [lines, params]
  );

  const updateLine = useCallback((index: number, value: string) => {
    setLines((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
  }, []);

  const insertAtCursor = useCallback(
    (token: string) => {
      const i = activeLineIndex;
      const el = lineRefs.current[i];
      const line = lines[i] ?? "";
      if (!el) {
        updateLine(i, line + token);
        queueMicrotask(() => lineRefs.current[i]?.focus());
        return;
      }
      const start = el.selectionStart ?? line.length;
      const end = el.selectionEnd ?? line.length;
      const next = line.slice(0, start) + token + line.slice(end);
      updateLine(i, next);
      const newPos = start + token.length;
      queueMicrotask(() => {
        const input = lineRefs.current[i];
        if (!input) return;
        input.focus();
        input.setSelectionRange(newPos, newPos);
      });
    },
    [lines, activeLineIndex, updateLine]
  );

  const handleBackspace = useCallback(() => {
    const i = activeLineIndex;
    const el = lineRefs.current[i];
    const line = lines[i] ?? "";
    if (!el) {
      updateLine(i, line.slice(0, -1));
      return;
    }
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    if (start !== end) {
      updateLine(i, line.slice(0, start) + line.slice(end));
      queueMicrotask(() => {
        lineRefs.current[i]?.focus();
        lineRefs.current[i]?.setSelectionRange(start, start);
      });
      return;
    }
    if (start === 0) return;
    updateLine(i, line.slice(0, start - 1) + line.slice(end));
    queueMicrotask(() => {
      const input = lineRefs.current[i];
      if (!input) return;
      input.focus();
      input.setSelectionRange(start - 1, start - 1);
    });
  }, [lines, activeLineIndex, updateLine]);

  const handleClear = useCallback(() => {
    const i = activeLineIndex;
    updateLine(i, "");
    queueMicrotask(() => lineRefs.current[i]?.focus());
  }, [activeLineIndex, updateLine]);

  const onLineKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>, index: number) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      setLines((prev) => {
        const next = [...prev];
        next.splice(index + 1, 0, "");
        return next;
      });
      const nextIndex = index + 1;
      setActiveLineIndex(nextIndex);
      queueMicrotask(() => {
        lineRefs.current[nextIndex]?.focus();
      });
    }
    if (e.key === "Backspace" && e.currentTarget.value === "" && lines.length > 1) {
      e.preventDefault();
      setLines((prev) => prev.filter((_, j) => j !== index));
      const focusIdx = Math.max(0, index - 1);
      setActiveLineIndex(focusIdx);
      queueMicrotask(() => lineRefs.current[focusIdx]?.focus());
    }
  }, [lines.length]);

  /** Widen x when the graphed expression changes (first non-empty line). */
  useEffect(() => {
    if (!plotExpression.trim()) return;
    const [xa, xb] = suggestXDomain(plotExpression, paramsRef.current);
    setXMin(xa);
    setXMax(xb);
  }, [plotExpression]);

  useEffect(() => {
    const host = plotHostRef.current;
    if (!host) return;
    if (typeof ResizeObserver === "undefined") {
      setPlotWidth(host.getBoundingClientRect().width);
      return;
    }
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w && w > 32) setPlotWidth(w);
    });
    ro.observe(host);
    setPlotWidth(host.getBoundingClientRect().width);
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    const el = plotRef.current;
    if (!el) return;

    el.innerHTML = "";
    const width = Math.min(920, plotWidth || 800);
    const height = 420;

    if (!plotExpression || points.length === 0) {
      const p = document.createElement("p");
      p.style.padding = "1rem";
      p.style.color = "#8b9cb3";
      p.textContent = plotError ?? "Enter an expression in x on the first lines (or add lines with Enter).";
      el.appendChild(p);
      return;
    }

    try {
      functionPlot({
        target: el,
        width,
        height,
        grid: true,
        xAxis: {
          type: "linear",
          domain: [xMin, xMax],
          label: "x-axis",
        },
        yAxis: {
          type: "linear",
          domain: [yDom.min, yDom.max],
          label: "y-axis",
        },
        data: [
          {
            points,
            fnType: "points",
            graphType: "polyline",
            color: "#4f8cff",
          },
        ],
      });
    } catch (err) {
      const p = document.createElement("p");
      p.style.padding = "1rem";
      p.style.color = "#f07178";
      p.textContent = err instanceof Error ? err.message : "Plot failed.";
      el.appendChild(p);
    }
  }, [points, xMin, xMax, yDom.min, yDom.max, plotError, plotExpression, plotWidth]);

  return (
    <div className={styles.wrap}>
      <h1>Graphing calculator</h1>
      <p className={styles.hint}>
        Each line is its own calculation; press <kbd>Enter</kbd> for a new line. The graph uses the{" "}
        <strong>first non-empty line</strong> as <code>f(x)</code>. Use <code>integral(expr, a, b)</code>{" "}
        for ∫_a^b expr dx and <code>deriv(expr, x0)</code> for ∂/∂x at <code>x = x0</code> (templates on
        the keypad). Constants <code>pi</code>, <code>e</code>, and sliders <code>a</code>,{" "}
        <code>b</code>, <code>c</code> work inside bounds. Ordinary lines show the value at{" "}
        <code>x = 0</code> on the right.
      </p>

      <div className={styles.panel}>
        <div className={styles.exprRow}>
          <div className={styles.exprInputWrap}>
            <div className={styles.labelPlain}>f(x) / calculations</div>
            <div className={styles.exprList}>
              {lines.map((line, idx) => (
                <div key={idx} className={styles.exprListRow}>
                  <span className={styles.lineGutter} aria-hidden={true}>
                    {idx + 1}
                  </span>
                  <div className={styles.exprBar}>
                    <input
                      ref={(el) => {
                        lineRefs.current[idx] = el;
                      }}
                      className={styles.exprInput}
                      value={line}
                      onChange={(e) => updateLine(idx, e.target.value)}
                      onFocus={() => setActiveLineIndex(idx)}
                      onKeyDown={(e) => onLineKeyDown(e, idx)}
                      spellCheck={false}
                      autoComplete="off"
                      aria-label={`Calculation line ${idx + 1}`}
                      placeholder={idx === 0 ? "Expression for graph & value…" : "…"}
                    />
                    <span className={styles.exprEquals} aria-hidden={true}>
                      =
                    </span>
                    <output
                      className={styles.exprResult}
                      title="Result: definite integral/derivative if written; otherwise value at x = 0"
                      aria-live="polite"
                    >
                      {previews[idx] ?? ""}
                    </output>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <CalculatorKeypad onInsert={insertAtCursor} onBackspace={handleBackspace} onClear={handleClear} />
        </div>

        <div className={styles.sliders}>
          <label className={styles.sliderRow}>
            <span>a = {a.toFixed(2)}</span>
            <input
              className={styles.range}
              type="range"
              min={-5}
              max={5}
              step={0.05}
              value={a}
              onChange={(e) => setA(Number(e.target.value))}
            />
          </label>
          <label className={styles.sliderRow}>
            <span>b = {b.toFixed(2)}</span>
            <input
              className={styles.range}
              type="range"
              min={-5}
              max={5}
              step={0.05}
              value={b}
              onChange={(e) => setB(Number(e.target.value))}
            />
          </label>
          <label className={styles.sliderRow}>
            <span>c = {c.toFixed(2)}</span>
            <input
              className={styles.range}
              type="range"
              min={-5}
              max={5}
              step={0.05}
              value={c}
              onChange={(e) => setC(Number(e.target.value))}
            />
          </label>
        </div>

        <label className={styles.label}>
          x window (min / max) — updates when the graph line changes; y-scale follows the curve
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            <input
              className={styles.input}
              type="number"
              value={xMin}
              onChange={(e) => setXMin(Number(e.target.value))}
              aria-label="x minimum"
            />
            <input
              className={styles.input}
              type="number"
              value={xMax}
              onChange={(e) => setXMax(Number(e.target.value))}
              aria-label="x maximum"
            />
          </div>
        </label>
      </div>

      {plotError && plotExpression ? (
        <p className={styles.error} role="alert">
          {plotError}
        </p>
      ) : null}

      <div ref={plotHostRef} className={styles.plotHost}>
        <div ref={plotRef} className={styles.plotInner} />
      </div>
    </div>
  );
}
