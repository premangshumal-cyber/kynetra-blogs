import assert from 'node:assert/strict';
import { del, BlobPreconditionFailedError } from '@vercel/blob';
import { readLegacy, saveLegacy, namespace } from '../lib/storage.js';
if (process.env.VERCEL_ENV !== 'preview' || process.env.VERCEL_GIT_COMMIT_REF !== 'ops/check-legacy-concurrency') throw Error('Dedicated preview required.');
const initial = await readLegacy(true);
assert.equal(initial.state.version, 0); assert.equal(initial.etag, null);
const article = { id:'large-fixture', title:'QA', html:'<p>Manuscript</p>'.repeat(18000) };
const first = { version:1, articles:[article], ads:[] };
await saveLegacy(first,null);
let last;
try {
 const a = await readLegacy(true), b = await readLegacy(true);
 assert.deepEqual(a.state,first);
 const second = { ...a.state, version:2 };
 await saveLegacy(second,a.etag);
 await assert.rejects(saveLegacy({...b.state,version:3},b.etag),BlobPreconditionFailedError);
 last = await readLegacy(true); assert.deepEqual(last.state,second);
 console.log('Large private manuscript saved and reopened; stale writer refused.');
} finally {
 const current=last || await readLegacy(true);
 if(current.state.articles.length===1 && current.state.articles[0].id===article.id && current.etag) await del(namespace()+'state.json',{ifMatch:current.etag});
}
