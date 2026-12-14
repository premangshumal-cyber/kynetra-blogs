// Exercise both public URLs on the isolated Pages staging deployment.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const [target, ...ids] = process.argv.slice(2);
const origin = new URL(target);
if (origin.protocol !== 'https:' || !/^(?:[a-z0-9-]+\.)?kynetra-infra-staging\.pages\.dev$/.test(origin.host) || !ids.length) throw Error('Supply the Pages staging URL and published PDF IDs');
for (const id of ids) {
  assert.match(id, /^[a-f0-9]{64}\.pdf$/);
  for (const path of ['/media/' + id, '/api/media?id=' + id]) {
    const options = { redirect: 'error', signal: AbortSignal.timeout(25000) };
    const full = await fetch(new URL(path, origin), options);
    assert.equal(full.status, 200);
    const bytes = Buffer.from(await full.arrayBuffer());
    assert.equal(createHash('sha256').update(bytes).digest('hex'), id.slice(0, 64));
    const part = await fetch(new URL(path, origin), {...options, headers: {Range: 'bytes=0-63', 'Accept-Encoding':'identity'}});
    assert.equal(part.status, 206, 'range status for ' + path);
    assert.equal(part.headers.get('Content-Range'), 'bytes 0-63/' + bytes.length);
    assert.deepEqual(Buffer.from(await part.arrayBuffer()), bytes.subarray(0,64));
  }
}
console.log('Verified hosted full-file checksums and 64-byte ranges on both URLs for', ids.length, 'public PDFs');
