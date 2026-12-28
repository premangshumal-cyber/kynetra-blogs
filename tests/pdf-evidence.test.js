import test from 'node:test';
import assert from 'node:assert/strict';
import {prepare} from '../scripts/discovery/prepare.mjs';


test('PDF diagnostics retain the notice and never echo remote errors',async()=>{
 const n={title:'Research',description:'Eligibility',source_url:'https://example.ac.in/a.pdf'};
 const offline=await prepare(n,async()=>{throw Error('private detail')},async()=>{});
 assert.equal(offline.error,'PDF download failed');
 assert.deepEqual(offline.parts.map(x=>x.page),[0]);
 const bad=await prepare(n,async()=>Buffer.from('html'),async()=>{});
 assert.equal(bad.error,'PDF extraction failed');
 const mismatch=await prepare({...n,pdf:'0'.repeat(64)+'.pdf'},async()=>Buffer.from('html'),async()=>{});
 assert.equal(mismatch.error,'PDF integrity check failed');
 assert.equal(mismatch.digest,null);
});
