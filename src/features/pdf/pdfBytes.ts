/** PDFs must contain the ASCII signature %PDF somewhere near the start (spec: within first 1024 bytes; we scan a bit more for odd generators). */
const PDF_SIG = [0x25, 0x50, 0x44, 0x46] as const;
const MAX_SCAN = 4 * 1024 * 1024;

export function assertPdfLooksLikePdf(bytes: Uint8Array): void {
  if (bytes.byteLength < 8) {
    throw new Error("That file is empty or too small to be a PDF.");
  }
  const limit = Math.min(bytes.length, MAX_SCAN);
  for (let i = 0; i <= limit - PDF_SIG.length; i++) {
    let ok = true;
    for (let j = 0; j < PDF_SIG.length; j++) {
      if (bytes[i + j] !== PDF_SIG[j]) {
        ok = false;
        break;
      }
    }
    if (ok) return;
  }
  throw new Error(
    'That file does not look like a PDF (missing "%PDF" signature). It may be the wrong file type, renamed, or badly corrupted.',
  );
}
