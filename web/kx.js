const root = document.querySelector('.kx');
const search = root.querySelector('#kx-search');
if (search) {
  const entries = [...root.querySelectorAll('[data-entry]')];
  search.oninput = () => {
    const words = search.value.toLowerCase().trim().split(/\s+/);
    let count = 0;
    for (const el of entries) {
      el.hidden = !words.every((w) => el.textContent.toLowerCase().includes(w));
      if (!el.hidden) count++;
    }
    for (const g of root.querySelectorAll('[data-group]'))
      g.hidden = !g.querySelector('[data-entry]:not([hidden])');
    document.querySelector('#kx-count').textContent = count
      ? count + ' results'
      : 'No matches. Try a shorter search.';
  };
} else if (root.dataset.tool !== 'pyq')
  (root.dataset.tool === 'redact' ? import('/redaction.js') : root.dataset.tool === 'ocr' ? import('/ocr.js') : import('/bench.js'))
    .then((m) => m.start(root.dataset.tool))
    .catch(
      () =>
        (document.querySelector('#bench').textContent =
          'Editor unavailable. Reload to retry.'),
    );
