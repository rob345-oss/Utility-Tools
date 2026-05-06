/** Normalized rectangle: origin top-left, 0–1 relative to the PDF.js viewport (same size as the on-screen page). */
export type NormRect = { x: number; y: number; w: number; h: number };

export type Redaction = {
  id: string;
  pageIndex: number;
  norm: NormRect;
};
