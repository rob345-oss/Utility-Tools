import { useEffect, useId, useRef, useState } from "react";
import { setupPdfjsWorker, pdfjs } from "../../shared/lib/pdfjsSetup";
import { MAX_PDF_BYTES } from "../../shared/lib/constants";
import { assertFileSize } from "../../shared/lib/fileLimits";
import { exportRedactedPdf } from "./exportRedactedPdf";
import { assertPdfLooksLikePdf } from "./pdfBytes";
import type { NormRect, Redaction } from "./types";
import styles from "./PdfStudioPage.module.css";

function randomId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

export function PdfStudioPage() {
  const inputId = useId();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjs.PDFDocumentProxy | null>(null);
  const [fileName, setFileName] = useState<string>("document.pdf");
  const [numPages, setNumPages] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [scale] = useState(1.25);
  const [redactions, setRedactions] = useState<Redaction[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [redactMode, setRedactMode] = useState(false);

  const [drawStart, setDrawStart] = useState<{ x: number; y: number } | null>(null);
  const [drawCurrent, setDrawCurrent] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!bytes) {
      setPdfDoc((prev) => {
        if (prev) void prev.destroy().catch(() => {});
        return null;
      });
      setNumPages(0);
      return;
    }

    let cancelled = false;

    void (async () => {
      try {
        setupPdfjsWorker();
        setError(null);
        const task = pdfjs.getDocument({ data: bytes, verbosity: 0 });
        const loaded = await task.promise;
        if (cancelled) {
          await loaded.destroy().catch(() => {});
          return;
        }
        setPdfDoc((prev) => {
          if (prev && prev !== loaded) void prev.destroy().catch(() => {});
          return loaded;
        });
        setNumPages(loaded.numPages);
        setPageNumber(1);
      } catch (e: unknown) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load PDF.");
      }
    })();

    return () => {
      cancelled = true;
      setPdfDoc((prev) => {
        if (prev) void prev.destroy().catch(() => {});
        return null;
      });
    };
  }, [bytes]);

  useEffect(() => {
    const pdf = pdfDoc;
    const canvas = canvasRef.current;
    if (!pdf || !canvas || numPages === 0) return;

    let cancelled = false;

    void (async () => {
      try {
        const page = await pdf.getPage(pageNumber);
        const viewport = page.getViewport({ scale });
        const ctx = canvas.getContext("2d");
        if (!ctx || cancelled) return;

        canvas.width = viewport.width;
        canvas.height = viewport.height;

        await page.render({
          canvasContext: ctx,
          viewport,
        }).promise;
      } catch (e: unknown) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Render failed.");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [pdfDoc, numPages, pageNumber, scale]);

  async function onPickFile(file: File | null) {
    if (!file) return;
    setError(null);
    try {
      assertFileSize(file, MAX_PDF_BYTES, "PDF");
      const buf = new Uint8Array(await file.arrayBuffer());
      assertPdfLooksLikePdf(buf);
      setBytes(buf);
      setFileName(file.name.replace(/\.[^/.]+$/, "") || "document");
      setRedactions([]);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Could not read file.");
    }
  }

  function previewNorm(): NormRect | null {
    if (!drawStart || !drawCurrent || !overlayRef.current) return null;
    const el = overlayRef.current;
    const w = el.clientWidth;
    const h = el.clientHeight;
    const x1 = Math.min(drawStart.x, drawCurrent.x);
    const y1 = Math.min(drawStart.y, drawCurrent.y);
    const x2 = Math.max(drawStart.x, drawCurrent.x);
    const y2 = Math.max(drawStart.y, drawCurrent.y);
    const rw = x2 - x1;
    const rh = y2 - y1;
    if (rw < 2 || rh < 2) return null;
    return {
      x: x1 / w,
      y: y1 / h,
      w: rw / w,
      h: rh / h,
    };
  }

  function onOverlayDown(e: React.MouseEvent<HTMLDivElement>) {
    if (!redactMode || !overlayRef.current) return;
    const r = overlayRef.current.getBoundingClientRect();
    setDrawStart({ x: e.clientX - r.left, y: e.clientY - r.top });
    setDrawCurrent({ x: e.clientX - r.left, y: e.clientY - r.top });
  }

  function onOverlayMove(e: React.MouseEvent<HTMLDivElement>) {
    if (!redactMode || !drawStart || !overlayRef.current) return;
    const r = overlayRef.current.getBoundingClientRect();
    setDrawCurrent({ x: e.clientX - r.left, y: e.clientY - r.top });
  }

  function onOverlayUp() {
    if (!redactMode) return;
    const norm = previewNorm();
    setDrawStart(null);
    setDrawCurrent(null);
    if (!norm || !bytes) return;
    setRedactions((prev) => [
      ...prev,
      { id: randomId(), pageIndex: pageNumber - 1, norm },
    ]);
  }

  async function downloadExport() {
    if (!bytes || !pdfDoc) return;
    setError(null);
    try {
      const out = await exportRedactedPdf(bytes, redactions, {
        pdfJsDocument: pdfDoc,
        viewportScale: scale,
      });
      const blob = new Blob([out], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${fileName}-redacted.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Export failed.");
    }
  }

  const currentBoxes = redactions.filter((r) => r.pageIndex === pageNumber - 1);
  const draftNorm = drawStart && drawCurrent ? previewNorm() : null;

  return (
    <div className={styles.wrap}>
      <h1>PDF studio</h1>
      <p className={styles.notice}>
        Visual redaction draws opaque rectangles on export. For sensitive material, assume text may
        still exist under the boxes unless you use a audited sanitizer.
      </p>

      <div className={styles.toolbar}>
        <label className={styles.fileLabel} htmlFor={inputId}>
          Open PDF
        </label>
        <input
          id={inputId}
          className={styles.hiddenInput}
          type="file"
          accept="application/pdf,.pdf"
          onChange={(e) => void onPickFile(e.target.files?.[0] ?? null)}
        />
        <button
          type="button"
          className={redactMode ? `${styles.btn} ${styles.btnActive}` : styles.btn}
          disabled={!bytes}
          onClick={() =>
            setRedactMode((v) => {
              const on = !v;
              if (!on) {
                setDrawStart(null);
                setDrawCurrent(null);
              }
              return on;
            })
          }
          title="Click and drag on the page to place black rectangles"
        >
          Black box redaction: {redactMode ? "On" : "Off"}
        </button>
        <button
          type="button"
          className={styles.btn}
          disabled={!bytes}
          onClick={() =>
            setRedactions((prev) => {
              const hits = prev
                .map((r, i) => ({ r, i }))
                .filter(({ r }) => r.pageIndex === pageNumber - 1);
              const last = hits.pop();
              if (!last) return prev;
              return prev.filter((_, j) => j !== last.i);
            })
          }
        >
          Undo last on page
        </button>
        <button
          type="button"
          className={styles.btn}
          disabled={!bytes || !pdfDoc}
          onClick={() => void downloadExport()}
        >
          Download redacted PDF
        </button>
      </div>

      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}

      {numPages > 0 ? (
        <>
          <div className={styles.pageNav}>
            <button
              type="button"
              className={styles.btn}
              disabled={pageNumber <= 1}
              onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
            >
              Previous
            </button>
            <span>
              Page {pageNumber} / {numPages}
            </span>
            <button
              type="button"
              className={styles.btn}
              disabled={pageNumber >= numPages}
              onClick={() => setPageNumber((p) => Math.min(numPages, p + 1))}
            >
              Next
            </button>
          </div>

          <div className={styles.viewerWrap}>
            <div className={styles.pageFrame}>
              <canvas ref={canvasRef} className={styles.canvas} />
              <div
                ref={overlayRef}
                className={redactMode ? styles.overlayActive : styles.overlayInactive}
                onMouseDown={onOverlayDown}
                onMouseMove={onOverlayMove}
                onMouseUp={onOverlayUp}
                onMouseLeave={onOverlayUp}
              >
                {currentBoxes.map((b) => (
                  <div
                    key={b.id}
                    className={styles.box}
                    style={{
                      left: `${b.norm.x * 100}%`,
                      top: `${b.norm.y * 100}%`,
                      width: `${b.norm.w * 100}%`,
                      height: `${b.norm.h * 100}%`,
                    }}
                  />
                ))}
                {draftNorm ? (
                  <div
                    className={styles.box}
                    style={{
                      left: `${draftNorm.x * 100}%`,
                      top: `${draftNorm.y * 100}%`,
                      width: `${draftNorm.w * 100}%`,
                      height: `${draftNorm.h * 100}%`,
                      borderStyle: "dashed",
                    }}
                  />
                ) : null}
              </div>
            </div>
          </div>
        </>
      ) : (
        <p style={{ color: "var(--muted)" }}>Choose a PDF to begin.</p>
      )}
    </div>
  );
}
