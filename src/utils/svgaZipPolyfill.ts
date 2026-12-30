import JSZip from 'jszip';

export function ensureSvgaZipGlobals(): void {
  const g = (typeof globalThis !== 'undefined' ? globalThis : window) as any;
  if (!g.JSZip) {
    g.JSZip = JSZip;
  }
  if (!g.JSZipUtils) {
    g.JSZipUtils = {
      getBinaryContent(
        path: string,
        callback: (err: unknown, data?: ArrayBuffer) => void
      ) {
        fetch(path)
          .then((res) => {
            if (!res.ok) {
              throw new Error(`HTTP ${res.status} loading SVGA ${path}`);
            }
            return res.arrayBuffer();
          })
          .then((buf) => callback(null, buf))
          .catch((err) => callback(err));
      },
    };
  }
  if (typeof window !== 'undefined') {
    const w = window as any;
    if (!w.JSZip) w.JSZip = g.JSZip;
    if (!w.JSZipUtils) w.JSZipUtils = g.JSZipUtils;
  }
}
