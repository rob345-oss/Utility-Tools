/// <reference lib="webworker" />

export {};

type CompressMsg = {
  type: "compress";
  buffer: ArrayBuffer;
  mime: string;
  quality: number;
};

self.onmessage = async (ev: MessageEvent<CompressMsg>) => {
  const data = ev.data;
  if (data.type !== "compress") return;
  try {
    const blobIn = new Blob([data.buffer], { type: data.mime || "image/jpeg" });
    const bmp = await createImageBitmap(blobIn);
    const canvas = new OffscreenCanvas(bmp.width, bmp.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("No 2D context.");
    ctx.drawImage(bmp, 0, 0);
    bmp.close();
    const out = await canvas.convertToBlob({
      type: "image/jpeg",
      quality: data.quality,
    });
    const buf = await out.arrayBuffer();
    self.postMessage({ ok: true as const, buffer: buf }, [buf]);
  } catch (e: unknown) {
    self.postMessage({
      ok: false as const,
      error: e instanceof Error ? e.message : "Worker failed.",
    });
  }
};
