import test from 'node:test';
import assert from 'node:assert/strict';
import {bridge,remoteRows} from '../lib/discovery/bridge.js';
import {reconcile} from '../lib/discovery/sync.js';
import {model} from '../lib/discovery/model.js';
const env={VERCEL_ENV:'preview',KYNETRA_SEARCH_COMPARISON:'supabase',VERCEL_GIT_REPO_OWNER:'premangshumal-cyber',VERCEL_GIT_REPO_SLUG:'kynetra-blogs',
 VERCEL_GIT_COMMIT_REF:'feature/hybrid-ai-search',DATABASE_URL:'postgresql://ep-local.neon.tech/kynetra_search',
 KYNETRA_INDEX_TARGET:'ep-local.neon.tech/kynetra_search',KYNETRA_PREVIEW_API_KEY:'test',
 KYNETRA_RANK_TOKEN:'1'.repeat(64),KYNETRA_SYNC_TOKEN:'2'.repeat(64)};
test('stored comparison credentials alone never redirect preview ranking or send updates',()=>{
 for(const mode of ['rank','sync']){
  for(const flag of [undefined,'','off','production','SUPABASE']){
   assert.equal(bridge({...env,KYNETRA_SEARCH_COMPARISON:flag},mode),undefined);
  }
  assert.equal(bridge({...env,VERCEL_ENV:'production'},mode),undefined);
  assert.equal(typeof bridge(env,mode),'function');
 }
});
test('preview transport is restricted to the correct target, model and capability',async()=>{
 for(const change of [{VERCEL_ENV:'production'},{VERCEL_GIT_REPO_OWNER:'fork'},{VERCEL_GIT_COMMIT_REF:'main'},
  {DATABASE_URL:'postgresql://ep-other.neon.tech/kynetra_search'},{KYNETRA_RANK_TOKEN:''}]){
  assert.equal(bridge({...env,...change},'rank'),undefined);
 }
 const reader=bridge(env,'rank',async(url,options)=>{
  assert.equal(options.redirect,'error');
  assert.equal(options.headers['x-kynetra-auth'],env.KYNETRA_RANK_TOKEN);
  assert.ok(options.signal instanceof AbortSignal);
  return {ok:true,json:()=>({model:'old'})};
 });
 await assert.rejects(()=>reader('sync'),/Scope/);
 await assert.rejects(()=>reader('rank'),/mismatch/);
 await assert.rejects(()=>bridge(env,'rank',async()=>({ok:false}))('rank'),/failed/);
});
test('remote ranking rejects missing or stale rows and unsupported PDF excerpts',async()=>{
 const q=async()=>({rows:[{id:'n',revision:3,signature:'s'}]});
 const opts={where:['true'],topic:'geography'};
 for(const rows of [[],[['n',2,'s',1]],[['n',3,'old',1]],[['n',3,'s',2]],[['n',3,'s',1,0,'text']]]){
  await assert.rejects(()=>remoteRows(q,async()=>({rows}),opts,new Map()));
 }
});
test('reconciliation limits changes and cannot copy from the production database',async()=>{
 let writes=0;
 const call=async(action,payload)=>{
  if(action==='manifest')return {generation:4,rows:Array.from({length:17},(_,i)=>[String(i),1,'old'])};
  assert.equal(payload.generation,4);
  assert.equal(payload.changes.length,10);
  assert.ok(payload.changes.every(c=>c.remove));
  writes++;return {applied:10};
 };
 const db=name=>({query:async sql=>({rows:sql.includes('current_database')?[{name,enabled:false,model}]:[]})});
 await reconcile(db('kynetra'),call);assert.equal(writes,0);
 assert.equal(await reconcile(db('kynetra_search'),call),10);
 assert.equal(writes,1);
});
