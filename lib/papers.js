import { randomUUID } from 'node:crypto';
import { isIP } from 'node:net';
import { problem } from './repository.js';

const states = ['draft', 'published', 'archived'];
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const timestamp = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{6}Z$/;
const fields = ['exam', 'board', 'year', 'subject', 'language', 'paper', 'source', 'verified', 'file'];
const searchable = ['exam', 'board', 'year', 'subject', 'language', 'paper'];

export function paperData(input) {
  const data = {};
  for (const key of fields) {
    const raw = input?.[key];
    if (typeof raw !== 'string') throw problem(400, 'Check ' + key);
    const v = raw.normalize('NFC').trim().replace(/\s+/gu, ' ');
    if (!v || /[\u0000-\u001f\u007f-\u009f]/u.test(raw) || v.length > (key === 'source' ? 1800 : 180))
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
  ) throw problem(400, 'Check year and verification date');
  let url;
  try { url = new URL(data.source); } catch {}
  const hostname = url?.hostname.toLowerCase().replace(/\.$/, '') || '';
  if (!url || url.protocol !== 'https:' || url.username || url.password ||
      url.port || !hostname.includes('.') || isIP(hostname) ||
      !/^[a-z0-9.-]+$/.test(hostname) ||
      /(?:^|\.)(?:localhost|local|internal|test|invalid|onion)$/.test(hostname))
    throw problem(400, 'Use a public HTTPS source');
  data.source = url.href;
  if (data.source.length > 1800) throw problem(400, 'Check source');
  return data;
}

function pageSize(limit, fallback = 36) {
  if (limit === undefined || limit === null || limit === '') return fallback;
  const n = Number(limit);
  if (!Number.isSafeInteger(n) || n < 1 || n > 100) throw problem(400, 'Choose a page size of 1–100');
  return n;
}

function searchWords(value) {
  if (value === undefined || value === null) return [];
  if (typeof value !== 'string' || value.length > 200) throw problem(400, 'Use a search of up to 200 characters');
  const words = [...new Set(value.normalize('NFC').trim().split(/\s+/u).filter(Boolean))];
  if (words.length > 12) throw problem(400, 'Use up to 12 search terms');
  return words;
}

function encodeCursor(row) {
  return Buffer.from(JSON.stringify([row.cursor_changed, row.id])).toString('base64url');
}

function decodeCursor(value) {
  if (value === '' || value === undefined || value === null) return null;
  if (typeof value !== 'string' || value.length > 200 || !/^[A-Za-z0-9_-]+$/.test(value))
    throw problem(400, 'Invalid paper page cursor');
  try {
    const decoded = JSON.parse(Buffer.from(value, 'base64url').toString('utf8'));
    if (!Array.isArray(decoded) || decoded.length !== 2 ||
        typeof decoded[0] !== 'string' || !timestamp.test(decoded[0]) ||
        !Number.isFinite(Date.parse(decoded[0])) ||
        new Date(decoded[0]).toISOString().slice(0, 23) !== decoded[0].slice(0,23) ||
        typeof decoded[1] !== 'string' || !uuid.test(decoded[1])) throw Error();
    return decoded;
  } catch { throw problem(400, 'Invalid paper page cursor'); }
}

async function page(q, {query, cursor, limit, state} = {}) {
  const n = pageSize(limit);
  const conditions = [], params = [];
  const bind = val => '$' + params.push(val);
  if (state) {
    if (!states.includes(state)) throw problem(400, 'Invalid paper status');
    conditions.push('state=' + bind(state));
  }
  const after = decodeCursor(cursor);
  if (after) conditions.push('(changed,id)<(' + bind(after[0]) + '::timestamptz,' + bind(after[1]) + '::uuid)');
  for (const word of searchWords(query)) {
    const haystack = searchable.map(key => "coalesce(payload->>'" + key + "','')").join("||' '||");
    conditions.push('strpos(lower(' + haystack + '), lower(' + bind(word) + '))>0');
  }
  const { rows } = await q(
    "SELECT id,state,revision,payload,to_char(changed AT TIME ZONE 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"') AS cursor_changed FROM kynetra_papers" +
    (conditions.length ? ' WHERE ' + conditions.join(' AND ') : '') +
    ' ORDER BY changed DESC,id DESC LIMIT ' + bind(n + 1), params
  );
  const nextCursor = rows.length > n ? encodeCursor(rows[n - 1]) : null;
  return { rows: rows.slice(0, n).map(({cursor_changed, ...row}) => row), nextCursor };
}

/** Public, bounded published-only page. All filters are applied before slicing. */
export async function publicPaperPage(q, options = {}) {
  const result = await page(q, {...options, state: 'published'});
  return { rows: result.rows.map(r => paperData(r.payload)), nextCursor: result.nextCursor };
}

/** Compatibility helper: returns at most the first 36 records. */
export async function publicPapers(q) {
  return (await publicPaperPage(q)).rows;
}

// Stable ID order for manual backups. This is not a transactional snapshot;
// pause editing during backup and use the database's authenticated restore flow
// for disaster recovery. No download URL or remote file fetch is involved.
async function backupPage(q, b) {
  const n = pageSize(b.limit, 100), after = b.cursor || null;
  if (after !== null && (typeof after !== 'string' || !uuid.test(after))) throw problem(400, 'Invalid backup cursor');
  const args = after ? [after, n + 1] : [n + 1];
  const {rows} = await q(
    'SELECT id,state,revision,payload FROM kynetra_papers' +
    (after ? ' WHERE id>$1::uuid' : '') + ' ORDER BY id LIMIT $' + args.length,
    args
  );
  return { rows: rows.slice(0, n), nextCursor: rows.length > n ? rows[n - 1].id : null };
}

export async function papers(b, q) {
  if (process.env.KYNETRA_PYQ !== '1') throw problem(403, 'Paper storage is not enabled');
  // The management handler requires an administrator and same-origin POST.
  if (b.action === 'papers') {
    if (b.mode === 'backup') return backupPage(q, b);
    return page(q, b);
  }
  if (b.action !== 'savePaper' && b.action !== undefined) throw problem(400, 'Unknown paper action');
  if (!states.includes(b.state) || (b.state === 'published' && b.confirmed !== true))
    throw problem(400, 'Confirm the official source before publishing');
  if (b.id != null && (typeof b.id !== 'string' || !uuid.test(b.id) ||
      !Number.isSafeInteger(b.revision) || b.revision < 1))
    throw problem(400, 'Check paper identity and revision');
  const payload = JSON.stringify(paperData(b.payload));
  try {
    const r = b.id
      ? await q(
        'UPDATE kynetra_papers SET state=$1,payload=$2::text::jsonb,changed=now(),revision=revision+1 WHERE id=$3 AND revision=$4 RETURNING id',
        [b.state, payload, b.id, b.revision])
      : await q(
        'INSERT INTO kynetra_papers(state,payload,id) VALUES($1,$2::text::jsonb,$3) RETURNING id',
        [b.state, payload, randomUUID()]);
    if (!r.rows.length) throw problem(409, 'Record changed. Reload papers.');
    return r.rows[0];
  } catch (e) {
    if (e.code === '23505') throw problem(409, 'A paper with this exam, board, year, subject, paper type and language already exists. Search and update the existing record.');
    throw e;
  }
}
