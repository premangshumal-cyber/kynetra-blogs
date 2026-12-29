export function setup(host, call, guard) {
  const keys = [
    'exam',
    'board',
    'year',
    'subject',
    'language',
    'paper',
    'source',
    'verified',
    'file',
  ];
  host.innerHTML =
    '<summary>Previous Year Question Papers</summary><p>Use an official public link. Enter the paper type, verification date and file format / size if known. Saving a draft removes the entry from public view.</p><button>Load papers</button><div hidden><label>Record<select></select></label><form>' +
    keys
      .map(
        (k) =>
          '<label>' +
          ({
            verified: 'Verified on',
            file: 'File details',
            paper: 'Paper type',
          }[k] || k) +
          '<input required name="' +
          k +
          '" type="' +
          (k === 'verified' ? 'date' : k === 'source' ? 'url' : 'text') +
          '"></label>',
      )
      .join('') +
    '<label>Status<select name="state"><option>draft</option><option>published</option><option>archived</option></select></label><label><input type="checkbox" name="confirmed"> I verified the official source and permission to link</label><button>Save paper</button></form></div><p role="status"></p>';
  const pick = host.querySelector('select'),
    form = host.querySelector('form'),
    msg = host.lastElementChild;
  let rows = [];
  pick.onchange = () => {
    form.reset();
    const row = rows[pick.value];
    if (row)
      for (const k of [...keys, 'state'])
        form.elements.namedItem(k).value =
          k === 'state' ? row.state : row.payload[k];
  };
  async function load() {
    rows = await call('papers');
    pick.replaceChildren(
      new Option('New paper', ''),
      ...rows.map(
        (r, i) =>
          new Option(
            [
              r.payload.exam,
              r.payload.year,
              r.payload.subject,
              r.payload.paper,
              r.payload.language,
              r.state,
            ].join(' · '),
            i,
          ),
      ),
    );
    pick.parentNode.parentNode.hidden = false;
    pick.onchange();
  }
  host.querySelector('button').onclick = guard(load);
  form.onsubmit = (e) => {
    e.preventDefault();
    guard(async () => {
      const row = rows[pick.value];
      const btn = form.querySelector('button');
      btn.disabled = true;
      try {
        await call('savePaper', {
          id: row?.id,
          revision: row?.revision,
          payload: Object.fromEntries(new FormData(form)),
          state: form.elements.state.value,
          confirmed: form.elements.confirmed.checked,
        });
        await load();
        msg.textContent = 'Paper saved.';
      } finally {
        btn.disabled = false;
      }
    })();
  };
}
