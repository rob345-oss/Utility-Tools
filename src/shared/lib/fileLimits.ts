export function assertFileSize(file: File, maxBytes: number, label: string): void {
  if (file.size > maxBytes) {
    const mb = (maxBytes / (1024 * 1024)).toFixed(0);
    throw new Error(`${label} must be at most ${mb} MB.`);
  }
}
