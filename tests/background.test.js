import {manageSearch} from '../lib/discovery/admin.js';
import {nextJob} from '../lib/discovery/queue.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {target,drain,sweepAuthorized} from '../lib/discovery/background.js';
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
   const {status}=await manageSearch(app.db,{operation:'status'});
   assert.equal(status.refresh_due,Number(state==='ready'&&expected));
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

test('production needs a separate pin, verified cutover routing and authenticated daily sweep',()=>{
 const env={VERCEL_ENV:'production',VERCEL_GIT_REPO_OWNER:'premangshumal-cyber',VERCEL_GIT_REPO_SLUG:'kynetra-blogs',
  VERCEL_GIT_COMMIT_REF:'main',KYNETRA_PRODUCTION_INDEX_TARGET:'ep-demo.region.neon.tech/kynetra',
  KYNETRA_CANDIDATE_DATABASE_URL:'postgresql://ep-demo-pooler.region.neon.tech/kynetra?sslmode=require',
  CRON_SECRET:'fixture-'.repeat(5)};
 const req={method:'GET',headers:{authorization:'Bearer '+env.CRON_SECRET}};
 assert.deepEqual(target(env),{name:'kynetra',production:true,url:'postgresql://ep-demo.region.neon.tech/kynetra'});
 assert.equal(sweepAuthorized(req,env),true);
 for(const bad of [{VERCEL_ENV:'preview'},{VERCEL_GIT_COMMIT_REF:'feature/hybrid-ai-search'},
  {VERCEL_GIT_REPO_OWNER:'other'},{VERCEL_GIT_REPO_SLUG:'other'},{KYNETRA_PRODUCTION_INDEX_TARGET:''},
  {DATABASE_URL:env.KYNETRA_CANDIDATE_DATABASE_URL},{KYNETRA_CANDIDATE_DATABASE_URL:'postgres://ep-demo.region.neon.tech/kynetra_search'},
  {KYNETRA_PRODUCTION_INDEX_TARGET:'ep-other.region.neon.tech/kynetra'}]){
  assert.equal(target({...env,...bad}),undefined);
  assert.equal(sweepAuthorized(req,{...env,...bad}),false);
 }
 for(const bad of [{CRON_SECRET:''},{CRON_SECRET:'short'},{KYNETRA_ADMIN_TOKEN:env.CRON_SECRET}])
  assert.equal(sweepAuthorized(req,{...env,...bad}),false);
 assert.equal(sweepAuthorized({...req,method:'POST'},env),false);
 assert.equal(sweepAuthorized({method:'GET',headers:{}},env),false);
 assert.equal(sweepAuthorized({method:'GET',headers:{authorization:'Bearer other'}},env),false);
});
test('hosted maintenance expires only out-of-window UTC counts on a quiet or capped day',async()=>{
 const app=await testServer({discovery:true});
 try{
  const q=app.db.query,plan={name:(await q('SELECT current_database() name')).rows[0].name};
  const run=()=>assert.fail('cleanup must not launch a model');
  const seed=()=>q(`INSERT INTO discovery.metrics(day,topic,hits)
   SELECT (now() AT TIME ZONE 'UTC')::date-age,'geography',1 FROM unnest(ARRAY[0,29,30,90]) a(age)
   ON CONFLICT DO NOTHING`);
  const counts=async()=>Number((await q('SELECT count(*) n FROM discovery.metrics')).rows[0].n);
  await seed();
  await drain(q,{name:'wrong'},run);assert.equal(await counts(),4);
  await drain(q,plan,run);assert.equal(await counts(),2);
  assert.equal((await q('SELECT seconds FROM discovery.worker_budget')).rows[0].seconds,0);
  await seed();
  await q('UPDATE discovery.worker_budget SET seconds=240');
  await q('UPDATE discovery.settings SET enabled=false');
  await drain(q,plan,run);assert.equal(await counts(),2);
  assert.equal((await q('SELECT seconds FROM discovery.worker_budget')).rows[0].seconds,240);
  const {status}=await manageSearch(app.db,{operation:'status'});
  assert.equal(status.seconds_left,0);assert.equal(status.reader,false);
  assert.equal((await q("SELECT min(day)=(now() AT TIME ZONE 'UTC')::date-29 AS boundary FROM discovery.metrics")).rows[0].boundary,true);
 }finally{await app.close()}
});
test('missing production topics can start a capped drain with no pending notices',async()=>{
 const app=await testServer({discovery:true});
 try{
  const q=app.db.query,plan={name:(await q('SELECT current_database() name')).rows[0].name,production:true};
  let calls=0;
  const run=async(_,seconds)=>{calls++;assert.ok(seconds<=150)};
  await drain(q,plan,run);
  assert.equal(calls,1);
  await q('UPDATE discovery.worker_budget SET seconds=240');
  await drain(q,plan,run);
  assert.equal(calls,1);
 }finally{await app.close()}
});

