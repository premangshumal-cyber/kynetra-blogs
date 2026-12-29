import { createWorker } from 'tesseract.js';

// Every job runs in its own outer worker, so cancelling can also terminate
// language loading before createWorker() has returned its inner worker.
self.onmessage = async ({ data }) => {
  let worker;
  const assets = new URL('/ocr-assets/v7/', self.location.origin);
  try {
    if (!(data instanceof ArrayBuffer) || !data.byteLength || data.byteLength > 16000000)
      throw Error('Use a smaller image.');
    worker = await createWorker('eng', 1, {
      workerPath: new URL('worker.min.js', assets).href,
      corePath: assets.href,
      langPath: assets.href,
      workerBlobURL: false,
      cacheMethod: 'none',
      gzip: true,
      logger: ({ status, progress }) => self.postMessage({ status, progress }),
      errorHandler: () => self.postMessage({ error: true }),
    });
    const { data: result } = await worker.recognize(new Uint8Array(data));
    self.postMessage({ text: result.text.slice(0, 1000000), confidence: result.confidence });
  } catch {
    self.postMessage({ error: true });
  } finally {
    await worker?.terminate();
  }
};
