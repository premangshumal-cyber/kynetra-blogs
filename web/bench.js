import { inspect } from './pixels.js';
const $ = (id) => document.getElementById(id);
const put = (tag, parent, txt) => {
  const el = document.createElement(tag);
  parent.append(el);
  if (txt) el.textContent = txt;
  return el;
};
export function start(tool) {
  const pdf = [
    'images-pdf',
    'merge',
    'extract',
    'pdf-images',
    'compress',
    'mark',
  ].includes(tool);
  const onlyPDF = pdf && !['images-pdf', 'merge'].includes(tool),
    crop = tool === 'crop',
    join = tool === 'join',
    split = tool === 'split',
    background = tool === 'background',
    single = onlyPDF || crop || split || background;
  const fields = [], edits = [];
  function field(id, label, value = '', attrs = '') {
    const sel = Array.isArray(value);
    const advanced = ['rotation','flipX','flipY','shape','border','ink','contrast','saturation','blur','clear','fill'].includes(id);
    (advanced ? edits : fields).push(
      `<label>${label}${sel ? '<select id="' + id + '">' + value.map((v) => '<option>' + v + '</option>').join('') + '</select>' : '<input id="' + id + '" ' + attrs + ' value="' + value + '">'}</label>`,
    );
  }
  const num = (id, label, value = '', min = 1, max = 8192) =>
    field(
      id,
      label,
      value,
      `type="number" min="${min}" max="${max}" step="any" ${value !== '' ? 'required' : ''}`,
    );
  const check = (id, label) => field(id, label, '', 'type="checkbox"');
  if (!pdf) {
    if (!join && !split && !background) {
      const pass = tool === 'passport';
      field(
        'unit',
        'Dimensions',
        pass ? ['mm', 'px', 'cm', 'in', '%'] : ['px', '%', 'cm', 'mm', 'in'],
      );
      num('width', 'Width', pass ? 35 : '', 0.01, 10000);
      num('height', 'Height', pass ? 45 : '', 0.01, 10000);
      field(
        'fit',
        'Keep proportions',
        pass ? ['Cover', 'Contain'] : ['Contain', 'Cover'],
      );
      field('rotation', 'Rotate clockwise', ['0', '90', '180', '270']);
      check('flipX', 'Mirror horizontally');
      check('flipY', 'Flip vertically');
      field('shape', 'Shape', ['Rectangle', 'Circle']);
      num('border', 'Border (px)', 0, 0, 200);
      field('ink', 'Border and text colour', '#222222', 'type="color"');
      field('caption', 'Name, date or watermark', '', 'maxlength="100"');
      num('contrast', 'Contrast (%)', 100, 0, 200);
      num('saturation', 'Saturation (%)', 100, 0, 200);
      num('blur', 'Blur (px)', 0, 0, 20);
    }
    if (background) {
      field('background', 'Source background colour (or tap preview)', '#ffffff', 'type="color"');
      num('tolerance', 'Colour tolerance (%)', 12, 0, 100);
    }
    if (join) field('direction', 'Layout', ['Vertical', 'Horizontal']);
    if (split) {
      num('rows', 'Rows', 2, 1, 36);
      num('cols', 'Columns', 2, 1, 36);
    }
    field('fill', 'Background', '#ffffff', 'type="color"');
    check('clear', 'Transparent background (PNG / WebP)');
    field(
      'format',
      'Save as',
      crop || background ? ['png', 'jpeg', 'webp'] : ['jpeg', 'png', 'webp'],
    );
    num(
      'dpi',
      'DPI (metadata for JPEG only)',
      tool === 'passport' ? 300 : '',
      1,
      2400,
    );
  } else {
    if (!onlyPDF) {
      field('paper', 'Image pages', ['A4', 'Letter']);
      field('orientation', 'Orientation', ['Portrait', 'Landscape']);
      num('margin', 'Image margins (pt)', 24, 0, 200);
    }
    if (['merge', 'extract'].includes(tool))
      num('trim', 'Crop PDF edges (pt). Hidden content remains.', 0, 0, 300);
    if (tool === 'extract')
      check('separate', 'Save each selected page separately');
    if (tool === 'compress')
      check(
        'raster',
        'Convert to page images instead. This removes searchable text, links, forms and accessibility tags; quality may be reduced toward the file-size ceiling.',
      );
    if (['compress', 'pdf-images'].includes(tool))
      num('scale', 'Image scale (1 = 72 dpi)', 1.5, 0.5, 4);
    if (tool === 'mark') {
      field('formKey', 'PDF text field name (optional)', '', 'maxlength="120"');
      field('formValue', 'Field value', '', 'maxlength="400"');
      check('number', 'Add page numbers');
      field('caption', 'Text or watermark (Latin)', '', 'maxlength="120"');
      num('font', 'Text size (pt)', 18, 6, 96);
      num('opacity', 'Text opacity (%)', 70, 5, 100);
      field(
        'stamp',
        'Add picture or visual signature (not digitally signed)',
        '',
        'type="file" accept="image/jpeg,image/png,image/webp"',
      );
      num('left', 'From left (%)', 10, 0, 75);
      num('bottom', 'From bottom (%)', 10, 0, 85);
    }
  }
  if (!pdf || ['compress', 'pdf-images'].includes(tool))
    num('quality', 'Lossy quality (%)', 88, 5, 100);
  if (!pdf || tool === 'compress') {
    field('preset', 'Size ceiling', [
      'Custom',
      '20 KB',
      '50 KB',
      '100 KB',
      '200 KB',
      '500 KB',
      '1 MB',
      '2 MB',
    ]);
    num('min', 'Minimum KB', '', 0, 50000);
    num('max', 'Maximum KB', '', 0.001, 50000);
  }
  $('bench').innerHTML =
    `<p>Files stay on this device. Up to ${single ? '1 file' : '10 files'}, 24 MB total. Images up to 12 MP.${pdf ? ' Use simple, unlocked PDFs up to 80 pages. Editing can invalidate signatures, forms or links. Check the download before submitting.' : ' Export removes source metadata. Enlarging cannot recover detail.'}</p>
 <fieldset id="controls"><label class="drop">Choose or drop ${onlyPDF ? 'a PDF' : tool === 'merge' ? 'PDFs or images' : 'JPEG, PNG or WebP'}<input id="pick" type="file" ${single ? '' : 'multiple'} accept="${onlyPDF ? 'application/pdf' : 'image/jpeg,image/png,image/webp' + (tool === 'merge' ? ',application/pdf' : '')}"></label>
 <div id="files"></div><canvas id="preview" aria-label="Selected image preview" hidden></canvas><output id="sample"></output>
 ${crop ? '<p>Drag to draw a crop or move inside it. Drag the lower right corner to resize. You can also enter coordinates.</p><div class="kx-fields"><label>Ratio<select id="ratio"><option>Free</option><option>1:1</option><option>4:3</option><option>3:2</option><option>16:9</option></select></label>' + ['X', 'Y', 'Crop width', 'Crop height'].map((v, i) => '<label>' + v + '<input type="number" id="coord' + i + '" min="0"></label>').join('') + '</div>' : ''}
 ${background ? '<p>For plain backgrounds only; maximum 6 megapixels (resize larger images first). Tap the image to sample its colour, adjust tolerance and choose transparent or a replacement colour. Review edges before use.</p>' : ''}
 ${!pdf && !join && !split && !background ? '<p>Leave one dimension blank to keep the aspect ratio. With both set, Contain adds space and Cover crops to fit. Check the dimensions in your exam notice.</p>' : ''}
 <div class="kx-fields">${fields.join('')}</div>
 ${!pdf || tool === 'compress' ? '<p>1 KB = 1,000 bytes. If the result exceeds the limit, try smaller dimensions. Quality applies to lossy formats only.</p>' : ''}
 ${edits.length ? '<details><summary>Shape, rotation, colour and background</summary><div class="kx-fields">'+edits.join('')+'</div></details>' : ''}
 ${!pdf && !join && !split && !background ? '<details><summary>My reusable size settings</summary><p>Save dimensions and quality on this browser only. No files, captions or personal document data are saved.</p><div class="kx-fields"><label>Saved settings<select id="saved-preset"><option value="">Choose a saved preset</option></select></label><label>Preset name<input maxlength="40" id="preset-name" autocomplete="off"></label></div><button id="load-preset">Load settings</button><button id="save-preset">Save settings</button><button id="delete-preset">Delete selected</button></details>' : ''}
 <button id="go" class="primary">Process files</button><button id="clearAll">Clear</button></fieldset>
 <button id="cancel" hidden>Cancel</button><progress hidden id="progress" aria-label="File processing progress"></progress><p role="status" id="msg"></p><div id="results"></div>`;
  if (background) $('clear').checked = true;
  let files = [],
    urls = [],
    results = [],
    job,
    version = 0,
    im,
    rect,
    drag;
  const msg = (t) => ($('msg').textContent = t);
  const settingKeys = ['unit','width','height','fit','format','dpi','quality','min','max','rotation','shape','fill','clear','flipX','flipY','border','ink','contrast','saturation','blur'];
  if ($('saved-preset')) {
    const storageKey = 'kx-size-presets-v1';
    let saved = [];
    try { const raw=JSON.parse(localStorage.getItem(storageKey)||'[]'); if(Array.isArray(raw))saved=raw.filter(r=>r && typeof r.name==='string' && r.name.length<=40 && r.settings && typeof r.settings==='object').slice(0,20); } catch {}
    function refresh() { const select=$('saved-preset');select.replaceChildren(new Option('Choose a saved preset',''));saved.forEach((r,i)=>select.add(new Option(r.name,String(i)))); }
    function persist(next) { try {localStorage.setItem(storageKey,JSON.stringify(next));saved=next;refresh();return true;}catch{msg('This browser does not allow saved settings.');return false;} }
    refresh();
    $('save-preset').onclick=()=>{const name=$('preset-name').value.trim();if(!name){msg('Enter a preset name.');return;}const settings={};for(const key of settingKeys){const node=$(key);if(node){if(!node.checkValidity()){msg('Check the size settings first.');return;} settings[key]=node.type==='checkbox'?node.checked:node.value;}} const next=saved.filter(r=>r.name!==name);if(next.length>=20){msg('Delete an earlier preset before saving more.');return;}next.push({name,settings});if(persist(next)){ $('saved-preset').value=String(saved.length-1);msg('Settings saved on this browser.');}};
    $('load-preset').onclick=()=>{if($('saved-preset').value==='')return;const preset=saved[Number($('saved-preset').value)];if(!preset)return;reset();for(const key of settingKeys){const node=$(key), value=preset.settings[key];if(node&&typeof value===(node.type==='checkbox'?'boolean':'string')){if(node.type==='checkbox')node.checked=value;else if(node.tagName!=='SELECT'||[...node.options].some(o=>o.value===value))node.value=value;}}$('preset').value='Custom'; msg('Saved settings loaded.');};
    $('delete-preset').onclick=()=>{if($('saved-preset').value==='')return;const index=Number($('saved-preset').value);if(persist(saved.filter((_,i)=>i!==index)))msg('Saved settings deleted.');};
  }
  function reset() {
    $('sample').textContent = '';

    version++;
    job?.();
    job = null;
    for (const u of urls) URL.revokeObjectURL(u);
    urls = [];
    results = [];
    $('results').replaceChildren();
    msg('');
    $('controls').disabled = false;
    $('cancel').hidden = $('progress').hidden = true;
  }
  function busy() {
    $('controls').disabled = true;
    $('progress').hidden = $('cancel').hidden = false;
    $('progress').removeAttribute('value');
  }
  function url(b) {
    const u = URL.createObjectURL(b);
    urls.push(u);
    return u;
  }
  const canvas = $('preview'),
    g = canvas.getContext('2d');
  function paint() {
    if (!im) return;
    const s = canvas.width / im.width;
    g.drawImage(im, 0, 0, canvas.width, canvas.height);
    if (crop) {
      const [x, y, w, h] = rect.map((v) => v * s);
      g.fillStyle = 'rgba(0,0,0,.55)';
      g.beginPath();
      g.rect(0, 0, canvas.width, canvas.height);
      g.rect(x, y, w, h);
      g.fill('evenodd');
      g.strokeStyle = getComputedStyle($('go')).backgroundColor;
      g.lineWidth = 3;
      g.strokeRect(x, y, w, h);
      g.fillStyle = g.strokeStyle;
      g.fillRect(x + w - 8, y + h - 8, 16, 16);
      rect.forEach((v, i) => ($('coord' + i).value = v));
    }
  }
  function constrain(x, y, w, h) {
    x = Math.min(im.width - 1, Math.max(0, x));
    y = Math.min(im.height - 1, Math.max(0, y));
    w = Math.max(1, Math.min(w, im.width - x));
    h = Math.max(1, Math.min(h, im.height - y));
    const [a, b] = $('ratio').value.split(':').map(Number);
    if (b) {
      w = Math.min(w, (h * a) / b);
      h = (w * b) / a;
    }
    rect = [x, y, Math.max(1, Math.round(w)), Math.max(1, Math.round(h))];
    paint();
  }
  function point(e) {
    const r = canvas.getBoundingClientRect();
    return [
      Math.round(((e.clientX - r.left) * im.width) / r.width),
      Math.round(((e.clientY - r.top) * im.height) / r.height),
    ];
  }
  if (crop) {
    canvas.onpointerdown = (e) => {
      reset();
      canvas.setPointerCapture(e.pointerId);
      const [a, b] = point(e),
        [x, y, w, h] = rect;
      const edge =
        Math.hypot(a - x - w, b - y - h) < (24 * im.width) / canvas.clientWidth;
      drag = {
        a,
        b,
        x,
        y,
        w,
        h,
        edge,
        move: !edge && a > x && a < x + w && b > y && b < y + h,
      };
    };
    canvas.onpointermove = (e) => {
      if (!drag) return;
      const [u, v] = point(e),
        { a, b, x, y, w, h, edge, move } = drag;
      if (move)
        constrain(
          Math.min(im.width - w, x + u - a),
          Math.min(im.height - h, y + v - b),
          w,
          h,
        );
      else if (edge) constrain(x, y, u - x, v - y);
      else
        constrain(
          Math.min(u, a),
          Math.min(v, b),
          Math.abs(u - a),
          Math.abs(v - b),
        );
    };
    canvas.onlostpointercapture = () => (drag = null);
  }
  canvas.onclick = (e) => {
    if (im && !crop) {
      const [x, y] = point(e).map((n) =>
        Math.floor((n * canvas.width) / im.width),
      );
      const sampled = '#' + [...g.getImageData(Math.min(canvas.width-1,Math.max(0,x)), Math.min(canvas.height-1,Math.max(0,y)), 1, 1).data]
          .slice(0, 3)
          .map((v) => v.toString(16).padStart(2, '0'))
          .join('');
      if (background) { reset(); $('background').value = sampled; }
      $('sample').textContent = 'Sample colour ' + sampled;
    }
  };
  function list() {
    $('files').replaceChildren();
    files.forEach((f, i) => {
      const row = put('div', $('files'));
      row.className = 'row';
      put(
        'p',
        row,
        f.file.name +
          ' · ' +
          f.file.size +
          ' bytes · ' +
          (f.dim?.join(' × ') || f.count + ' pages') + (f.kind==='image' ? (f.dpi ? ' · source density '+f.dpi.join(' × ')+' DPI' : ' · source DPI not reported') : ''),
      );
      function btn(label, fn) {
        const control=put('button',row,label);control.setAttribute('aria-label',label+' '+f.file.name);control.onclick = () => {
          reset();
          fn();
          list();
        };
      }
      if (i)
        btn(
          'Move up',
          () => ([files[i], files[i - 1]] = [files[i - 1], files[i]]),
        );
      if (i < files.length - 1)
        btn(
          'Move down',
          () => ([files[i], files[i + 1]] = [files[i + 1], files[i]]),
        );
      btn('Remove', () => {
        files.splice(i, 1);
        f.im?.close();
      });
      if (f.kind === 'pdf') {
        if (tool === 'mark' && f.keys.length)
          put('p', row, 'Text fields: ' + f.keys.join(', '));
        const show = put('button', row, 'Preview page');
        const page = put('input', put('label', row, 'Preview page number'));
        page.type = 'number';
        page.min = '1';
        page.max = f.count;
        page.value = '1';
        show.onclick = () =>
          task(async (v) => {
            if (!page.reportValidity()) return;
            const { render } = await import('/render.js');
            await render(f.file, [+page.value], 1, 85, (b) => {
              if (v !== version) return;
              row.querySelector('img')?.remove();
              const img = put('img', row);
              img.style.maxHeight = '420px';
              img.src = url(b);
              img.alt = 'Source page ' + page.value;
            });
          });
      }
      if (f.kind === 'pdf' && tool !== 'compress') {
        const input = put(
          'input',
          put(
            'label',
            row,
            tool === 'mark'
              ? 'Pages to mark (blank = all)'
              : 'Pages in output order (blank = all)',
          ),
        );
        input.placeholder = 'e.g. 3,1-2';
        input.value = f.pages;
        input.oninput = () => (f.pages = input.value);
        if (['extract', 'merge'].includes(tool))
          btn('Rotate ' + f.turn + '°', () => (f.turn = (f.turn + 90) % 360));
      }
    });
    im = files[0]?.im;
    canvas.hidden = !im;
    if (im) {
      const s = Math.min(1, 900 / im.width, 900 / im.height);
      canvas.width = Math.max(1, Math.round(im.width * s));
      canvas.height = Math.max(1, Math.round(im.height * s));
      rect = [0, 0, im.width, im.height];
      paint();
    }
    $('go').disabled = !files.length;
  }
  function worker(fs, o, emit) {
    return new Promise((resolve, reject) => {
      const w = new Worker('/job.js', { type: 'module' });
      const timeout = setTimeout(
        () => end(Error('Processing limit reached. Try a smaller file.')),
        45000,
      );
      function end(err, val) {
        clearTimeout(timeout);
        w.terminate();
        job = null;
        err ? reject(err) : resolve(val);
      }
      job = () => end(Error('Cancelled'));
      w.onerror = () => end(Error('Could not process this file.'));
      w.onmessage = ({ data: d }) => {
        try {
          if (d.result) emit(...d.result);
          else end(d.error ? Error(d.error) : null, d.done);
        } catch (e) {
          end(e);
        }
      };
      w.postMessage({ files: fs, o });
    });
  }
  async function task(fn) {
    reset();
    busy();
    const v = version;
    try {
      await fn(v);
    } catch (e) {
      if (v === version) {
        reset();
        msg(e.message || 'Check your file and retry.');
      }
    } finally {
      if (v === version) {
        $('controls').disabled = false;
        $('cancel').hidden = $('progress').hidden = true;
      }
    }
  }
  function choose(input) {
    const incoming = [...input];
    $('pick').value = '';
    if (!incoming.length) return;
    task(async (v) => {
      if (incoming.length + (single ? 0 : files.length) > (single ? 1 : 10))
        throw Error('Too many files.');
      let bytes = single ? 0 : files.reduce((s, f) => s + f.file.size, 0),
        pixels = single
          ? 0
          : files.reduce(
              (s, f) => s + (f.im ? f.im.width * f.im.height : 0),
              0,
            );
      for (const file of incoming) {
        if ((bytes += file.size) > 24000000)
          throw Error('Limit batch to 24 MB.');
        const meta = await inspect(file,true), kind = typeof meta==='string'?meta:meta.kind,
          f = { file, kind, turn: 0, pages: '' };
        if (v !== version) return;
        if (kind === 'pdf') {
          if (!pdf || tool === 'images-pdf') throw Error('Choose an image.');
          const info = await worker([f], { count: true });
          f.count = info.count;
          f.keys = info.keys;
        } else {
          if (onlyPDF) throw Error('Choose a PDF.');
          if(background&&meta.width*meta.height>6000000)throw Error('Background editing supports up to 6 megapixels. Resize first.');
          f.im = await createImageBitmap(file);
          f.dim = [f.im.width, f.im.height];
          f.dpi = meta.dpi;
          if ((pixels += f.im.width * f.im.height) > 18000000) {
            f.im.close();
            throw Error('Batch exceeds 18 megapixels.');
          }
        }
        if (v !== version) {
          f.im?.close();
          return;
        }
        if (single) {
          files[0]?.im?.close();
          files = [];
        }
        files.push(f);
        list();
      }
      msg('Ready to process.');
    });
  }
  $('pick').onchange = (e) => choose(e.target.files);
  const drop = document.querySelector('.drop');
  drop.ondragover = (e) => e.preventDefault();
  drop.ondrop = (e) => {
    e.preventDefault();
    if (!$('controls').disabled) choose(e.dataTransfer.files);
  };
  $('controls').oninput = (e) => {
    if (['saved-preset','preset-name'].includes(e.target.id)) return;
    reset();
    if (e.target.id === 'max') $('preset').value='Custom';
    if (e.target.id === 'preset')
      $('max').value =
        parseInt(e.target.value) * (e.target.value.includes('MB') ? 1000 : 1) ||
        '';
    if (crop && im && /^(ratio|coord)/.test(e.target.id))
      constrain(...rect.map((n, i) => +$('coord' + i).value));
  };
  $('cancel').onclick = () => {
    reset();
    msg('Cancelled.');
  };
  $('clearAll').onclick = () => {
    reset();
    files.forEach((f) => f.im?.close());
    files = [];
    list();
    canvas.width = 1;
    canvas.height = 1;
    for (const key of ['stamp', 'caption', 'formKey', 'formValue'])
      if ($(key)) $(key).value = '';
  };
  $('go').onclick = () => {
    const invalid = [...document.querySelectorAll('.kx-fields input,.kx-fields select')].find(el=>!el.checkValidity());
    if(invalid){const details=invalid.closest('details');if(details)details.open=true;msg('Check highlighted settings.');invalid.reportValidity();invalid.focus();return;}
    return task(async (v) => {
      const o = { tool, pdf, rect: crop ? rect : null };
      for (const el of document.querySelectorAll(
        '.kx-fields input,.kx-fields select',
      )) {
        o[el.id] =
          el.type === 'checkbox'
            ? el.checked
            : el.type === 'file'
              ? el.files[0]
              : el.type === 'number' || el.id === 'rotation'
                ? +el.value
                : el.value;
      }
      for (const k of ['rows', 'cols', 'dpi'])
        if (o[k] && !Number.isInteger(o[k]))
          throw Error('Use whole numbers for DPI and tile counts.');
      if (
        o.stamp &&
        (files[0].file.size + o.stamp.size > 24000000 ||
          (await inspect(o.stamp)) !== 'image')
      )
        throw Error('Use a signature image.');
      if (tool === 'mark' && !o.stamp && !o.formKey && !o.caption && !o.number)
        throw Error('Select a mark or fill a field first.');
      if (o.tool === 'mark' && o.formKey && o.formValue.length > 400)
        throw Error('Use a shorter value.');
      if (o.max && o.min > o.max) throw Error('Minimum exceeds maximum.');
      if (join && files.length < 2)
        throw Error('Choose at least two pictures.');
      if (v !== version) return;
      let bytes = 0;
      const emit = (name, b, note) => {
        if (v !== version) throw Error('Cancelled');
        if (!b.size || (bytes += b.size) > 64000000)
          throw Error('Reduce output below 64 MB.');
        results.push([name, b]);
        const row = put('div', $('results'));
        row.className = 'row';
        const outside =
          (o.max && b.size > 1000 * o.max) || (o.min && b.size < 1000 * o.min);
        put(
          'b',
          row,
          note +
            ' · ' +
            b.size +
            ' bytes (' +
            (b.size / 1000).toFixed(2) +
            ' KB)' +
            (outside
              ? ' · Outside target'
              : o.max || o.min
                ? ' · Within target'
                : ''),
        );
        const link = put('a', row, 'Download ' + name);
        link.href = url(b);
        link.download = name;
        link.className = 'save';
        if (name.endsWith('.pdf')) {
          const preview = put('button', row, 'Preview first page');
          preview.onclick = async () => {
            preview.disabled = true;
            try {
              const { render } = await import('/render.js');
              if (v !== version) return;
              await render(b, [1], 1, 85, (image) => {
                if (v !== version) return;
                const pic = put('img', row);
                pic.style.maxHeight = '420px';
                pic.src = url(image);
                pic.alt = 'First page of output';
              });
            } catch {
              if (v === version)
                msg('Preview unavailable. Check your download.');
            }
          };
        }
        if (name.match(/jpg|png|webp/) && results.length <= 3) {
          const pic = put('img', row);
          pic.src = link.href;
          pic.alt = 'Output preview';
        }
        msg(results.length + (results.length === 1 ? ' file processed' : ' files processed'));
      };
      const fs = files.map(({ im, ...rest }) => rest);
      if (o.raster || tool === 'pdf-images' || !window.OffscreenCanvas)
        await (await import('/job.js')).run(fs, o, emit);
      else await worker(fs, o, emit);
      if (v !== version) return;
      if (results.length > 1) {
        const blob = await (await import('/pack.js')).pack(results);
        if (v !== version) return;
        const a = put('a', $('results'), 'Download all as ZIP');
        a.href = url(blob);
        a.download = 'kynetra.zip';
        a.className = 'save';
      }
    });
  };
  window.addEventListener('pagehide', reset);
  list();
}
