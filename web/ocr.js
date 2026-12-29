import { inspect, surface, encode } from './pixels.js';

export function start() {
  const root = document.querySelector('#bench');
  root.innerHTML = `<p>Read printed English text from a JPEG, PNG or static WebP. Text is recognised on this device, without uploading your document. The first run downloads the local OCR engine and English model (about 7 MB). Handwriting and other languages are not supported reliably; always review the result.</p>
  <fieldset id="ocr-controls"><label class="drop">Choose or drop an image<input id="ocr-pick" type="file" accept="image/jpeg,image/png,image/webp"></label>
  <img id="ocr-preview" alt="Selected image" hidden><p id="ocr-size"></p>
  <button id="ocr-go" class="primary" disabled>Recognise text</button><button id="ocr-clear">Clear</button></fieldset>
  <button id="ocr-cancel" hidden>Cancel</button><label id="ocr-progress-label" hidden>Recognition progress<progress id="ocr-progress" max="1"></progress></label>
  <p role="status" id="ocr-status" aria-live="polite"></p>
  <section id="ocr-results" hidden><label for="ocr-text">Recognised text (editable)</label><textarea id="ocr-text" rows="10" spellcheck="false" autocomplete="off" style="box-sizing:border-box;width:100%;font:inherit;color:var(--ink);background:var(--surface);border:1px solid var(--line);border-radius:9px;padding:12px;resize:vertical"></textarea>
  <button class="primary" id="ocr-download">Download text (.txt)</button><button id="ocr-copy">Copy text</button></section>`;
  const $ = id => document.getElementById('ocr-' + id);
  const notify = t => $('status').textContent = t;
  let image, previewURL, outputURL, worker, timer, version = 0;
  function stop() {
    ++version;
    clearTimeout(timer);
    worker?.terminate();
    worker = null;
    $('controls').disabled = false;
    $('progress-label').hidden = $('cancel').hidden = true;
    $('go').disabled = !image;
  }
  function eraseResult() {
    $('text').value = '';
    $('results').hidden = true;
    if (outputURL) URL.revokeObjectURL(outputURL);
    outputURL = null;
  }
  function eraseInput() {
    image = null;
    if (previewURL) URL.revokeObjectURL(previewURL);
    previewURL = null;
    $('preview').removeAttribute('src');
    $('preview').hidden = true;
    $('size').textContent = '';
    $('go').disabled = true;
    $('pick').value = '';
  }
  async function choose(incoming) {
    if (!incoming.length) return;
    stop();
    eraseResult();
    eraseInput();
    const v = version;
    try {
      if (incoming.length !== 1) throw Error('Choose one image at a time.');
      const f = incoming[0];
      if ((await inspect(f)) !== 'image') throw Error('Choose a JPEG, PNG or static WebP image.');
      const im = await createImageBitmap(f);
      try {
        if (v !== version) return;
        // Decode only after signature and pixel limits are validated. White-fill transparent pixels.
        const ratio = Math.min(1, Math.sqrt(4000000 / (im.width * im.height)), 3000 / Math.max(im.width, im.height));
        const c = surface(Math.max(1, Math.floor(im.width * ratio)), Math.max(1, Math.floor(im.height * ratio)));
        const g = c.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
        g.drawImage(im, 0, 0, c.width, c.height);
        const blob = await encode(c, 'image/jpeg', .95);
        if (v !== version) return;
        image = blob;
        previewURL = URL.createObjectURL(blob);
        $('preview').src = previewURL;
        $('preview').hidden = false;
        $('size').textContent = `${im.width} × ${im.height} px${ratio < 1 ? ' · resized to ' + c.width + ' × ' + c.height + ' for mobile memory limits; small print may need a closer crop' : ''}`;
        $('go').disabled = false;
        notify('Ready to recognise text.');
      } finally {
        im.close();
      }
    } catch (e) {
      if (v === version) { eraseInput(); notify(e.message || 'Could not read the image.'); }
    }
  }
  $('pick').onchange = event => choose([...event.target.files]);
  const drop = root.querySelector('.drop');
  drop.ondragover = event => event.preventDefault();
  drop.ondrop = event => { event.preventDefault(); if (!$('controls').disabled) choose([...event.dataTransfer.files]); };
  $('clear').onclick = () => { stop(); eraseResult(); eraseInput(); notify('Cleared.'); };
  $('cancel').onclick = () => { stop(); eraseResult(); notify('Cancelled.'); $('go').focus(); };
  $('go').onclick = async () => {
    if (!image) return;
    stop(); eraseResult();
    const v = version;
    $('controls').disabled = true;
    $('progress-label').hidden = $('cancel').hidden = false;
    $('progress').removeAttribute('value');
    $('cancel').focus();
    notify('Preparing local recognition engine…');
    const fail = () => {
      if (v !== version) return;
      stop(); notify('Recognition unavailable. Reload and retry, or use a smaller, clearer image.'); $('go').focus();
    };
    try {
      const data = await image.arrayBuffer();
      if (v !== version) return;
      worker = new Worker('/ocr-job.js', { type: 'module' });
      timer = setTimeout(fail, 120000);
      worker.onerror = worker.onmessageerror = fail;
      worker.onmessage = ({ data: result }) => {
        if (v !== version) return;
        if (result.error) return fail();
        if (typeof result.text === 'string') {
          stop();
          $('text').value = result.text;
          $('results').hidden = false;
          notify(result.text.trim() ? 'Recognition complete. Review and correct the text before using it.' : 'No text recognised. Try a sharper, closer image.');
          $('text').focus();
          return;
        }
        if (result.status === 'recognizing text' && Number.isFinite(result.progress)) {
          $('progress').value = Math.min(1, Math.max(0, result.progress));
          if (!$('status').textContent.startsWith('Recognising')) notify('Recognising text…');
        }
      };
      worker.postMessage(data, [data]);
    } catch { fail(); }
  };
  $('download').onclick = () => {
    if (outputURL) URL.revokeObjectURL(outputURL);
    outputURL = URL.createObjectURL(new Blob([$('text').value], { type: 'text/plain;charset=utf-8' }));
    const a = Object.assign(document.createElement('a'), { href: outputURL, download: 'kynetra-recognised-text.txt' });
    a.click();
  };
  $('copy').onclick = async () => {
    try { await navigator.clipboard.writeText($('text').value); notify('Text copied.'); }
    catch { $('text').focus(); $('text').select(); notify('Text selected. Use your device’s copy command.'); }
  };
  addEventListener('pagehide', () => { stop(); eraseInput(); eraseResult(); });
}
