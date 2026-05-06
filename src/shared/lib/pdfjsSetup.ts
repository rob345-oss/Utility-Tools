import * as pdfjs from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";

let configured = false;

export function setupPdfjsWorker(): void {
  if (configured) return;
  pdfjs.GlobalWorkerOptions.workerSrc = pdfWorker;
  configured = true;
}

export { pdfjs };
