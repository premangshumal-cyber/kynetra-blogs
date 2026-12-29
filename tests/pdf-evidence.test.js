import test from 'node:test';import assert from 'node:assert/strict';
import {parseIntent,assess} from '../lib/discovery/intent.js';import {pageEvidence,hasPageTopic} from '../lib/discovery/pdf-evidence.js';
const row={id:'31d6d750-e757-4912-869f-aba878ffa4d5',revision:1,title:'CUET PG 2027 advisory',kind:'exam',region:'',core:'CUET notice',context:'Application advisory',source_url:'https://nta.ac.in/Download/Notice/Notice_20261216132607.pdf',pdf:''};
test('exact checked page topic obtains a page citation and does not claim eligibility',()=>{
 const p=parseIntent('DigiLocker');assert.equal(hasPageTopic(p),true);
 const evidence=pageEvidence(row,p);assert.equal(evidence.page,1);
 const rank=assess({...row,...evidence},p);assert.equal(rank.reason,'Official PDF · page 1');assert.match(rank.excerpt,/Source checked/);assert.equal(rank.verification,'');
});
test('refuses changed source/revision, unrelated or eligibility intent',()=>{
 const p=parseIntent('DigiLocker');assert.equal(pageEvidence({...row,revision:2},p),null);assert.equal(pageEvidence({...row,source_url:'https://example.edu/new.pdf'},p),null);
 assert.equal(pageEvidence(row,parseIntent('DigiLocker without JRF')),null);assert.equal(pageEvidence(row,parseIntent('wrong topic')),null);
});
test('discovery retains scoped query and falls back if checked revision is unavailable',async()=>{
 const {discover,ranking}=await import('../lib/discovery/search.js');
 const scope=filters=>({where:['o.state=\'published\'','o.kind=$1'],params:[filters.kind]});
 const filters={q:'DigiLocker',kind:'exam'};
 const q=async(sql,args)=>{
  assert.match(sql,/o.state='published'/);assert.equal(args[0],'exam');
  return {rows:[{...row}]};
 };
 await discover(q,filters,scope);assert.equal(filters[ranking]?.[0].id,row.id);
 const stale={q:'DigiLocker',kind:'exam'};
 assert.equal(await discover(async()=>({rows:[{...row,revision:2}]}),stale,scope),undefined);
 assert.equal(stale[ranking],undefined);
});
