import { inspect, encode } from './pixels.js';
import { PDFDocument } from 'pdf-lib';
import { openDocument, pageCanvas } from '/render.js';
export function normalizedRect(x, y, w, h) {
  if (
    ![x, y, w, h].every(Number.isFinite) ||
    x < 0 ||
    y < 0 ||
    w <= 0 ||
    h <= 0 ||
    x + w > 100.000001 ||
    y + h > 100.000001
  )
    throw Error('Use a positive rectangle within the page (0–100%).');
  return [
    x / 100,
    y / 100,
    Math.min(w, 100 - x) / 100,
    Math.min(h, 100 - y) / 100,
  ];
}
export function applyMasks(canvas, masks) {
  const g = canvas.getContext('2d');
  g.save();
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  g.fillStyle = '#000000';
  for (const [x, y, w, h] of masks) {
    const l = Math.floor(x * canvas.width),
      t = Math.floor(y * canvas.height),
      r = Math.ceil((x + w) * canvas.width),
      b = Math.ceil((y + h) * canvas.height);
    // Cover touched pixels entirely with opaque black before serialisation.
    g.fillRect(l, t, r - l, b - t);
  }
  g.restore();
}
export async function rasterRedact(
  doc,
  masks,
  progress = () => {},
  check = () => {},
) {
  if (!doc.numPages || doc.numPages > 20 || !masks.size)
    throw Error('Choose 1–20 pages and at least one area.');
  const out = await PDFDocument.create();
  let total = 0;
  for (let n = 1; n <= doc.numPages; n++) {
    check();
    const { canvas, width, height } = await pageCanvas(doc, n, 2);
    check();
    applyMasks(canvas, masks.get(n) || []);
    const b = await encode(canvas, 'image/png');
    check();
    total += b.size;
    if (total > 58000000)
      throw Error(
        'Output exceeds safe local limit. Split the file and redact in smaller parts.',
      );
    const im = await out.embedPng(await b.arrayBuffer());
    out.addPage([width, height]).drawImage(im, { x: 0, y: 0, width, height });
    canvas.width = 1;
    canvas.height = 1;
    progress(n, doc.numPages);
  }
  check();
  const bytes = await out.save({ useObjectStreams: true });
  if (bytes.length > 64000000)
    throw Error('Output exceeds 64 MB. Split the file first.');
  return new Blob([bytes], { type: 'application/pdf' });
}
export function start() {
  const el = document.getElementById('bench');
  el.innerHTML = `<p><strong>Permanent area removal:</strong> each page is rendered to pixels, selected areas are painted opaque black, and a brand-new PDF is created from the resulting page images. This discards original text, annotations, links, forms, metadata, accessibility tags and signatures. Keep your original. Review every page and the final download carefully.</p>
  <label class="drop">Choose a PDF (up to 20 pages and 24 MB)<input id="red-file" type="file" accept="application/pdf"></label>
  <div id="red-work" hidden><p id="red-page" role="status"></p><button id="red-prev">Previous page</button><button id="red-next">Next page</button><canvas id="red-canvas" aria-label="Page preview with redaction boxes"></canvas><p>Drag a box on the preview or enter an area as percentages of page width and height from the upper-left corner.</p><div class="kx-fields">${[
    ['x', 'Left'],
    ['y', 'Top'],
    ['w', 'Width'],
    ['h', 'Height'],
  ]
    .map(
      ([k, v]) =>
        `<label>${v} (%)<input id="red-${k}" type="number" min="0" max="100" step="0.1" value="${k === 'w' || k === 'h' ? 20 : 10}"></label>`,
    )
    .join(
      '',
    )}</div><button id="red-add">Add redaction area</button><ol id="red-areas"></ol><label><input id="red-confirm" type="checkbox"> I have checked every page and accept the loss of searchable text and other document features.</label><button id="red-go" class="primary" disabled>Create redacted PDF</button><button id="red-cancel" hidden>Cancel export</button></div><progress id="red-progress" aria-label="Redaction export progress" hidden></progress><p id="red-status" role="status"></p><div id="red-output"></div>`;
  const $ = (id) => document.getElementById('red-' + id);
  const canvas = $('canvas'),
    g = canvas.getContext('2d');
  let task,
    doc,
    page = 1,
    source,
    drag,
    generation = 0,
    exporting = false,
    output;
  const masks = new Map();
  const status = (t) => {
    $('status').textContent = t;
  };
  const invalidate = () => {
    if (output) URL.revokeObjectURL(output);
    output = null;
    $('output').replaceChildren();
    $('confirm').checked = false;
    $('go').disabled = true;
  };
  function controls() {
    $('prev').disabled = exporting || page <= 1;
    $('next').disabled = exporting || page >= doc.numPages;
    $('go').disabled = exporting || !masks.size || !$('confirm').checked;
    $('add').disabled = exporting;
    $('cancel').hidden = !exporting;
  }
  function paint() {
    if (!source) return;
    g.drawImage(source, 0, 0, canvas.width, canvas.height);
    applyMasks(canvas, masks.get(page) || []);
    if (drag?.end) {
      const [a, b] = drag.start,
        [c, d] = drag.end;
      g.strokeStyle = '#ffbc00';
      g.lineWidth = 3;
      g.strokeRect(
        Math.min(a, c),
        Math.min(b, d),
        Math.abs(a - c),
        Math.abs(b - d),
      );
    }
  }
  function list() {
    $('areas').replaceChildren();
    for (const [n, rects] of [...masks].sort((a, b) => a[0] - b[0]))
      for (const [i, r] of rects.entries()) {
        const li = document.createElement('li');
        li.textContent = `Page ${n}: ${r.map((v) => (v * 100).toFixed(1)).join(', ')}% `;
        const button = document.createElement('button');
        button.textContent = 'Remove area';
        button.setAttribute(
          'aria-label',
          `Remove redaction area ${i + 1} on page ${n}`,
        );
        button.disabled = exporting;
        button.onclick = () => {
          invalidate();
          rects.splice(i, 1);
          if (!rects.length) masks.delete(n);
          list();
          paint();
          controls();
        };
        li.append(button);
        $('areas').append(li);
      }
  }
  async function preview() {
    const v = ++generation,
      n = page;
    if (source) {
      source.width = 1;
      source.height = 1;
      source = null;
    }
    canvas.hidden = true;
    $('work').inert = true;
    try {
      const r = await pageCanvas(doc, n, 1);
      if (v !== generation) return;
      source = r.canvas;
      const s = Math.min(1, 900 / source.width, 900 / source.height);
      canvas.width = Math.max(1, Math.round(source.width * s));
      canvas.height = Math.max(1, Math.round(source.height * s));
      canvas.hidden = false;
      paint();
      $('page').textContent = `Page ${n} of ${doc.numPages}`;
      controls();
    } catch (e) {
      if (v === generation) status(e.message);
    } finally {
      if (v === generation) $('work').inert = false;
    }
  }
  function add(r) {
    invalidate();
    masks.set(page, [...(masks.get(page) || []), r]);
    list();
    paint();
    controls();
    status('Area added. Review the page.');
  }
  $('file').onchange = async () => {
    const file = $('file').files[0];
    $('file').value = '';
    if (!file) return;
    const v = ++generation;
    exporting = false;
    invalidate();
    masks.clear();
    $('work').hidden = true;
    $('progress').hidden = true;
    status('Opening PDF…');
    try {
      await task?.destroy();
      if ((await inspect(file)) !== 'pdf') throw Error('Choose a PDF.');
      const { count } = await import('/documents.js');
      const meta = await count(file);
      if (meta.count > 20) throw Error('Choose a PDF with up to 20 pages.');
      if (v !== generation) return;
      task = openDocument(new Uint8Array(await file.arrayBuffer()));
      doc = await task.promise;
      if (v !== generation) return;
      page = 1;
      list();
      $('work').hidden = false;
      status('Ready.');
      await preview();
    } catch (e) {
      if (v === generation) status(e.message || 'Could not open PDF.');
    }
  };
  $('prev').onclick = () => {
    if (page > 1) {
      page--;
      preview();
    }
  };
  $('next').onclick = () => {
    if (page < doc.numPages) {
      page++;
      preview();
    }
  };
  $('add').onclick = () => {
    try {
      add(normalizedRect(...['x', 'y', 'w', 'h'].map((k) => +$(k).value)));
    } catch (e) {
      status(e.message);
    }
  };
  const point = (e) => {
    const r = canvas.getBoundingClientRect();
    return [
      Math.max(
        0,
        Math.min(canvas.width, ((e.clientX - r.left) / r.width) * canvas.width),
      ),
      Math.max(
        0,
        Math.min(
          canvas.height,
          ((e.clientY - r.top) / r.height) * canvas.height,
        ),
      ),
    ];
  };
  canvas.onpointerdown = (e) => {
    if (exporting || !source) return;
    drag = { start: point(e) };
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (drag) {
      drag.end = point(e);
      paint();
    }
  };
  canvas.onpointercancel = () => {
    drag = null;
    paint();
  };
  canvas.onpointerup = (e) => {
    if (!drag) return;
    const [a, b] = drag.start,
      [c, d] = point(e);
    drag = null;
    try {
      add(
        normalizedRect(
          (Math.min(a, c) / canvas.width) * 100,
          (Math.min(b, d) / canvas.height) * 100,
          (Math.abs(c - a) / canvas.width) * 100,
          (Math.abs(d - b) / canvas.height) * 100,
        ),
      );
    } catch (e) {
      status(e.message);
      paint();
    }
  };
  $('confirm').onchange = controls;
  $('cancel').onclick = () => {
    generation++;
    exporting = false;
    $('progress').hidden = true;
    controls();
    list();
    status('Export cancelled.');
  };
  $('go').onclick = async () => {
    if (exporting || !masks.size || !$('confirm').checked) return;
    const v = ++generation;
    exporting = true;
    controls();
    list();
    $('progress').hidden = false;
    $('progress').max = doc.numPages;
    $('progress').value = 0;
    status('Creating a new image-only PDF…');
    try {
      const check = () => {
        if (v !== generation) throw Error('Cancelled');
      };
      const blob = await rasterRedact(
        doc,
        new Map([...masks].map(([n, r]) => [n, r.map((x) => [...x])])),
        (n) => {
          $('progress').value = n;
        },
        check,
      );
      check();
      if (output) URL.revokeObjectURL(output);
      output = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = output;
      a.download = 'redacted.pdf';
      a.className = 'save';
      a.textContent = `Download redacted PDF (${(blob.size / 1000).toFixed(1)} KB)`;
      $('output').replaceChildren(a);
      status('Created. Check the exported PDF before sharing.');
    } catch (e) {
      if (v === generation) status(e.message);
    } finally {
      if (v === generation) {
        exporting = false;
        $('progress').hidden = true;
        controls();
        list();
      }
    }
  };
  window.addEventListener('pagehide', () => {
    generation++;
    task?.destroy();
    if (output) URL.revokeObjectURL(output);
  });
}
