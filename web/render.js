import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/build/pdf.mjs';
import { surface, encode } from './pixels.js';
GlobalWorkerOptions.workerSrc = '/pdf-worker.js';
export function openDocument(file) {
  return getDocument({
    data: file instanceof Uint8Array ? file : file,
    isEvalSupported: false,
    useWasm: false,
    disableFontFace: true,
    useSystemFonts: false,
    maxImageSize: 12000000,
    stopAtErrors: true,
    standardFontDataUrl: '/pdf-assets/standard_fonts/',
    cMapUrl: '/pdf-assets/cmaps/',
    cMapPacked: true,
  });
}
export async function pageCanvas(doc, n, scale) {
  const p = await doc.getPage(n),
    v = p.getViewport({ scale });
  try {
    const c = surface(Math.ceil(v.width), Math.ceil(v.height));
    const g = c.getContext('2d');
    await p.render({ canvasContext: g, viewport: v, background: '#ffffff' })
      .promise;
    return { canvas: c, width: v.width / scale, height: v.height / scale };
  } finally {
    p.cleanup();
  }
}
export async function render(file, pages, scale, quality, save, budget = 0) {
  const task = openDocument(new Uint8Array(await file.arrayBuffer()));
  try {
    const doc = await task.promise;
    if (doc.numPages > 80) throw Error('Use a PDF with up to 80 pages.');
    for (const n of pages) {
      const { canvas: c, width, height } = await pageCanvas(doc, n, scale);
      let q = quality / 100,
        b = await encode(c, 'image/jpeg', q);
      if (budget > 0 && b.size > budget && q > 0.12) {
        let lo = 0.12,
          hi = q;
        let best = await encode(c, 'image/jpeg', lo);
        if (best.size <= budget)
          for (let i = 0; i < 6; i++) {
            const m = (lo + hi) / 2,
              v = await encode(c, 'image/jpeg', m);
            if (v.size <= budget) {
              lo = m;
              best = v;
            } else hi = m;
          }
        b = best;
      }
      await save(b, n, doc.numPages, width, height);
    }
  } finally {
    await task.destroy();
  }
}
