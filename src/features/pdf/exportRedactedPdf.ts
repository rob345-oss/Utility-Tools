import {
  PDFDocument,
  closePath,
  fill,
  lineTo,
  moveTo,
  popGraphicsState,
  pushGraphicsState,
  rgb,
  setFillingColor,
} from "pdf-lib";
import type { PDFPage } from "pdf-lib";
import type { PDFDocumentProxy } from "pdfjs-dist";
import type { Redaction } from "./types";

const loadOpts = { ignoreEncryption: true as const };

async function loadWithPdfLib(data: Uint8Array): Promise<PDFDocument> {
  if (data.byteLength === 0) {
    throw new Error("PDF data is empty.");
  }
  return PDFDocument.load(new Uint8Array(data), loadOpts);
}

/**
 * pdf-lib is stricter than PDF.js. If loading the original bytes fails, we retry with bytes from
 * the already-opened PDF.js document (save path used when annotations exist; getData as fallback).
 */
async function loadPdfDocument(
  originalBytes: Uint8Array,
  pdfJsDocument?: PDFDocumentProxy | null
): Promise<PDFDocument> {
  try {
    return await loadWithPdfLib(originalBytes);
  } catch (first) {
    if (!pdfJsDocument) throw first;

    const attempts: Uint8Array[] = [];
    try {
      const saved = await pdfJsDocument.saveDocument();
      if (saved.byteLength) attempts.push(saved);
    } catch {
      /* use getData */
    }
    try {
      const data = await pdfJsDocument.getData();
      if (data.byteLength) attempts.push(data);
    } catch {
      /* */
    }

    for (const buf of attempts) {
      try {
        return await loadWithPdfLib(buf);
      } catch {
        /* try next buffer */
      }
    }
    throw first;
  }
}

/** Filled quad in PDF space — avoids corner gaps from using an axis-aligned bbox on rotated pages. */
function drawOpaqueBlackQuad(page: PDFPage, quad: ReadonlyArray<readonly [number, number]>): void {
  if (quad.length !== 4) return;
  const [a, b, c, d] = quad;
  page.pushOperators(
    pushGraphicsState(),
    moveTo(a[0], a[1]),
    lineTo(b[0], b[1]),
    lineTo(c[0], c[1]),
    lineTo(d[0], d[1]),
    closePath(),
    setFillingColor(rgb(0, 0, 0)),
    fill(),
    popGraphicsState()
  );
}

export async function exportRedactedPdf(
  originalBytes: Uint8Array,
  redactions: Redaction[],
  options?: { pdfJsDocument?: PDFDocumentProxy | null; viewportScale?: number }
): Promise<Uint8Array> {
  const pdfLibDoc = await loadPdfDocument(originalBytes, options?.pdfJsDocument);
  const pages = pdfLibDoc.getPages();
  const pdfJs = options?.pdfJsDocument ?? null;
  const viewportScale = options?.viewportScale ?? 1;

  for (const r of redactions) {
    const libPage = pages[r.pageIndex];
    if (!libPage) continue;

    if (pdfJs) {
      const jsPage = await pdfJs.getPage(r.pageIndex + 1);
      const viewport = jsPage.getViewport({ scale: viewportScale });
      const vw = viewport.width;
      const vh = viewport.height;
      // Slight outward pad in viewer pixels so glyph anti-aliasing and hairline misalignment
      // do not leave visible digits at the edges.
      const pad = 3;

      let vx1 = r.norm.x * vw - pad;
      let vy1 = r.norm.y * vh - pad;
      let vx2 = (r.norm.x + r.norm.w) * vw + pad;
      let vy2 = (r.norm.y + r.norm.h) * vh + pad;
      vx1 = Math.max(0, Math.min(vw, vx1));
      vy1 = Math.max(0, Math.min(vh, vy1));
      vx2 = Math.max(0, Math.min(vw, vx2));
      vy2 = Math.max(0, Math.min(vh, vy2));
      if (vx2 <= vx1) vx2 = Math.min(vw, vx1 + 1);
      if (vy2 <= vy1) vy2 = Math.min(vh, vy1 + 1);

      const corners: Array<[number, number]> = [
        [vx1, vy1],
        [vx2, vy1],
        [vx2, vy2],
        [vx1, vy2],
      ];

      const pdfQuad = corners.map(([vx, vy]) => viewport.convertToPdfPoint(vx, vy)) as [
        [number, number],
        [number, number],
        [number, number],
        [number, number],
      ];

      drawOpaqueBlackQuad(libPage, pdfQuad);
      continue;
    }

    const { width: pw, height: ph } = libPage.getSize();
    const padPdf = 2;
    const x = Math.max(0, r.norm.x * pw - padPdf);
    let w = Math.min(pw - x, r.norm.w * pw + 2 * padPdf);
    let h = Math.min(ph, r.norm.h * ph + 2 * padPdf);
    const y = Math.max(0, (1 - r.norm.y - r.norm.h) * ph - padPdf);
    if (y + h > ph) h = ph - y;

    if (w < 0.25 || h < 0.25) continue;

    libPage.drawRectangle({
      x,
      y,
      width: w,
      height: h,
      color: rgb(0, 0, 0),
      borderWidth: 0,
      opacity: 1,
    });
  }

  return pdfLibDoc.save();
}
