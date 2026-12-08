import {createHash,randomUUID} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {put,get,list} from '@vercel/blob';
import {namespace} from './storage.js';
import {problem} from './repository.js';

// Dependency order also determines restore order. Sessions are revoked on recovery.
const tables=['content_clock','articles','campaigns','article_revisions','article_redirects','article_media','activity','studio_users','asset_grants','appearance','appearance_history','daily_counts','editorial_pages','reader_comments','opportunity_terms','opportunities','opportunity_links','verified_documents'];
const identities={article_revisions:'revision',appearance_history:'id',reader_comments:'id',opportunity_terms:'id'};
const prefix=()=>namespace()+'database-backups/';
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
export async function makeSnapshot(q){
 const data={format:'kynetra-core/1',created:new Date().toISOString(),tables:{}};
 for(const name of tables)data.tables[name]=(await q('SELECT to_jsonb(t) AS row FROM '+name+' t')).rows.map(r=>r.row);
 return data;
}
export async function writeSnapshot(data){
 const bytes=gzipSync(JSON.stringify(data)),name=data.created.replace(/[:.]/g,'-')+'_'+randomUUID()+'_'+digest(bytes)+'.json.gz';
 await put(prefix()+name,bytes,{access:'private',contentType:'application/gzip',addRandomSuffix:false,multipart:bytes.length>8*1024*1024});
 return name;
}
export async function captureBackup(db){
 const data=await db.transaction(async q=>{await q('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');return makeSnapshot(q)});
 return {name:await writeSnapshot(data)};
}
export async function backupList(){
 const names=[];let cursor;
 do{const page=await list({prefix:prefix(),cursor,limit:500});names.push(...page.blobs.map(b=>({name:b.pathname.slice(prefix().length),size:b.size})));cursor=page.hasMore?page.cursor:null}while(cursor);
 return names.sort((a,b)=>b.name.localeCompare(a.name));
}
export async function applySnapshot(q,data){
 if(data.format!=='kynetra-core/1'||!tables.every(k=>Array.isArray(data.tables?.[k])))throw problem(400,'The backup format is unavailable.');
 const {rows:[prior]}=await q('SELECT (SELECT coalesce(max(revision),0) FROM opportunities) AS notice,(SELECT version FROM content_clock WHERE singleton=1) AS content,(SELECT version FROM appearance WHERE singleton=1) AS theme,(SELECT coalesce(max(revision),0) FROM editorial_pages) AS page');
 await q('DELETE FROM studio_sessions');
 for(const name of [...tables].reverse())await q('DELETE FROM '+name);
 for(const name of tables){
  const rows=data.tables[name];
  for(let i=0;i<rows.length;i+=100){
   await q('INSERT INTO '+name+' OVERRIDING SYSTEM VALUE SELECT * FROM jsonb_populate_recordset(NULL::'+name+',$1::text::jsonb)',[JSON.stringify(rows.slice(i,i+100))]);
  }
  if(identities[name]){const id=identities[name];await q("SELECT setval(pg_get_serial_sequence('"+name+"','"+id+"'),coalesce(max("+id+"),1),count(*)>0) FROM "+name)}
 }
 // Invalidate pre-restore clients before they can write with a stale content version.
 await q("UPDATE content_clock SET version=greatest(version,$1)+1",[prior.content]);
 await q("UPDATE opportunities SET revision=greatest(revision,$1)+1",[prior.notice]);
 await q("UPDATE appearance SET version=greatest(version,$1)+1",[prior.theme]);
 await q("UPDATE editorial_pages SET revision=greatest(revision,$1)+1",[prior.page]);
}
export async function recoverBackup(db,name){
 if(typeof name!=='string'||!/^\d{4}-[\dTZ-]+_[a-f0-9-]{36}_[a-f0-9]{64}\.json\.gz$/.test(name))throw problem(400,'Choose a saved database backup.');
 const result=await get(prefix()+name,{access:'private',useCache:false});
 if(result?.statusCode!==200)throw problem(404,'Backup unavailable.');
 const bytes=Buffer.from(await new Response(result.stream).arrayBuffer());
 if(!name.endsWith('_'+digest(bytes)+'.json.gz'))throw problem(400,'Backup integrity check failed.');
 const data=JSON.parse(gunzipSync(bytes).toString());
 return db.transaction(async q=>{
  await q('LOCK TABLE '+['studio_sessions',...tables].join(',')+' IN EXCLUSIVE MODE');
  const previous=await writeSnapshot(await makeSnapshot(q));
  await applySnapshot(q,data);return {previous};
 });
}
