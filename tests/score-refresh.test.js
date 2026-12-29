import test from 'node:test';
import assert from 'node:assert/strict';
import {generateScoreModule} from '../scripts/refresh-score-manifest.mjs';
const a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002';
const catalogue=[[b,4],[a,2]],matrix={model:'test',topics:[['topic',[[b,4,1000000],[a,2,-12345]]]]};
const gen=(c=catalogue,m=matrix)=>generateScoreModule(c,m,['topic'],'test');
test('manifest generation is deterministic, ID-sorted and revision-bound',async()=>{
 const out=gen();assert.equal(out,gen([...catalogue].reverse(),{...matrix,topics:[['topic',[...matrix.topics[0][1]].reverse()]]}));
 const mod=await import('data:text/javascript;base64,'+Buffer.from(out).toString('base64'));
 assert.deepEqual(mod.notices,[[a,2],[b,4]]);assert.deepEqual(mod.scores.get('topic'),[-12345,1000000]);
});
test('refresh rejects partial coverage, old revisions, extra IDs, topics, nonfinite scores and private fields',()=>{
 for(const broken of [{...matrix,model:'other'},{...matrix,private:'no'},{...matrix,topics:[]},{...matrix,topics:[['unknown',matrix.topics[0][1]]]},{...matrix,topics:[['topic',[[a,1,0],[b,4,0]]]]},{...matrix,topics:[['topic',[[a,2,0],[a,2,1]]]]},{...matrix,topics:[['topic',[[a,2,NaN],[b,4,0]]]]},{...matrix,topics:[['topic',[[a,2,0]]]]}])assert.throws(()=>gen(catalogue,broken));
 assert.throws(()=>gen([[a,2],[a,2]]));assert.throws(()=>gen([[a,2,'private'],[b,4]]));
});
