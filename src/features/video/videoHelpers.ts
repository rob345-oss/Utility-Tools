export function seekVideo(video: HTMLVideoElement, time: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const onErr = () => reject(new Error("Video seek failed."));
    video.addEventListener("error", onErr, { once: true });
    video.addEventListener(
      "seeked",
      () => {
        video.removeEventListener("error", onErr);
        resolve();
      },
      { once: true }
    );
    const d = video.duration;
    const cap = Number.isFinite(d) && d > 0 ? d - 0.05 : time;
    const t = Math.max(0, Math.min(time, Math.max(0, cap)));
    video.currentTime = t;
  });
}

export function pickRecorderMime(): string | undefined {
  const candidates = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
  for (const m of candidates) {
    if (MediaRecorder.isTypeSupported(m)) return m;
  }
  return undefined;
}

export async function waitUntilTime(video: HTMLVideoElement, endTime: number): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const step = () => {
      if (video.ended || video.currentTime >= endTime - 0.05) {
        video.pause();
        resolve();
      } else {
        requestAnimationFrame(step);
      }
    };
    video.onerror = () => reject(new Error("Playback error."));
    requestAnimationFrame(step);
  });
}
