import test from 'node:test';
import assert from 'node:assert/strict';
import { cutout, rgb } from '../web/cutout.js';
import { inspect } from '../web/pixels.js';
test('solid background removal respects enclosed matching regions and removes source RGB', () => {
  const w = 5,
    h = 5,
    a = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const ring =
        x >= 1 && x <= 3 && y >= 1 && y <= 3 && !(x === 2 && y === 2);
      a.set(ring ? [0, 0, 0, 255] : [250, 250, 250, 255], (y * w + x) * 4);
    }
  assert.equal(cutout(a, w, h, [250, 250, 250], 0), 16);
  assert.deepEqual([...a.slice(0, 4)], [0, 0, 0, 0]);
  assert.deepEqual([...a.slice(48, 52)], [250, 250, 250, 255]);
  assert.deepEqual(rgb('#ffbc00'), [255, 188, 0]);
  assert.throws(() => rgb('not a color'));
});
test('image signature validation rejects short or oversized headers before decode', async () => {
  await assert.rejects(
    inspect(new Blob([new Uint8Array([137, 80, 78, 71])])),
    /Unsupported/,
  );
  const header = new Uint8Array(30);
  const d = new DataView(header.buffer);
  d.setUint32(0, 0x89504e47);
  d.setUint32(4, 0x0d0a1a0a);
  header.set([73, 72, 68, 82], 12);
  d.setUint32(16, 100000);
  d.setUint32(20, 100000);
  await assert.rejects(inspect(new Blob([header])), /dimensions/);
});
test('reports JFIF density without storing the original file', async () => {
  const header = Uint8Array.from([
    255, 216, 255, 224, 0, 16, 74, 70, 73, 70, 0, 1, 1, 1, 1, 44, 1, 44, 0, 0,
    255, 192, 0, 17, 8, 0, 30, 0, 20, 3, 1, 17, 0, 2, 17, 0,
  ]);
  assert.deepEqual(await inspect(new Blob([header]), true), {
    kind: 'image',
    width: 20,
    height: 30,
    dpi: [300, 300],
  });
});
