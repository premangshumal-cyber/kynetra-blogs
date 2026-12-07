import { randomUUID } from 'node:crypto';
import { get, head, put, del, BlobPreconditionFailedError } from '@vercel/blob';
if (process.env.VERCEL_ENV !== 'preview' || process.env.VERCEL_GIT_COMMIT_REF !== 'ops/check-legacy-concurrency') throw Error('Preview branch required');
const path = 'kynetra-preview/write-check/' + randomUUID() + '.json';
const options = { access: 'private', addRandomSuffix: false, contentType: 'application/json' };
const payload = JSON.stringify({version:1,article:'repeatable body '.repeat(20000)});
const created = await put(path, payload, { ...options, allowOverwrite: false });
try {
  const read = await get(path, { access: 'private', useCache: false });
  if (await new Response(read.stream).text() !== payload) throw Error('Read-back differs');
  const meta = await head(path);
  console.log('ETag comparison', JSON.stringify({ readEqualsWrite: read.blob.etag === created.etag, headEqualsWrite: meta.etag === created.etag, readQuoted: read.blob.etag.startsWith('"'), headQuoted: meta.etag.startsWith('"'), readWeak: read.blob.etag.startsWith('W/'), writeQuoted: created.etag.startsWith('"') }));
  for (const [label, value] of Object.entries({read:read.blob.etag,head:meta.etag,unquoted:read.blob.etag.replace(/^"|"$/g,''),write:created.etag})) {
    try { await put(path,'{"version":2}',{...options,allowOverwrite:true,ifMatch:value}); console.log('Matched conditional write with '+label);break }
    catch(error) { if (!(error instanceof BlobPreconditionFailedError)) throw error;console.log('Rejected conditional write with '+label) }
  }
} finally { await del(path) }
