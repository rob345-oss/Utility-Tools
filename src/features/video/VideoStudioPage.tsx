import { useCallback, useEffect, useId, useRef, useState } from "react";
import { MAX_VIDEO_BYTES } from "../../shared/lib/constants";
import { assertFileSize } from "../../shared/lib/fileLimits";
import { pickRecorderMime, seekVideo, waitUntilTime } from "./videoHelpers";
import styles from "./VideoStudioPage.module.css";

const THUMB_COUNT = 5;

async function captureThumbnails(video: HTMLVideoElement): Promise<string[]> {
  const dur = video.duration;
  if (!Number.isFinite(dur) || dur <= 0) return [];

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return [];

  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) return [];

  const maxW = 280;
  canvas.width = Math.min(maxW, vw);
  canvas.height = (canvas.width / vw) * vh;

  const urls: string[] = [];
  for (let i = 1; i <= THUMB_COUNT; i++) {
    const t = (dur * i) / (THUMB_COUNT + 1);
    await seekVideo(video, t);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    urls.push(canvas.toDataURL("image/jpeg", 0.82));
  }
  return urls;
}

export function VideoStudioPage() {
  const inputId = useId();
  const videoRef = useRef<HTMLVideoElement>(null);

  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);
  const [startSec, setStartSec] = useState(0);
  const [endSec, setEndSec] = useState(0);
  const [thumbs, setThumbs] = useState<string[]>([]);
  const [thumbBusy, setThumbBusy] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [videoUrl]);

  const onVideoMeta = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    const d = v.duration;
    if (!Number.isFinite(d)) return;
    setDuration(d);
    setStartSec(0);
    setEndSec(d);
    setError(null);
  }, []);

  const refreshThumbnails = useCallback(async () => {
    const v = videoRef.current;
    if (!v || !videoUrl) return;
    setThumbBusy(true);
    setError(null);
    try {
      await seekVideo(v, 0);
      const u = await captureThumbnails(v);
      setThumbs(u);
      await seekVideo(v, 0);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Thumbnail capture failed.");
    } finally {
      setThumbBusy(false);
    }
  }, [videoUrl]);

  useEffect(() => {
    if (!videoUrl || duration <= 0) {
      setThumbs([]);
      return;
    }
    void refreshThumbnails();
  }, [videoUrl, duration, refreshThumbnails]);

  async function onPickFile(file: File | null) {
    if (!file) return;
    setError(null);
    try {
      assertFileSize(file, MAX_VIDEO_BYTES, "Video");
      const url = URL.createObjectURL(file);
      setVideoUrl(url);
      setThumbs([]);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Could not open video.");
    }
  }

  async function exportWebmClip() {
    const video = videoRef.current;
    if (!video || !videoUrl) return;

    const mime = pickRecorderMime();
    if (!mime) {
      setError("This browser cannot record WebM clips.");
      return;
    }

    const start = Math.max(0, Math.min(startSec, duration));
    const end = Math.max(start + 0.2, Math.min(endSec, duration));
    if (end - start < 0.2) {
      setError("Pick a longer range (at least ~0.2s).");
      return;
    }

    setExportBusy(true);
    setError(null);
    video.muted = true;

    try {
      await seekVideo(video, start);

      const stream = video.captureStream();
      const rec = new MediaRecorder(stream, { mimeType: mime });
      const chunks: Blob[] = [];

      const blob: Blob = await new Promise((resolve, reject) => {
        rec.ondataavailable = (ev) => {
          if (ev.data.size) chunks.push(ev.data);
        };
        rec.onerror = () => reject(new Error("Recording failed."));
        rec.onstop = () => {
          resolve(new Blob(chunks, { type: mime }));
        };

        rec.start(100);
        void video.play();
        void waitUntilTime(video, end).then(() => {
          video.pause();
          rec.stop();
        });
      });

      const dl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = dl;
      a.download = "clip.webm";
      a.click();
      URL.revokeObjectURL(dl);
      await seekVideo(video, 0);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Export failed.");
    } finally {
      setExportBusy(false);
    }
  }

  return (
    <div className={styles.wrap}>
      <h1>Video studio</h1>
      <p className={styles.notice}>
        Lightweight helpers only: preview evenly spaced thumbnails and export a time range as a WebM
        clip via MediaRecorder (codec support varies by browser). For heavy transcoding, add a server
        or ffmpeg.wasm later.
      </p>

      <div className={styles.toolbar}>
        <label className={styles.fileLabel} htmlFor={inputId}>
          Open video
        </label>
        <input
          id={inputId}
          className={styles.hiddenInput}
          type="file"
          accept="video/*"
          onChange={(e) => void onPickFile(e.target.files?.[0] ?? null)}
        />

        <label className={styles.field}>
          Start (s)
          <input
            className={styles.input}
            type="number"
            min={0}
            step={0.1}
            value={startSec}
            onChange={(e) => setStartSec(Number(e.target.value))}
            disabled={!duration}
          />
        </label>
        <label className={styles.field}>
          End (s)
          <input
            className={styles.input}
            type="number"
            min={0}
            step={0.1}
            value={endSec}
            onChange={(e) => setEndSec(Number(e.target.value))}
            disabled={!duration}
          />
        </label>

        <button
          type="button"
          className={styles.btn}
          disabled={!videoUrl || exportBusy}
          onClick={() => void exportWebmClip()}
        >
          {exportBusy ? "Recording…" : "Export WebM clip"}
        </button>

        <button
          type="button"
          className={styles.btn}
          disabled={!videoUrl || thumbBusy}
          onClick={() => void refreshThumbnails()}
        >
          {thumbBusy ? "Thumbnails…" : "Refresh thumbnails"}
        </button>
      </div>

      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}

      {videoUrl ? (
        <>
          <video
            ref={videoRef}
            className={styles.videoBox}
            src={videoUrl}
            controls
            playsInline
            onLoadedMetadata={onVideoMeta}
          />
          {duration > 0 ? (
            <p style={{ color: "var(--muted)", margin: 0 }}>
              Duration {duration.toFixed(2)}s — thumbnails use five evenly spaced seeks.
            </p>
          ) : null}
          <div className={styles.thumbs}>
            {thumbs.map((src, i) => (
              <img key={i} src={src} alt={`Thumbnail ${i + 1}`} />
            ))}
          </div>
        </>
      ) : (
        <p style={{ color: "var(--muted)" }}>Choose a video file to begin.</p>
      )}
    </div>
  );
}
