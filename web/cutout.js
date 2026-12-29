/** Remove only colour-matched pixels connected to the border, not interior islands.
 * Memory is O(pixels) and bounded by the caller's 12 MP input limit.
 * This is a solid-background tool, not semantic person segmentation. */
export function cutout(data, w, h, rgb, tolerance, fill = null) {
  if (
    !Number.isInteger(w) ||
    !Number.isInteger(h) ||
    w < 1 ||
    h < 1 ||
    w * h > 12000000 ||
    data.length !== w * h * 4 ||
    !Array.isArray(rgb) ||
    rgb.length !== 3 ||
    !rgb.every((v) => Number.isInteger(v) && v >= 0 && v <= 255) ||
    !Number.isFinite(tolerance) ||
    tolerance < 0 ||
    tolerance > 100
  )
    throw Error('Invalid background settings.');
  const seen = new Uint8Array(w * h),
    queue = new Uint32Array(w * h);
  const limit = ((tolerance / 100) * 255) ** 2 * 3;
  let head = 0,
    tail = 0;
  function visit(i) {
    if (seen[i]) return;
    seen[i] = 1;
    const j = i * 4;
    if (
      data[j + 3] === 0 ||
      (data[j] - rgb[0]) ** 2 +
        (data[j + 1] - rgb[1]) ** 2 +
        (data[j + 2] - rgb[2]) ** 2 <=
        limit
    )
      queue[tail++] = i;
  }
  for (let x = 0; x < w; x++) {
    visit(x);
    visit((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    visit(y * w);
    visit(y * w + w - 1);
  }
  while (head < tail) {
    const i = queue[head++],
      x = i % w,
      j = i * 4;
    if (fill) {
      data[j] = fill[0];
      data[j + 1] = fill[1];
      data[j + 2] = fill[2];
      data[j + 3] = 255;
    } else {
      data[j] = data[j + 1] = data[j + 2] = data[j + 3] = 0;
    }
    if (x > 0) visit(i - 1);
    if (x + 1 < w) visit(i + 1);
    if (i >= w) visit(i - w);
    if (i + w < w * h) visit(i + w);
  }
  return tail;
}
export const rgb = (hex) => {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw Error('Choose a valid colour.');
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
};
