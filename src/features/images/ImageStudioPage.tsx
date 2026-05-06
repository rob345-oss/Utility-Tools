import Konva from "konva";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { Image as KonvaImage, Layer, Rect, Stage } from "react-konva";
import { MAX_IMAGE_BYTES } from "../../shared/lib/constants";
import { assertFileSize } from "../../shared/lib/fileLimits";
import styles from "./ImageStudioPage.module.css";

type Box = { id: string; x: number; y: number; width: number; height: number };

const MAX_DISPLAY = 880;

function randomId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

export function ImageStudioPage() {
  const inputId = useId();
  const stageRef = useRef<Konva.Stage>(null);

  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [drawStart, setDrawStart] = useState<{ x: number; y: number } | null>(null);
  const [drawNow, setDrawNow] = useState<{ x: number; y: number } | null>(null);
  const [redactMode, setRedactMode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!sourceUrl) {
      setImage(null);
      return;
    }
    const img = new Image();
    img.onload = () => setImage(img);
    img.onerror = () => setError("Could not decode image.");
    img.src = sourceUrl;
    return () => {
      URL.revokeObjectURL(sourceUrl);
    };
  }, [sourceUrl]);

  const layout = useMemo(() => {
    if (!image) return { width: 400, height: 300 };
    const iw = image.naturalWidth;
    const ih = image.naturalHeight;
    const scale = Math.min(1, MAX_DISPLAY / iw);
    return {
      width: iw * scale,
      height: ih * scale,
    };
  }, [image]);

  async function onPickFile(file: File | null) {
    if (!file) return;
    setError(null);
    try {
      assertFileSize(file, MAX_IMAGE_BYTES, "Image");
      const url = URL.createObjectURL(file);
      setBoxes([]);
      setSourceUrl(url);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Could not load image.");
    }
  }

  const draftRect = useMemo(() => {
    if (!drawStart || !drawNow) return null;
    const x = Math.min(drawStart.x, drawNow.x);
    const y = Math.min(drawStart.y, drawNow.y);
    const width = Math.abs(drawNow.x - drawStart.x);
    const height = Math.abs(drawNow.y - drawStart.y);
    if (width < 2 || height < 2) return null;
    return { x, y, width, height };
  }, [drawStart, drawNow]);

  const onStageDown = useCallback((e: Konva.KonvaEventObject<MouseEvent>) => {
    if (!redactMode) return;
    const stage = e.target.getStage();
    if (!stage) return;
    const pos = stage.getPointerPosition();
    if (!pos) return;
    setDrawStart(pos);
    setDrawNow(pos);
  }, [redactMode]);

  const onStageMove = useCallback(() => {
    const stage = stageRef.current;
    if (!redactMode || !drawStart || !stage) return;
    const pos = stage.getPointerPosition();
    if (!pos) return;
    setDrawNow(pos);
  }, [redactMode, drawStart]);

  const commitDraw = useCallback(() => {
    if (!redactMode || !drawStart || !drawNow) {
      setDrawStart(null);
      setDrawNow(null);
      return;
    }
    const x = Math.min(drawStart.x, drawNow.x);
    const y = Math.min(drawStart.y, drawNow.y);
    const width = Math.abs(drawNow.x - drawStart.x);
    const height = Math.abs(drawNow.y - drawStart.y);
    if (width >= 2 && height >= 2) {
      setBoxes((b) => [...b, { id: randomId(), x, y, width, height }]);
    }
    setDrawStart(null);
    setDrawNow(null);
  }, [redactMode, drawStart, drawNow]);

  function exportPng() {
    const stage = stageRef.current;
    if (!stage) return;
    const url = stage.toDataURL({ pixelRatio: 2, mimeType: "image/png" });
    const a = document.createElement("a");
    a.href = url;
    a.download = "image-markup.png";
    a.click();
  }

  async function compressJpeg() {
    if (!sourceUrl) return;
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(sourceUrl);
      const buf = await res.arrayBuffer();
      const worker = new Worker(
        new URL("../../workers/jpegCompress.worker.ts", import.meta.url),
        { type: "module" }
      );
      const out: ArrayBuffer = await new Promise((resolve, reject) => {
        worker.onmessage = (ev: MessageEvent<{ ok: boolean; buffer?: ArrayBuffer; error?: string }>) => {
          worker.terminate();
          const d = ev.data;
          if (d.ok && d.buffer) resolve(d.buffer);
          else reject(new Error(d.error ?? "Compression failed."));
        };
        worker.onerror = () => {
          worker.terminate();
          reject(new Error("Worker crashed."));
        };
        worker.postMessage({
          type: "compress",
          buffer: buf,
          mime: "image/jpeg",
          quality: 0.82,
        });
      });
      const blob = new Blob([out], { type: "image/jpeg" });
      const dl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = dl;
      a.download = "image-compressed.jpg";
      a.click();
      URL.revokeObjectURL(dl);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Compression failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.wrap}>
      <h1>Image studio</h1>
      <p className={styles.hint}>
        Draw opaque rectangles for redaction-style markup. Export merges everything you see on the
        canvas. JPEG recompression runs in a Web Worker using OffscreenCanvas.
      </p>

      <div className={styles.toolbar}>
        <label className={styles.fileLabel} htmlFor={inputId}>
          Open image
        </label>
        <input
          id={inputId}
          className={styles.hiddenInput}
          type="file"
          accept="image/*"
          onChange={(e) => void onPickFile(e.target.files?.[0] ?? null)}
        />
        <button
          type="button"
          className={redactMode ? `${styles.btn} ${styles.btnActive}` : styles.btn}
          disabled={!image}
          onClick={() =>
            setRedactMode((v) => {
              const on = !v;
              if (!on) {
                setDrawStart(null);
                setDrawNow(null);
              }
              return on;
            })
          }
          title="Click and drag on the image to place black rectangles"
        >
          Black box redaction: {redactMode ? "On" : "Off"}
        </button>
        <button type="button" className={styles.btn} disabled={!image} onClick={() => setBoxes([])}>
          Clear boxes
        </button>
        <button type="button" className={styles.btn} disabled={!image} onClick={exportPng}>
          Export PNG
        </button>
        <button type="button" className={styles.btn} disabled={!image || busy} onClick={() => void compressJpeg()}>
          {busy ? "Compressing…" : "Compress JPEG (worker)"}
        </button>
      </div>

      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}

      {image ? (
        <div
          className={styles.stageWrap}
          style={{ cursor: redactMode ? "crosshair" : "default" }}
        >
          <Stage
            ref={stageRef}
            width={layout.width}
            height={layout.height}
            listening={redactMode}
            onMouseDown={onStageDown}
            onMouseMove={onStageMove}
            onMouseUp={commitDraw}
            onMouseLeave={commitDraw}
          >
            <Layer>
              <KonvaImage image={image} width={layout.width} height={layout.height} listening={false} />
              {boxes.map((b) => (
                <Rect
                  key={b.id}
                  x={b.x}
                  y={b.y}
                  width={b.width}
                  height={b.height}
                  fill="rgba(0,0,0,0.72)"
                  stroke="rgba(255,255,255,0.35)"
                  strokeWidth={1}
                  listening={false}
                />
              ))}
              {draftRect ? (
                <Rect
                  x={draftRect.x}
                  y={draftRect.y}
                  width={draftRect.width}
                  height={draftRect.height}
                  fill="rgba(79,140,255,0.25)"
                  stroke="#4f8cff"
                  dash={[6, 4]}
                  strokeWidth={1}
                  listening={false}
                />
              ) : null}
            </Layer>
          </Stage>
        </div>
      ) : (
        <p style={{ color: "var(--muted)" }}>Choose an image to begin.</p>
      )}
    </div>
  );
}
