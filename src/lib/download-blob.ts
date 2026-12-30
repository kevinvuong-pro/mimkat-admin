export function downloadBlobAsFile(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // Delay revocation slightly so iOS Safari / WebKit finishes initiating the download stream
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);
}
