import {bridge,remoteRows} from '../../../lib/discovery/bridge.js';
import {reconcile} from '../../../lib/discovery/sync.js';
import {model} from '../../../lib/discovery/model.js';
import pg from 'postgres';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compare} from '../compare-supabase.mjs';
import {listNotices,noticeFilters} from '../../../lib/opportunities.js';
import {rankCandidates,ranking} from '../../../lib/discovery/search.js';
const connect=database=>pg({host:'127.0.0.1',port:Number(process.env.FIXTURE_PORT),database,username:'postgres',prepare:false,onnotice:()=>{}});
assert.ok(/^5[0-9]{4}$/.test(process.env.FIXTURE_PORT||''));
const sup=connect('postgres');
const sql=name=>readFileSync('./db/'+name+'.sql','utf8');
const wrap=c=>async(text,args=[])=>({rows:await c.unsafe(text,args)});
let neon;
try{
 assert.equal((await sup.unsafe('show data_directory'))[0].data_directory,process.env.FIXTURE_ROOT+'/data');
 await sup.unsafe('create role anon;create role authenticated;create role service_role;create schema extensions');
 const migration=sql('supabase-search-preview');
 await sup.begin(tx=>tx.unsafe(migration));
 await sup.begin(tx=>tx.unsafe(sql('supabase-search-preview-revision')));
 await sup.begin(tx=>tx.unsafe(sql('supabase-bridge')));
 await assert.rejects(()=>sup.begin(tx=>tx.unsafe(migration)),/fresh, separate/);
 for(const role of ['anon','authenticated','service_role']){
  assert.equal((await sup.unsafe("select has_schema_privilege($1,'discovery','USAGE') allowed",[role]))[0].allowed,false);
 }
 await sup.unsafe('CREATE DATABASE kynetra_search');
 neon=connect('kynetra_search');
 const vector=JSON.stringify([1,...Array(383).fill(0)]);
 await neon.begin(async source=>{
  await source.unsafe(sql('schema'));await source.unsafe(sql('discovery'));
  await source.unsafe("UPDATE discovery.settings SET enabled=true");
  await sup.begin(async shadow=>{
   await shadow.unsafe('SET LOCAL search_path TO discovery, extensions, pg_catalog');
   const id='00000000-0000-4000-8000-000000000008';
   for(const connection of [source,shadow]){
    await connection.unsafe("insert into opportunities(id,title,kind,region,description,extracted_text,revision,publish_at,state,metadata) values($1,'Geography PhD','phd','Delhi','Geography PhD admission','',1,now(),'published','{}')",[id]);
    await connection.unsafe("insert into discovery.topics values('geography',$1)",[vector]);
    await connection.unsafe("insert into discovery.passages(hash,body,embedding) values(encode(sha256(convert_to('Geography','UTF8')),'hex'),'Geography',$1)",[vector]);
    if(connection===source)await source.unsafe("insert into discovery.jobs(id,revision,state) values($1,1,'ready')",[id]);
    await connection.unsafe("insert into discovery.parts select $1,1,1,2,hash from discovery.passages",[id]);
   }
   const a=wrap(source),b=wrap(shadow),f={q:'PhD in Geography'};
   const env={VERCEL_ENV:'preview',KYNETRA_SEARCH_COMPARISON:'supabase',VERCEL_GIT_REPO_OWNER:'premangshumal-cyber',VERCEL_GIT_REPO_SLUG:'kynetra-blogs',
    VERCEL_GIT_COMMIT_REF:'feature/hybrid-ai-search',DATABASE_URL:'postgresql://ep-local.neon.tech/kynetra_search',
    KYNETRA_INDEX_TARGET:'ep-local.neon.tech/kynetra_search',KYNETRA_PREVIEW_API_KEY:'test',
    KYNETRA_RANK_TOKEN:'1'.repeat(64),KYNETRA_SYNC_TOKEN:'2'.repeat(64)};
   assert.equal(bridge({...env,VERCEL_ENV:'production'},'rank'),undefined);
   assert.equal(bridge({...env,VERCEL_GIT_COMMIT_REF:'other'},'sync'),undefined);
   await shadow.unsafe("insert into kynetra_bridge.control(reader,writer,active) values(sha256(convert_to(repeat('1',64),'UTF8')),sha256(convert_to(repeat('2',64),'UTF8')),true)");
   const fake=async(url,options)=>{
    assert.match(url,/supabase.co\/rest/);
    const payload=JSON.parse(options.body).payload;
    await shadow.unsafe("select set_config('request.headers',$1,true)",[JSON.stringify(options.headers)]);
    await shadow.unsafe("set local role anon");
    const [r]=await shadow.unsafe("select public.kynetra_search_preview($1::text::jsonb) x",[JSON.stringify(payload)]);
    await shadow.unsafe("reset role");return {ok:true,json:()=>r.x};
   };
   const rpc=bridge(env,'rank',fake),sync=bridge(env,'sync',fake);
   await assert.rejects(()=>rpc('sync'));
   await assert.rejects(()=>sync('rank'));
   const search=async()=>(await rankCandidates(a,f,noticeFilters,undefined,rpc)).ranks;
   assert.deepEqual(await search(),await search());
   assert.equal((await search())[0].id,id);
   assert.equal(await reconcile({query:a},sync),0);
   await shadow.unsafe('delete from discovery.opportunities');
   await assert.rejects(search,/Coverage/);
   assert.equal(await reconcile({query:a},sync),1);
   assert.equal((await search())[0].id,id);
   await shadow.unsafe("update discovery.parts set page=4");
   await assert.rejects(search,/Stale/);
   assert.equal(await reconcile({query:a},sync),1);
   assert.equal((await search())[0].id,id);
   const all=await compare(a,b);assert.equal(all.length,18);
   const results=await compare(a,b,[f,{q:'ভূগোলে পিএইচডি'},{q:'भूगोल में पीएचडी'}]);
   assert.deepEqual(results.map(x=>x.total),[1,1,1]);
   const settings=(await shadow.unsafe('select enabled from discovery.settings'))[0];
   assert.equal(settings.enabled,false);
   await assert.rejects(()=>compare(a,async()=>({rows:[{model:'unexpected'}]}),[f]));
   const {ranks}=await rankCandidates(b,f,noticeFilters);
   for(const clause of ["state='draft'","state='deleted'","state='published',publish_at=now()+interval '1 day'","publish_at=now(),revision=2"]){
    await source.unsafe('update opportunities set '+clause+' where id=$1',[id]);
    const res=await listNotices(a,{...f,[ranking]:ranks});assert.equal(res.items.length,0);
   }
   await assert.rejects(()=>compare(a,b,[f]));
   assert.equal(await reconcile({query:a},sync),1);
   assert.equal((await sync('manifest')).rows.length,0);
   assert.equal((await shadow.unsafe('select count(*)::int n from discovery.passages'))[0].n,0);
   await assert.rejects(()=>shadow.savepoint(async t=>{
    await t.unsafe("select set_config('request.headers','{}',true)");
    await t.unsafe("select public.kynetra_search_preview('{}')");
   }),e=>e.code==='42501');
   await assert.rejects(()=>shadow.savepoint(async t=>{
    await t.unsafe("select set_config('request.headers',$1,true)",[JSON.stringify({'x-kynetra-auth':env.KYNETRA_RANK_TOKEN})]);
    await t.unsafe("select public.kynetra_search_preview($1::text::jsonb)",[JSON.stringify({model,action:'sync'})]);
   }),e=>e.code==='42501');
   console.log('Restricted gateway, compact scores, cache, snapshot repair and withdrawal cleanup passed.');
   console.log('Separate DB parity passed. Stale revision, withdrawal, deleted, scheduled hidden. Divergence detected.');
   throw new Error('ROLLBACK_FIXTURE');
  })
 })
}catch(e){if(e.message!=='ROLLBACK_FIXTURE')throw e;assert.equal((await sup.unsafe('select count(*)::int n from discovery.parts'))[0].n,0)}
finally{await neon?.end();await sup.end()}
