import { cutout, rgb } from './cutout.js';
export function size(w, h) {
  if (
    !Number.isInteger(w) ||
    !Number.isInteger(h) ||
    w < 1 ||
    h < 1 ||
    Math.max(w, h) > 8192 ||
    w * h > 12000000
  )
    throw Error('Use positive dimensions up to 8192 px and 12 megapixels.');
}
export async function inspect(file, metadata = false) {
  if (!file.size || file.size > 24000000)
    throw Error('Choose a non-empty file up to 24 MB.');
  const a = new Uint8Array(await file.slice(0, 262144).arrayBuffer()),
    v = new DataView(a.buffer);
  const s = (i, n) => String.fromCharCode(...a.slice(i, i + n));
  let w, h;
  let sourceDpi = null;
  if (s(0, 5) === '%PDF-') return 'pdf';
  if (a.length < 30) throw Error('Unsupported or damaged image.');
  if (
    v.getUint32(0) === 0x89504e47 &&
    v.getUint32(4) === 0x0d0a1a0a &&
    s(12, 4) === 'IHDR'
  ) {
    w = v.getUint32(16);
    h = v.getUint32(20);
    for (let pos=8;pos+12<=a.length;){
      const len=v.getUint32(pos), type=s(pos+4,4);
      if(type==='acTL')throw Error('Animated PNG is unsupported. Export a static image.');
      if(type==='pHYs'&&len===9&&pos+21<=a.length&&a[pos+16]===1)sourceDpi=[v.getUint32(pos+8)*0.0254,v.getUint32(pos+12)*0.0254];
      if(type==='IDAT'||len>a.length-pos-12)break;pos+=len+12;
    }
  }
  if (s(0, 4) === 'RIFF' && s(8, 4) === 'WEBP') {
    const t = s(12, 4);
    if (t === 'VP8X' && a.length >= 31 && !(a[20] & 2)) {
      w = (v.getUint32(24, true) & 0xffffff) + 1;
      h = (v.getUint32(27, true) & 0xffffff) + 1;
    }
    if (t === 'VP8 ') {
      w = v.getUint16(26, true) & 16383;
      h = v.getUint16(28, true) & 16383;
    }
    if (t === 'VP8L') {
      const n = v.getUint32(21, true);
      w = (n & 16383) + 1;
      h = ((n >>> 14) & 16383) + 1;
    }
  }
  if (v.getUint16(0) === 65496)
    for (let i = 2; i < a.length - 9 && a[i] === 255;) {
      if ([192, 193, 194].includes(a[i + 1])) {
        w = v.getUint16(i + 7);
        h = v.getUint16(i + 5);
        break;
      }
      const len = v.getUint16(i + 2);
      if(a[i+1]===224&&len>=16&&i+18<=a.length&&s(i+4,4)==='JFIF'&&[1,2].includes(a[i+11])){const k=a[i+11]===2?2.54:1;sourceDpi=[v.getUint16(i+12)*k,v.getUint16(i+14)*k];}
      if (len < 2) break;
      i += 2 + len;
    }
  if (!w || !h)
    throw Error('Unsupported or damaged file. Use JPEG, PNG or static WebP.');
  size(w, h);
  return metadata ? {kind:'image',width:w,height:h,dpi:sourceDpi?.every(n=>n>0&&Number.isFinite(n)) ? sourceDpi.map(n=>Math.round(n*10)/10) : null} : 'image';
}
export function surface(w, h) {
  size(w, h);
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  return Object.assign(document.createElement('canvas'), {
    width: w,
    height: h,
  });
}
export async function encode(c, type, q, dpi) {
  let b = c.convertToBlob
    ? await c.convertToBlob({ type, quality: q })
    : await new Promise((r) => c.toBlob(r, type, q));
  if (!b || b.type !== type)
    throw Error('Output format unavailable in this browser.');
  if (type === 'image/jpeg' && dpi) {
    const a = new Uint8Array(await b.slice(0, 20).arrayBuffer());
    if (String.fromCharCode(...a.slice(6, 10)) !== 'JFIF')
      throw Error('JPEG density metadata unavailable. Clear DPI to continue.');
    a[13] = 1;
    new DataView(a.buffer).setUint16(14, dpi);
    new DataView(a.buffer).setUint16(16, dpi);
    b = new Blob([a, b.slice(20)], { type });
  }
  return b;
}
export async function pixels(files, o, emit) {
  const type = 'image/' + o.format,
    ext = o.format === 'jpeg' ? 'jpg' : o.format;
  let serial = 0;
  async function save(c) {
    let lo = 0.05,
      hi = o.quality / 100,
      b = await encode(c, type, hi, o.dpi);
    const ceiling = o.max * 1000;
    if (ceiling && b.size > ceiling && ext !== 'png') {
      b = await encode(c, type, lo, o.dpi);
      for (let i = 0; i < 7 && b.size <= ceiling; i++) {
        let q = (hi + lo) / 2,
          r = await encode(c, type, q, o.dpi);
        if (r.size <= ceiling) {
          lo = q;
          b = r;
        } else hi = q;
      }
    }
    await emit(
      'image-' + ++serial + '.' + ext,
      b,
      c.width + ' × ' + c.height + ' px',
    );
  }
  if (o.tool === 'join') {
    const vertical = o.direction === 'Vertical',
      dims = files.map((f) => f.dim);
    const scale = vertical
      ? Math.min(...dims.map((d) => d[0]))
      : Math.min(...dims.map((d) => d[1]));
    const lengths = dims.map(([w, h]) =>
      Math.max(1, Math.round(scale * (vertical ? h / w : w / h))),
    );
    const sum = lengths.reduce((a, b) => a + b);
    const c = surface(vertical ? scale : sum, vertical ? sum : scale),
      g = c.getContext('2d');
    if (!o.clear || ext === 'jpg') {
      g.fillStyle = o.fill;
      g.fillRect(0, 0, c.width, c.height);
    }
    let pos = 0;
    for (const [i, f] of files.entries()) {
      const im = await createImageBitmap(f.file);
      g.drawImage(
        im,
        ...(vertical
          ? [0, pos, scale, lengths[i]]
          : [pos, 0, lengths[i], scale]),
      );
      im.close();
      pos += lengths[i];
    }
    return save(c);
  }
  for (const f of files) {
    const im = await createImageBitmap(f.file);
    try {
      let [x, y, w, h] = o.rect || [0, 0, im.width, im.height];
      if (o.tool === 'background') {
        if(im.width*im.height>6000000)throw Error('Background editing supports up to 6 megapixels. Resize first.');
        const c = surface(im.width, im.height), g = c.getContext('2d', {willReadFrequently:true});
        g.drawImage(im,0,0);
        const data = g.getImageData(0,0,c.width,c.height);
        const n = cutout(data.data,c.width,c.height,rgb(o.background),o.tolerance,o.clear && ext !== 'jpg' ? null : rgb(o.fill));
        g.putImageData(data,0,0);
        if (!n) throw Error('No matching edge pixels. Sample the background colour or adjust tolerance.');
        await save(c);
        continue;
      }
      if (o.tool === 'split') {
        if (o.cols * o.rows > 36 || o.cols > w || o.rows > h)
          throw Error('Choose up to 36 tiles within the picture.');
        for (let j = 0; j < o.rows; j++)
          for (let i = 0; i < o.cols; i++) {
            const a = Math.floor((i * w) / o.cols),
              b = Math.floor((j * h) / o.rows);
            const c = surface(
              Math.floor(((i + 1) * w) / o.cols) - a,
              Math.floor(((j + 1) * h) / o.rows) - b,
            );
            c.getContext('2d').drawImage(im, -a, -b);
            await save(c);
          }
        continue;
      }
      const swap = o.rotation % 180 !== 0,
        W = swap ? h : w,
        H = swap ? w : h;
      const px = (n, d) =>
        Math.round(
          n *
            {
              px: 1,
              '%': d / 100,
              cm: o.dpi / 2.54,
              mm: o.dpi / 25.4,
              in: o.dpi,
            }[o.unit],
        );
      if (!['px', '%'].includes(o.unit) && !o.dpi)
        throw Error('Set DPI for physical dimensions.');
      let a = o.width ? px(o.width, W) : 0,
        b = o.height ? px(o.height, H) : 0;
      if (!a && !b) {
        a = W;
        b = H;
      } else if (!b) b = Math.round((H * a) / W);
      else if (!a) a = Math.round((W * b) / H);
      if (o.shape === 'Circle') a = b = Math.min(a, b);
      const c = surface(a, b),
        g = c.getContext('2d');
      if (!o.clear || ext === 'jpg') {
        g.fillStyle = o.fill;
        g.fillRect(0, 0, a, b);
      }
      g.save();
      if (o.shape === 'Circle') {
        g.beginPath();
        g.arc(a / 2, b / 2, a / 2, 0, 2 * Math.PI);
        g.clip();
      }
      const r = (o.fit === 'Cover' ? Math.max : Math.min)(a / W, b / H);
      g.translate(a / 2, b / 2);
      g.scale(o.flipX ? -1 : 1, o.flipY ? -1 : 1);
      g.rotate((o.rotation * Math.PI) / 180);
      if (
        (o.blur || o.contrast !== 100 || o.saturation !== 100) &&
        !('filter' in g)
      )
        throw Error('Filters unavailable in this browser.');
      g.filter = `contrast(${o.contrast}%) saturate(${o.saturation}%) blur(${o.blur}px)`;
      g.imageSmoothingQuality = 'high';
      g.drawImage(im, x, y, w, h, (-w * r) / 2, (-h * r) / 2, w * r, h * r);
      g.restore();
      if (o.border) {
        g.lineWidth = o.border * 2;
        g.strokeStyle = o.ink;
        g.strokeRect(0, 0, a, b);
      }
      if (o.caption) {
        g.fillStyle = o.ink;
        g.font = Math.max(10, Math.round(b / 17)) + 'px sans-serif';
        g.textAlign = 'center';
        g.fillText(o.caption, a / 2, b * 0.92, a * 0.9);
      }
      await save(c);
    } finally {
      im.close();
    }
  }
}
