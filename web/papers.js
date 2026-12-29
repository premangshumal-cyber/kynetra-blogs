const keys = ['exam', 'board', 'year', 'subject', 'language', 'paper', 'source', 'verified', 'file'];
const labels = {
  exam: 'Exam', board: 'Board / authority', year: 'Year', subject: 'Subject',
  language: 'Language', paper: 'Paper, shift, session or cutoff notice', source: 'Official source URL',
  verified: 'Verified on', file: 'File details (format / size)',
};
const summary = (p, state = '') => [p.exam, p.year, p.subject, p.paper, p.language, state].filter(Boolean).join(' · ');
const backupLimit = 5000, backupBytes = 8_000_000;

export function setup(host, call, guard) {
  host.innerHTML =
    '<summary>Previous Year Question Papers</summary><p>Use a verified official public link, not an uploaded copy. Include the shift or session when an exam has multiple papers. Use a distinct paper value for an official cutoff notice. Saving a draft removes it from public view.</p>' +
    '<button type="button" data-load>Load papers</button><div data-content hidden>' +
    '<form data-filter><label>Search records<input name="query" type="search" maxlength="200" placeholder="Exam, year, subject, paper or language"></label>' +
    '<label>Status filter<select name="status"><option value="">All records</option><option>draft</option><option>published</option><option>archived</option></select></label><button type="submit">Find papers</button></form>' +
    '<p data-page-info></p><div><button type="button" data-prev>Previous page</button><button type="button" data-next>Next page</button></div>' +
    '<label>Record<select data-pick></select></label><form data-editor>' +
    keys.map(k => '<label>' + labels[k] + '<input required name="' + k + '" type="' +
      (k === 'verified' ? 'date' : k === 'source' ? 'url' : 'text') +
      '" maxlength="' + (k === 'source' ? 1800 : 180) + '"' +
      (k === 'year' ? ' inputmode="numeric" pattern="[0-9]{4}"' : '') + '></label>').join('') +
    '<label>Status<select name="state"><option>draft</option><option>published</option><option>archived</option></select></label>' +
    '<label><input type="checkbox" name="confirmed"> I verified the official source and permission to link</label><button type="submit">Save paper</button></form>' +
    '<details><summary>Paper catalogue backup</summary><p>Download the paper metadata only. Pause editing during export. This is a page-wise copy, not an atomic database snapshot. Import selects one entry for review as a new draft; it never automatically publishes, overwrites or restores old IDs.</p>' +
    '<button type="button" data-export>Download backup JSON</button><button type="button" data-stop-export hidden>Cancel export</button><label>Review a backup file<input type="file" data-import accept=".json,application/json"></label>' +
    '<div data-restore hidden><p data-backup-count></p><label>Search backup<input type="search" maxlength="100" data-backup-search></label><label>Entry to review<select data-backup-pick></select></label><button type="button" data-review>Review selected entry as new draft</button></div></details></div>' +
    '<p role="status" aria-live="polite"></p>';
  const $ = selector => host.querySelector(selector);
  const pick = $('[data-pick]'), form = $('[data-editor]'), filter = $('[data-filter]'), msg = host.lastElementChild;
  const prev = $('[data-prev]'), next = $('[data-next]');
  let rows = [], cursorHistory = [null], nextCursor = null, query = '', state = '',
    currentPick = '', dirty = false, busy = false, restoreRows = [], exporting = false, stopExport = false;
  function syncButtons() {
    for (const btn of host.querySelectorAll('button')) btn.disabled = busy;
    prev.disabled = busy || cursorHistory.length < 2;
    next.disabled = busy || !nextCursor;
    $('[data-review]').disabled = busy || !$('[data-backup-pick]').value;
    pick.disabled = busy;
    form.inert = busy;
    filter.inert = busy;
    const cancel = $('[data-stop-export]');
    cancel.hidden = !exporting;
    cancel.disabled = !exporting;
  }
  function canDiscard() {
    return !dirty || window.confirm('Discard the unsaved paper changes?');
  }
  function fill(row) {
    form.reset();
    if (row)
      for (const key of [...keys, 'state'])
        form.elements.namedItem(key).value = key === 'state' ? row.state : row.payload[key];
    dirty = false;
  }
  function setPick(value = '') {
    pick.value = value;
    currentPick = value;
    fill(rows.find(r => r.id === value));
  }
  pick.onchange = () => {
    if (canDiscard()) setPick(pick.value);
    else pick.value = currentPick;
  };
  form.oninput = () => { dirty = true; };
  function operation(fn) {
    return guard(async (...args) => {
      if (busy) return;
      busy = true;
      host.setAttribute('aria-busy', 'true');
      syncButtons();
      try { await fn(...args); }
      catch (e) { msg.textContent = e.message || 'Paper operation unavailable.'; }
      finally {
        busy = false;
        host.removeAttribute('aria-busy');
        syncButtons();
      }
    });
  }
  async function load(history = [null], q = '', s = '') {
    msg.textContent = 'Loading papers…';
    const result = await call('papers', {query: q, state: s, cursor: history.at(-1), limit: 36});
    if (!Array.isArray(result.rows)) throw Error('Paper service returned an invalid page.');
    rows = result.rows;
    cursorHistory = history;
    nextCursor = result.nextCursor;
    query = q;
    state = s;
    pick.replaceChildren(new Option('New paper', ''), ...rows.map(r => new Option(summary(r.payload, r.state), r.id)));
    $('[data-content]').hidden = false;
    $('[data-page-info]').textContent = 'Page ' + history.length + ' · ' + rows.length + ' record(s)' +
      (nextCursor ? ' · More available' : '');
    setPick();
    msg.textContent = rows.length ? 'Papers loaded.' : 'No matching papers. Add a new record or change the search.';
  }
  $('[data-load]').onclick = operation(async () => {
    if (canDiscard()) { filter.reset(); await load(); }
  });
  filter.onsubmit = e => {
    e.preventDefault();
    if (!canDiscard()) return;
    operation(() => load([null], filter.elements.query.value.trim(), filter.elements.status.value))();
  };
  prev.onclick = operation(async () => {
    if (canDiscard()) await load(cursorHistory.slice(0, -1), query, state);
  });
  next.onclick = operation(async () => {
    if (nextCursor && canDiscard()) await load([...cursorHistory, nextCursor], query, state);
  });
  form.onsubmit = e => {
    e.preventDefault();
    operation(async () => {
      const row = rows.find(r => r.id === currentPick);
      const payload = Object.fromEntries(new FormData(form));
      const target = form.elements.state.value;
      if (target === 'published' && !form.elements.confirmed.checked)
        throw Error('Confirm the official source before publishing.');
      await call('savePaper', {
        id: row?.id, revision: row?.revision, payload,
        state: target, confirmed: form.elements.confirmed.checked,
      });
      dirty = false;
      try {
        await load([null], query, state);
        msg.textContent = 'Paper saved.';
      } catch {
        msg.textContent = 'Paper saved, but the list could not be refreshed. Reload before editing again.';
        // Prevent stale revision from silently being re-used.
        rows = [];
        pick.replaceChildren(new Option('New paper', ''));
        setPick();
      }
    })();
  };
  $('[data-export]').onclick = operation(async () => {
    exporting = true;
    stopExport = false;
    syncButtons();
    try {
    let cursor = null, records = [], bytes = 0;
    do {
      msg.textContent = 'Collecting backup… ' + records.length + ' record(s).';
      const result = await call('papers', {mode: 'backup', cursor, limit: 100});
      if (stopExport) { msg.textContent = 'Export cancelled. No backup file was created.'; return; }
      if (!Array.isArray(result.rows)) throw Error('Paper service returned an invalid backup page.');
      for (const row of result.rows) {
        records.push(row);
        bytes += new Blob([JSON.stringify(row)]).size + 1;
      }
      if (records.length > backupLimit || bytes > backupBytes - 1024)
        throw Error('Catalogue exceeds the browser backup limit. Use an authorised database export.');
      if (result.nextCursor && result.nextCursor === cursor)
        throw Error('Backup cursor did not advance.');
      cursor = result.nextCursor;
    } while (cursor);
    const file = new Blob([JSON.stringify({
      schema: 'kynetra-paper-backup/v1', exportedAt: new Date().toISOString(),
      snapshot: false, records,
    })], {type: 'application/json'});
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kynetra-papers-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    msg.textContent = 'Backup downloaded: ' + records.length + ' record(s). Store it privately.';
    } finally { exporting = false; syncButtons(); }
  });
  $('[data-stop-export]').onclick = () => {
    stopExport = true;
    msg.textContent = 'Cancelling export after the current page…';
  };
  function backupList() {
    const words = $('[data-backup-search]').value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    const matches = restoreRows.map((r,i) => ({r,i})).filter(({r}) =>
      words.every(w => summary(r.payload, r.state).toLowerCase().includes(w)));
    const sel = $('[data-backup-pick]');
    sel.replaceChildren(new Option('Select a paper', ''), ...matches.slice(0,100).map(({r,i}) =>
      new Option(summary(r.payload, r.state), String(i))));
    $('[data-backup-count]').textContent = restoreRows.length + ' record(s) in backup · ' + matches.length + ' matching' +
      (matches.length > 100 ? ' · First 100 shown; refine search' : '');
    syncButtons();
  }
  $('[data-backup-search]').oninput = backupList;
  $('[data-backup-pick]').onchange = syncButtons;
  $('[data-import]').onchange = operation(async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    restoreRows = [];
    $('[data-restore]').hidden = true;
    if (!file.size || file.size > backupBytes) throw Error('Choose a backup under 8 MB.');
    let backup;
    try { backup = JSON.parse(await file.text()); } catch { throw Error('Invalid backup JSON.'); }
    if (backup?.schema !== 'kynetra-paper-backup/v1' || !Array.isArray(backup.records) ||
      backup.records.length > backupLimit || !backup.records.every(r => r && r.payload &&
        keys.every(k => typeof r.payload[k] === 'string' && r.payload[k].length <= (k === 'source' ? 1800 : 180))))
      throw Error('Not a valid Kynetra paper backup.');
    restoreRows = backup.records;
    $('[data-backup-search]').value = '';
    $('[data-restore]').hidden = false;
    backupList();
    msg.textContent = 'Backup opened locally. Select an entry to review.';
  });
  $('[data-review]').onclick = () => {
    const id = $('[data-backup-pick]').value;
    const row = id === '' ? null : restoreRows[Number(id)];
    if (!row || !canDiscard()) return;
    setPick();
    fill({...row, state: 'draft'});
    dirty = true;
    msg.textContent = 'Draft prepared. Check every field before saving. Existing records will not be overwritten.';
    form.elements.exam.focus();
  };
  syncButtons();
}
