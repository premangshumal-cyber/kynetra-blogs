// All OCR code, WASM and model files are same-origin and loaded only on use.
// Exact package versions are intentionally managed by the existing package-lock.json.
import { mkdir, copyFile, readFile, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';
const out = 'public/ocr-assets/v7';
await mkdir(out, { recursive: true });
await build({ entryPoints: ['web/ocr.js', 'web/ocr-job.js'], outdir: 'public', bundle: true, platform: 'browser', format: 'esm', target: 'es2022', minify: true });
for (const filename of ['worker.min.js', 'worker.min.js.LICENSE.txt'])
  await copyFile('node_modules/tesseract.js/dist/' + filename, out + '/' + filename);
for (const variant of ['lstm', 'simd-lstm', 'relaxedsimd-lstm']) {
  const filename = 'tesseract-core-' + variant + '.wasm.js';
  await copyFile('node_modules/tesseract.js-core/' + filename, out + '/' + filename);
}
await copyFile('node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', out + '/eng.traineddata.gz');
await writeFile(out + '/LICENSE.txt', 'Tesseract.js 7.0.0 and Tesseract.js-core 7.0.0 — Apache-2.0\n' + await readFile('node_modules/tesseract.js/LICENSE.md','utf8') + '\n' + await readFile('node_modules/tesseract.js-core/LICENSE','utf8') + '\nEnglish traineddata (4.0.0_best_int): repackaged from the Tesseract tessdata_best project, Apache-2.0, https://github.com/tesseract-ocr/tessdata_best. Package @tesseract.js-data/eng 1.0.0 identifies its package licence as MIT and lists Balearica and jeromewu. Source: https://github.com/naptha/tessdata.\nWorker dependency notices: worker.min.js.LICENSE.txt.\n');
