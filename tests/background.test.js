import {nextJob} from '../lib/discovery/queue.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {target,drain} from '../lib/discovery/background.js';
import {opportunityHandler} from '../api/opportunities.js';
import {testServer} from '../scripts/test-server.mjs';

test('only the explicitly paired preview can run the worker',()=>{
 const env={VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'feature/hybrid-ai-search',
  KYNETRA_INDEX_TARGET:'ep-test.us.neon.tech/app_search',DATABASE_URL:'postgres://ep-test-pooler.us.neon.tech/app_search?sslmode=disable'};
 assert.deepEqual(target(env),{name:'app_search',url:'postgres://ep-test.us.neon.tech/app_search'});
 for(const bad of [{VERCEL_ENV:'production'},{VERCEL_GIT_COMMIT_REF:'main'},{KYNETRA_INDEX_TARGET:''},
  {DATABASE_URL:'postgres://ep-other.us.neon.tech/app_search'},{DATABASE_URL:'postgres://ep-test.us.neon.tech/app'},
  {DATABASE_URL:'invalid'}])assert.equal(target({...env,...bad}),undefined);
});
test('committed publication triggers work, blocked saves and drafts do not. Parallel drains respect budget',async()=>{
 const app=await testServer({discovery:true});
 try{
  let calls=0;
  const handle=opportunityHandler(app.db,()=>{calls++;throw Error('offline')});
  const save=async(notice,auth=true)=>{
   const res={setHeader(){},status(n){this.code=n;return this},json(body){this.body=body}};
   await handle({method:'POST',headers:auth?{authorization:'Bearer '+app.secret}:{},body:{action:'save',notice}},res);
   return res;
  };
  const item={title:'Hydrology',kind:'project',description:'Field study',source_url:'https://example.edu',state:'published'};
  assert.equal((await save(item,false)).code,401);
  assert.equal((await save({...item,title:''})).code,400);
  const draft=await save({...item,state:'draft'});
  assert.ok(draft.body.id);
  assert.equal(calls,0);
  const q=app.db.query,plan={name:(await q('SELECT current_database() AS name')).rows[0].name};
  let workers=0;
  const run=async()=>{
   workers++;
   await drain(q,plan,async()=>{workers++});
  };
  await drain(q,plan,run);assert.equal(workers,0);
  const saved=await save({...item,...draft.body});
  assert.equal(saved.body.id,draft.body.id);
  assert.equal(calls,1);
  assert.equal((await save({...item,...draft.body})).code,409);
  assert.equal(calls,1);
  await drain(q,{name:'wrong'},run);assert.equal(workers,0);
  await drain(q,plan,run);assert.equal(workers,1);
  await q('UPDATE discovery.worker_budget SET seconds=235');
  await drain(q,plan,run);assert.equal(workers,1);
  await q("UPDATE discovery.worker_budget SET day=day-1");
  await drain(q,plan,run);assert.equal(workers,2);
  await q('UPDATE discovery.settings SET enabled=false');
  await drain(q,plan,run);assert.equal(workers,2);
 }finally{await app.close()}
});

test('hosted reservation and selection agree on due retries, refreshes and abandoned leases',async()=>{
 const app=await testServer({discovery:true});
 try{
  const q=app.db.query,plan={name:(await q('SELECT current_database() AS name')).rows[0].name};
  const {id}=(await q(`INSERT INTO opportunities(id,title,kind,description,state,publish_at,source_url)
    VALUES(gen_random_uuid(),'River study','project','Water','published',now(),'https://example.ac.in/a.pdf') RETURNING id`)).rows[0];
  await q('INSERT INTO discovery.jobs(id,revision) VALUES($1,1)',[id]);
  for(const [state,attempts,minutes,expected] of [
   ['failed',1,120,false],['partial',1,-1,true],['failed',2,-1,true],
   ['failed',3,-1,false],['partial',3,-1,false],['running',2,-5,false],
   ['running',3,-21,true],['ready',0,10,false],['ready',0,-1,true]
  ]){
   await q(`UPDATE discovery.jobs SET state=$1,attempts=$2,retry_at=now()+$3*interval '1 minute',
    last_attempt=now()+$3*interval '1 minute'`,[state,attempts,minutes]);
   let runs=0;
   await drain(q,plan,async()=>{runs++});
   assert.equal(runs,Number(expected),state);
   assert.equal((await q(nextJob)).rows[0]?.id,expected?id:undefined,state);
  }
  await q("UPDATE opportunities SET source_url=''");
  assert.equal((await q(nextJob)).rows.length,0);
  await q("UPDATE opportunities SET state='deleted',revision=revision+1");
  assert.equal((await q(nextJob)).rows.length,0);
 }finally{await app.close()}
});
