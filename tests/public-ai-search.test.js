import test from 'node:test';
import assert from 'node:assert/strict';
import {similarity,discover,ranking} from '../lib/discovery/search.js';
import {notices,scores} from '../lib/discovery/scores.js';
import {noticeFilters} from '../lib/opportunities.js';
test('topic scores are complete and bound to published revisions',()=>{
 assert.equal(new Set(notices.map(([id])=>id)).size,notices.length);
 for(const values of scores.values()){
  assert.equal(values.length,notices.length);
  assert.ok(values.every(x=>Number.isInteger(x)&&Math.abs(x)<=1000000));
 }
 const [id,revision]=notices[0];
 assert.ok(Number.isFinite(similarity(id,revision,'geography')));
 assert.equal(similarity(id,revision+1,'geography'),null);
 assert.equal(similarity('absent',revision,'geography'),null);
});
test('server ranks only candidates returned by the live catalogue',async()=>{
 const [id,revision]=notices[0];
 for(const q of ['PhD in Geography without JRF','ভূগোল পিএইচডি','भूगोल पीएचडी']){
  const f={q};
  const r=await discover(async()=>({rows:[{id,revision,title:'PhD Geography',subjects:['geography'],kind:'phd',core:'Geography',context:'Geography PhD'}]}),f,noticeFilters);
  assert.equal(r?.semantic,true);
  assert.deepEqual(f[ranking].map(x=>x.id),[id]);
 }
});
