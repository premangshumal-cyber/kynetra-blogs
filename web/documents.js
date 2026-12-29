import { PDFDocument, degrees, PDFName, PDFDict, PDFTextField } from 'pdf-lib';
import { surface, encode } from './pixels.js';
export function sequence(value, count) {
  if (!value.trim()) return Array.from({ length: count }, (_, i) => i + 1);
  let pages = [];
  for (const part of value.split(',')) {
    if (!/^\d+(-\d+)?$/.test(part.trim()))
      throw Error('Use page numbers like 3,1-2.');
    const [a, b = a] = part.trim().split('-').map(Number);
    if (a < 1 || b > count || b < a || pages.length + b - a >= 80)
      throw Error('Invalid range. Document has ' + count + ' pages.');
    for (let i = a; i <= b; i++) pages.push(i);
  }
  return pages;
}
async function load(file) {
  const doc = await PDFDocument.load(await file.arrayBuffer(), {
    updateMetadata: false,
    throwOnInvalidObject: true,
  });
  if (!doc.getPageCount() || doc.getPageCount() > 80)
    throw Error('Choose a PDF with 1–80 pages.');
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    const d = obj.dict || obj;
    if (d instanceof PDFDict) {
      for (const k of [
        'JS',
        'JavaScript',
        'OpenAction',
        'AA',
        'Launch',
        'EmbeddedFiles',
        'XFA',
        'RichMedia',
      ])
        if (d.has(PDFName.of(k)))
          throw Error('Active or embedded PDF content is unsupported.');
      if (
        [
          '/JavaScript',
          '/Launch',
          '/GoToR',
          '/SubmitForm',
          '/ImportData',
        ].includes(String(d.get(PDFName.of('S'))))
      )
        throw Error('Active PDF actions are unsupported.');
    }
  }
  return doc;
}
async function photo(doc, file) {
  const im = await createImageBitmap(file);
  const c = surface(im.width, im.height);
  c.getContext('2d').drawImage(im, 0, 0);
  im.close();
  return doc.embedPng(await (await encode(c, 'image/png')).arrayBuffer());
}
export async function documents(files, o, emit) {
  let out = await PDFDocument.create(),
    index = 0;
  const write = async (d, name) => {
    const data = await d.save({
      useObjectStreams: true,
      updateFieldAppearances: false,
    });
    await emit(
      name + '.pdf',
      new Blob([data], { type: 'application/pdf' }),
      d.getPageCount() + ' page(s)',
    );
  };
  for (const f of files) {
    if (f.kind === 'image') {
      const img = await photo(out, f.file);
      let [w, h] = o.paper === 'Letter' ? [612, 792] : [595, 842];
      if (o.orientation === 'Landscape') [w, h] = [h, w];
      const page = out.addPage([w, h]),
        r = Math.min(
          (w - 2 * o.margin) / img.width,
          (h - 2 * o.margin) / img.height,
        );
      page.drawImage(img, {
        x: (w - r * img.width) / 2,
        y: (h - r * img.height) / 2,
        width: r * img.width,
        height: r * img.height,
      });
      continue;
    }
    const doc = await load(f.file),
      pages = sequence(f.pages, doc.getPageCount());
    if (o.tool === 'pdf-images' || o.raster) {
      const { render } = await import('/render.js');
      await render(
        f.file,
        pages,
        o.scale,
        o.quality,
        async (blob, n, count, w, h) => {
          if (!o.raster)
            return emit('page-' + ++index + '.jpg', blob, 'Page ' + n);
          const img = await out.embedJpg(await blob.arrayBuffer());
          out
            .addPage([w, h])
            .drawImage(img, { x: 0, y: 0, width: w, height: h });
        },
      );
      continue;
    }
    if (o.tool === 'compress') {
      const blob = new Blob(
        [
          await doc.save({
            useObjectStreams: true,
            updateFieldAppearances: false,
          }),
        ],
        { type: 'application/pdf' },
      );
      return emit(
        'document.pdf',
        blob.size < f.file.size ? blob : f.file,
        blob.size < f.file.size
          ? 'Repacked'
          : 'Original retained · no reduction',
      );
    }
    if (o.tool === 'mark') {
      if (o.formKey) {
        const form = doc.getForm();
        form.getTextField(o.formKey).setText(o.formValue);
        form.updateFieldAppearances();
      }
      const img = o.stamp ? await photo(doc, o.stamp) : null;
      for (const n of pages) {
        const p = doc.getPage(n - 1),
          { width, height } = p.getSize();
        if (o.caption)
          p.drawText(o.caption, {
            x: (width * o.left) / 100,
            y: (height * o.bottom) / 100,
            size: o.font,
            opacity: o.opacity / 100,
          });
        if (o.number) p.drawText(String(n), { x: width / 2, y: 16, size: 11 });
        if (img)
          p.drawImage(img, {
            x: (width * o.left) / 100,
            y: (height * o.bottom) / 100,
            ...img.scaleToFit(width * 0.25, height * 0.15),
          });
      }
      return write(doc, 'marked');
    }
    if (out.getPageCount() + pages.length > 80)
      throw Error('Limit output to 80 pages.');
    for (const n of pages) {
      const [p] = await out.copyPages(doc, [n - 1]);
      p.setRotation(degrees((p.getRotation().angle + f.turn) % 360));
      if (o.trim) {
        const { x, y, width, height } = p.getCropBox();
        if (2 * o.trim >= Math.min(width, height))
          throw Error('Crop too large.');
        p.setCropBox(
          x + o.trim,
          y + o.trim,
          width - 2 * o.trim,
          height - 2 * o.trim,
        );
      }
      if (o.separate) {
        out.addPage(p);
        await write(out, 'page-' + ++index);
        out = await PDFDocument.create();
      } else out.addPage(p);
    }
  }
  if (out.getPageCount()) await write(out, 'document');
}
export async function count(file) {
  const doc = await load(file);
  return {
    count: doc.getPageCount(),
    keys: doc
      .getForm()
      .getFields()
      .filter((f) => f instanceof PDFTextField)
      .map((f) => f.getName())
      .slice(0, 50),
  };
}