test('backfill starts with new open publications and preserves the older queue',async()=>{
 const app=await testServer({discovery:true});
 try{
  const q=app.db.query;
  await q(`INSERT INTO opportunities(id,title,kind,description,state,publish_at)
    SELECT gen_random_uuid(),title,'project','notice',status,now()-delay
    FROM (VALUES ('archived','archived',interval '1 minute'),('new','published',interval '1 hour'),
                 ('old','published',interval '1 day'),('scheduled','published',interval '-1 day')) x(title,status,delay)`);
  const next=async()=>(await q('select title from opportunities where id=('+nextJob+')')).rows[0].title;
  assert.equal(await next(),'new');
  await q("UPDATE opportunities SET state='draft' WHERE title='new'");
  assert.equal(await next(),'old');
  await q("UPDATE opportunities SET state='draft' WHERE title='old'");
  assert.equal(await next(),'archived');
 }finally{await app.close()}
});

test('Supabase workers require a pinned tenant, isolated database and session connection',()=>{
 const ref='abcdefghijklmnopqrst',host='aws-0-ap-southeast-1.pooler.supabase.com';
 const url='postgres://worker.'+ref+':example@'+host+':6543/app_search';
 const pin='db.'+ref+'.supabase.co/app_search';
 const env={VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'feature/hybrid-ai-search',
  KYNETRA_INDEX_TARGET:pin,DATABASE_URL:url+'?sslmode=disable#ignored'};
 assert.deepEqual(target(env),{name:'app_search',url:url.replace(':6543',':5432')});
 const direct='postgresql://worker:example@'+pin;
 assert.equal(target({...env,DATABASE_URL:direct}).url,direct.replace('/app_search',':5432/app_search'));
 for(const bad of [url.replace(ref,'zzzzzzzzzzzzzzzzzzzz'),url.replace(host,host+'.invalid'),
  url.replace(':6543',':1234'),url.replace('app_search','postgres'),url.replace('worker.'+ref,'worker'),
  url.replace('postgres:', 'https:'),direct.replace('.co/', '.co:6543/')])
  assert.equal(target({...env,DATABASE_URL:bad}),undefined);
 const prod={VERCEL_ENV:'production',VERCEL_GIT_REPO_OWNER:'premangshumal-cyber',
  VERCEL_GIT_REPO_SLUG:'kynetra-blogs',VERCEL_GIT_COMMIT_REF:'main',
  KYNETRA_PRODUCTION_INDEX_TARGET:pin.replace('app_search','kynetra'),
  KYNETRA_CANDIDATE_DATABASE_URL:url.replace('app_search','kynetra')};
 assert.equal(target(prod).production,true);
 assert.equal(target({...prod,DATABASE_URL:url}),undefined);
 assert.equal(target({...prod,KYNETRA_PRODUCTION_INDEX_TARGET:pin}),undefined);
});
