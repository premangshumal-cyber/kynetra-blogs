import test from 'node:test';
import {publicDirectory} from '../lib/public-directory.js';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {saveNotice,editSelected,getNotice} from '../lib/opportunities.js';
import postgres from 'postgres';
import {migrateIntoEmpty,mutate,snapshot} from '../lib/repository.js';
import {saveDesign,readDesign} from '../lib/preferences.js';

test('PostgreSQL wire driver preserves JSON objects in migration, draft saves, revisions, campaigns and themes', {
 skip: !process.env.KYNETRA_TEST_PG_PORT && 'Set KYNETRA_TEST_PG_PORT to the local CI database port'
}, async()=>{
 const sql=postgres({host:'127.0.0.1',port:Number(process.env.KYNETRA_TEST_PG_PORT),username:'pgtest',database:'postgres',password:'local-test-only',prepare:false,ssl:false});
 const schema=await readFile(new URL('../db/schema.sql',import.meta.url),'utf8');
 const rollback=new Error('Completed isolated transaction');
 try{
  await assert.rejects(sql.begin(async connection=>{
   const name='kynetra_test_'+randomUUID().replaceAll('-','');
   await connection.unsafe('CREATE SCHEMA '+name);
   await connection.unsafe('SET LOCAL search_path TO '+name);
   await connection.unsafe(schema);
   const query=async(text,params=[])=>({rows:await connection.unsafe(text,params)});
   const db={query,transaction:fn=>fn(query)};
   const assets=['a'.repeat(64)+'.png','b'.repeat(64)+'.jpg'];
   const article={id:'field',title:'নদী',slug:'field',status:'draft',html:assets.map(id=>'<img src="/api/media?id='+id+'">').join('')};
   const ad={id:'campaign',title:'Test campaign'};
   const baseline={version:1,articles:[article],ads:[ad]};
   assert.deepEqual(await migrateIntoEmpty(db,baseline),baseline);
   const state=await mutate(db,1,'saveArticle',article.id,()=>({...article,status:'published'}));
   assert.equal(state.articles[0].title,article.title);
   assert.equal(state.articles[0].html,undefined);
   assert.deepEqual((await query('SELECT asset_id FROM article_media ORDER BY asset_id')).rows.map(r=>r.asset_id),assets);
   assert.deepEqual((await query('SELECT document FROM article_revisions')).rows[0].document,article);
   await mutate(db,2,'saveAd',ad.id,()=>({...ad,title:'Updated'}));
   assert.equal((await snapshot(query)).ads[0].title,'Updated');
   await saveDesign(db,0,{width:850},true);
   assert.equal((await readDesign(query)).live.width,850);
   const admin={role:'administrator',id:null};
   const item=await saveNotice(query,{title:'Field assistant',description:'Research',kind:'project',source_url:'https://example.edu'},admin);
   await editSelected(query,[item],{state:'published',closes:'2099-10-15'},admin);
   assert.equal((await getNotice(query,item.id)).closes,'2099-10-15');
   const cache=new Map();
   const {common}=await publicDirectory(query,false,true,cache);
   assert.equal(common.ads[0].title,'Updated');
   assert.equal(common.theme.width,850);
   assert.deepEqual(common.soon,[]);
   assert.equal((await publicDirectory(query,false,false,cache)).common.entries,null);
   assert.deepEqual((await publicDirectory(query,true,false,cache)).schools,[]);
   throw rollback;
  }),error=>error===rollback);
 }finally{await sql.end()}
});
