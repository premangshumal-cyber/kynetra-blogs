import {PGlite} from '@electric-sql/pglite';
import {vector} from '@electric-sql/pglite-pgvector';
import {readFile,mkdtemp,rm,symlink,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {model} from '../../lib/discovery/model.js';
import {digest} from './prepare.mjs';
import assert from 'node:assert/strict';
import {validateSource,mediaReader} from './download.mjs';
import {changeTerm} from '../../lib/opportunities.js';
import {runBatch} from './run.mjs';
import {applySnapshot,makeSnapshot} from '../../lib/web-recovery.js';
import {manageSearch} from '../../lib/discovery/admin.js';
for(const url of ['http://university.ac.in/a.pdf','https://127.0.0.1/','https://user@university.ac.in/a.pdf','https://kynetra.in/studio','https://other.org/test.pdf'])assert.throws(()=>validateSource(url));
assert.equal(validateSource('https://university.ac.in/notice.pdf').protocol,'https:');
assert.throws(()=>mediaReader('relative'));
const dir=await mkdtemp(join(tmpdir(),'kynetra-media-'));
try{
 const pdf=Buffer.from('%PDF-staged-test'),id=digest(pdf)+'.pdf';
 const url='https://kynetra.in/api/media?id='+id,file=join(dir,id);
 const read=mediaReader(dir);
 await assert.rejects(read(url),{code:'ENOENT'});
 await writeFile(file,'other content');
 await assert.rejects(read(url),/mismatch/);
 await writeFile(file,pdf);
 assert.deepEqual(await read(url),pdf);
 await assert.rejects(read('https://kynetra.in/api/media?id=../other'));
 if(process.platform!=='win32'){
  await symlink(file,join(dir,'a'.repeat(64)+'.pdf'));
  await assert.rejects(read('https://kynetra.in/api/media?id='+'a'.repeat(64)+'.pdf'),{code:'ELOOP'});
 }
}finally{await rm(dir,{recursive:true,force:true})}
const db=new PGlite({extensions:{vector}}),q=db.query.bind(db);
try{
 for(const file of ['schema','discovery'])await db.exec(await readFile(new URL('../../db/'+file+'.sql',import.meta.url),'utf8'));
 await q("INSERT INTO opportunities(id,title,kind,region,description,state,publish_at,source_url) SELECT gen_random_uuid(),'A job','project','Gujarat','Research',state,now(),source FROM (VALUES ('published',''),('draft',''),('published','https://example.ac.in/a.pdf')) s(state,source)");
 let calls=0;
 const encode=async()=>{calls++;return [1,...Array(383).fill(0)]};
 const unavailable=async()=>{throw Error('fixture')};
 await runBatch(q,encode,unavailable,3);
 const panel=async()=>(await manageSearch({query:q},{operation:'status'})).status;
 const summary=await panel();
 assert.equal(summary.indexed,2);assert.equal(summary.partial,1);
 assert.equal(summary.missing,1);
 await assert.rejects(runBatch(q,encode,unavailable,11));
 const busy=await runBatch((sql,args)=>sql.includes('pg_try_advisory_lock')?{rows:[{acquired:false}]}:q(sql,args),encode,unavailable);
 assert.equal(busy.busy,true);
 const before=calls;
 await runBatch(q,encode,unavailable,2);
 assert.equal(calls,before);
 await q("UPDATE opportunities SET title='Updated',revision=2 WHERE state='published' AND source_url=''");
 assert.equal((await panel()).pending,1);
 await runBatch(q,async()=>{throw Error('model offline')},unavailable,1);
 assert.equal((await panel()).failed,1);
 assert.equal((await panel()).indexed,1,'old revision must not count');
 const id=(await q("SELECT id FROM discovery.jobs WHERE state='failed'")).rows[0].id;
 const interrupted=async n=>q("UPDATE discovery.jobs SET state='running',last_attempt=now()-interval '21 minutes',attempts=$2,lease=gen_random_uuid() WHERE id=$1",[id,n]);
 await interrupted(1);
 assert.equal((await panel()).stale,1);
 assert.equal((await runBatch(q,encode,unavailable,1)).indexed,1);
 await interrupted(3);
 assert.equal((await runBatch(q,encode,unavailable,1)).indexed,0);
 assert.equal((await panel()).failed,1);
 await manageSearch({query:q},{operation:'retry'});
 await runBatch(q,encode,unavailable,2);
 assert.equal((await panel()).failed,0);
 const term=(await q("INSERT INTO opportunity_terms(kind,name) VALUES('subject','Test river topic') RETURNING id")).rows[0];
 await q('INSERT INTO opportunity_links VALUES($1,$2)',[id,term.id]);
 await changeTerm(q,{...term,kind:'subject',name:'Updated river topic'});
 assert.equal((await panel()).pending,1);
 const race=await runBatch(q,async()=>{
  await q("UPDATE opportunities SET revision=revision+1,title='Newer' WHERE id=$1",[id]);
  return encode();
 },unavailable,1);
 assert.equal(race.superseded,1);
 assert.equal((await panel()).pending,1);
 assert.equal((await runBatch(q,encode,unavailable,1)).indexed,1);
 const backup=await makeSnapshot(q);
 await db.transaction(tx=>applySnapshot(tx.query.bind(tx),backup));
 assert.equal((await panel()).pending,2);
 assert.equal((await panel()).indexed,0);
 const target=(await q("SELECT id FROM opportunities WHERE state='published' AND source_url=''")).rows[0].id;
 await assert.rejects(runBatch(q,encode,unavailable,1,''),/UUID/);
 await q("INSERT INTO discovery.metrics(day,topic,hits) VALUES(current_date-90,'fixture',1)");
 await q('DELETE FROM discovery.topics');
 assert.equal((await runBatch(q,encode,unavailable,10,target)).indexed,1);
 assert.equal((await panel()).pending,1);
 assert.equal((await panel()).topics,0);
 assert.equal((await q('SELECT * FROM discovery.metrics')).rows.length,1);
 const after=calls;
 assert.equal((await runBatch(q,encode,unavailable,1,target)).indexed,0);
 assert.equal(calls,after);
 assert.equal((await panel()).pending,1);
 // Fresh offline imports must receive the same weekly schedule as queued imports.
 const file=(await q("SELECT id,revision FROM opportunities WHERE state='published' AND source_url<>''")).rows[0];
 const hash=(await q("SELECT hash FROM discovery.parts LIMIT 1")).rows[0].hash;
 const payload={model,documents:[{...file,digest:'a'.repeat(64),parts:[{page:1,hash}]}]};
 await q('SELECT discovery.ingest($1::jsonb)',[JSON.stringify(payload)]);
 const state=async()=>(await q(`SELECT j.attempts,j.state,j.retry_at>=j.last_attempt+interval '7 days' weekly,
  (SELECT count(*)::int FROM discovery.parts p WHERE p.id=j.id AND p.revision=j.revision AND page>0) pages
  FROM discovery.jobs j WHERE j.id=$1`,[file.id])).rows[0];
 assert.deepEqual(await state(),{attempts:0,state:'ready',weekly:true,pages:1});
 const due=()=>q("UPDATE discovery.jobs SET retry_at=now() WHERE id=$1",[file.id]);
 await due();
 assert.equal((await runBatch(q,encode,unavailable,1,file.id)).failed,1);
 await due();
 assert.equal((await runBatch(q,encode,unavailable,1,file.id)).partial,1);
 assert.deepEqual(await state(),{attempts:2,state:'partial',weekly:false,pages:1});
 await q("UPDATE opportunities SET revision=revision+1 WHERE id=$1",[file.id]);
 assert.equal((await runBatch(q,encode,unavailable,1,file.id)).partial,1);
 assert.equal((await state()).pages,0,'never reuse a previous revision');
 console.log('Worker queue, deduplication, backoff, retry, private isolation and disposable snapshot restore passed.');
}finally{await db.close()}

import {blankRaster} from './blank.mjs';
import {scope} from './preview.mjs';
import {auditObjects} from './rehearse.mjs';
const white=Buffer.concat([Buffer.from('P5\n1200 1600\n255\n'),Buffer.alloc(1200*1600,255)]);
assert.ok(blankRaster(white));
assert.ok(!blankRaster(white.subarray(0,-1)));
white[white.length-1]=254;
assert.ok(!blankRaster(white));
const sha='a'.repeat(40),host='ep-unit.example.neon.tech';
const env={VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_SHA:sha,VERCEL_GIT_COMMIT_REF:'feature/hybrid-ai-search',
 KYNETRA_SEARCH_DRILL:[sha,host,'test_search','b'.repeat(64)].join(':'),
 DATABASE_URL:'postgres://ep-unit-pooler.example.neon.tech/test_search?sslmode=require'};
assert.equal(scope(env).url,'postgres://'+host+'/test_search');
for(const override of [{VERCEL_ENV:'production'},{VERCEL_GIT_COMMIT_REF:'main'},{VERCEL_GIT_COMMIT_SHA:'b'.repeat(40)}])
 assert.equal(scope({...env,...override}),undefined);
for(const url of ['postgres://ep-other.example.neon.tech/test_search','postgres://'+host+'/other'])
 assert.throws(()=>scope({...env,DATABASE_URL:url}));
const path='kynetra-v2/example',content=Buffer.from('sample');
const expected=digest(JSON.stringify([{path,size:6,sha256:digest(content)}]));
const api={list:async({prefix})=>({blobs:path.startsWith(prefix)?[{pathname:path,size:6,etag:'version'}]:[]}),
 get:async()=>({statusCode:200,stream:[content]})};
assert.deepEqual(await auditObjects(expected,api),{objects:1,bytes:6,match:true});
assert.equal((await auditObjects('x',api)).match,false);
await assert.rejects(auditObjects(expected,{...api,get:async()=>({statusCode:200,stream:[]})}),/Incomplete/);
console.log('Preview scope, inventory and blank page controls passed.');
const {seal}=await import('./seal.mjs');
const {generateKey,readMessage,decrypt}=await import('openpgp');
const {gunzipSync}=await import('node:zlib');
const pair=await generateKey({type:'rsa',rsaBits:3072,userIDs:[{name:'Test'}],format:'object'});
await assert.rejects(seal(pair.privateKey,api),/Public recipient/);
const packet=await seal(pair.publicKey,api);
assert.equal(packet.checksum,digest(packet.packet));
const restored=await decrypt({message:await readMessage({binaryMessage:packet.packet}),decryptionKeys:pair.privateKey,format:'binary'});
assert.equal(JSON.parse(gunzipSync(restored.data)).entries[0].data,content.toString('base64'));
console.log('Private recovery packet passed.');
