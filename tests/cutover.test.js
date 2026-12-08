import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {cutover} from '../lib/cutover.js';
import {digest} from '../lib/backup.js';

test('production preparation verifies a byte-for-byte recovery copy and activation refuses a concurrent edit', async()=>{
 const pg=new PGlite();
 const db={query:pg.query.bind(pg),transaction:fn=>pg.transaction(tx=>fn(tx.query.bind(tx)))};
 const source={articles:[{id:'a',slug:'field',title:'Field notes',html:'<p>নদী</p>',status:'published'}],ads:[],version:5};
 const raw=Buffer.from(JSON.stringify(source,null,2));
 const blobs=new Map([['state',raw]]);
 let revision=1,intervene=false;
 const store={
  head:async()=>({etag:String(revision)}),
  get:async key=>blobs.has(key)?{statusCode:200,stream:new Response(blobs.get(key)).body}:null,
  put:async(key,value,options)=>{
   if(key==='state'){
    if(intervene){revision++;blobs.set(key,Buffer.from(JSON.stringify({...source,version:6})));intervene=false}
    if(options.ifMatch!==String(revision))throw Error('Stale writer');
    revision++;
   }else if(blobs.has(key))throw Error('Existing backup');
   blobs.set(key,Buffer.from(value));
  }
 };
 const run=mode=>cutover({db,store,path:'state',recoveryPrefix:'backup/',mode,log(){}});
 try{
  await pg.exec(await readFile(new URL('../db/schema.sql',import.meta.url),'utf8'));
  await run('prepare');
  assert.deepEqual(blobs.get('backup/'+digest(raw)+'.json'),raw);
  assert.deepEqual(blobs.get('state'),raw);
  intervene=true;
  await assert.rejects(run('activate'),/Stale writer/);
  assert.equal(JSON.parse(blobs.get('state')).version,6);
  await assert.rejects(run('activate'),/Candidate differs/);
  // Restore the fixture to its original bytes to exercise the uncontended path.
  blobs.set('state',raw);revision++;
  await run('activate');
  assert.equal(JSON.parse(blobs.get('state')).kynetraCutover,digest(raw));
  await run('activate');
  assert.equal((await db.query('SELECT document FROM articles')).rows[0].document.title,'Field notes');
 }finally{await pg.close()}
});
