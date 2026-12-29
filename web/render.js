import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/build/pdf.mjs';
import { surface, encode } from './pixels.js';
GlobalWorkerOptions.workerSrc = '/pdf-worker.js';
export async function render(file, pages, scale, quality, save) {
  const task = getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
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
  try {
    const doc = await task.promise;
    if (doc.numPages > 80) throw Error('Use a PDF with up to 80 pages.');
    for (const n of pages) {
      const p = await doc.getPage(n),
        v = p.getViewport({ scale });
      const c = surface(Math.ceil(v.width), Math.ceil(v.height));
      await p.render({ canvasContext: c.getContext('2d'), viewport: v })
        .promise;
      await save(
        await encode(c, 'image/jpeg', quality / 100),
        n,
        doc.numPages,
        c.width / scale,
        c.height / scale,
      );
      p.cleanup();
    }
  } finally {
    await task.destroy();
  }
}
