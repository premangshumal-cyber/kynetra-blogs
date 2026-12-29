import { randomUUID } from 'node:crypto';
import { problem } from './repository.js';
export function paperData(input) {
  const data = {};
  for (const key of [
    'exam',
    'board',
    'year',
    'subject',
    'language',
    'paper',
    'source',
    'verified',
    'file',
  ]) {
    const v = String(input?.[key] ?? '').trim();
    if (!v || v.length > (key === 'source' ? 1800 : 180))
      throw problem(400, 'Check ' + key);
    data[key] = v;
  }
  const now = new Date().toISOString().slice(0, 10);
  if (
    !/^\d{4}$/.test(data.year) ||
    +data.year < 1900 ||
    data.year > now.slice(0, 4) ||
    !/^\d{4}-\d\d-\d\d$/.test(data.verified) ||
    !Number.isFinite(Date.parse(data.verified)) ||
    new Date(data.verified).toISOString().slice(0, 10) !== data.verified ||
    data.verified > now
  )
    throw problem(400, 'Check year and verification date');
  let url;
  try {
    url = new URL(data.source);
  } catch {}
  if (
    !url ||
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    !url.hostname.includes('.')
  )
    throw problem(400, 'Use a public HTTPS source');
  data.source = url.href;
  return data;
}
export async function publicPapers(q) {
  return (
    await q(
      "SELECT payload FROM kynetra_papers WHERE state='published' ORDER BY changed DESC",
    )
  ).rows.map((r) => paperData(r.payload));
}
export async function papers(b, q) {
  if (process.env.KYNETRA_PYQ !== '1')
    throw problem(403, 'Paper storage is not enabled');
  if (b.action === 'papers')
    return (
      await q(
        'SELECT id,state,revision,payload FROM kynetra_papers ORDER BY changed DESC',
      )
    ).rows;
  if (
    !['draft', 'published', 'archived'].includes(b.state) ||
    (b.state === 'published' && b.confirmed !== true)
  )
    throw problem(400, 'Confirm the official source before publishing');
  const payload = JSON.stringify(paperData(b.payload));
  const r = b.id
    ? await q(
        'UPDATE kynetra_papers SET state=$1,payload=$2::text::jsonb,changed=now(),revision=revision+1 WHERE id=$3 AND revision=$4 RETURNING id',
        [b.state, payload, b.id, b.revision],
      )
    : await q(
        'INSERT INTO kynetra_papers(state,payload,id) VALUES($1,$2::text::jsonb,$3) RETURNING id',
        [b.state, payload, randomUUID()],
      );
  if (!r.rows.length) throw problem(409, 'Record changed. Reload papers.');
  return r.rows[0];
}
