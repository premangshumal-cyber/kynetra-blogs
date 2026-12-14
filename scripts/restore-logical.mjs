// Offline verification of the encrypted Neon table archive. No remote database URL is accepted.
import {PGlite} from '@electric-sql/pglite';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const exec=promisify(execFile);
const [archive,target]=process.argv.slice(2);
if(!archive||!target)throw Error('Provide an archive directory and a new local restoration directory');
const m=JSON.parse(await readFile(join(archive,'manifest.json'),'utf8'));
const ident=s=>{if(!/^[a-z_][a-z0-9_]*$/.test(s))throw Error('Invalid SQL identifier');return '"'+s+'"'};
const checksum=s=>createHash('sha256').update(s).digest('hex');
async function unpack(p){
 let data;
 if(process.env.KYNETRA_RECOVERY_READER){
  // Trusted local decryptor. It receives one ciphertext path and writes plaintext only to this process.
  data=(await exec(process.env.KYNETRA_RECOVERY_READER,[resolve(archive,p.name+'.gpg')],{encoding:'utf8',maxBuffer:128*1024*1024})).stdout;
 }else{
  data=(await exec('gpg',['--batch','--quiet','--decrypt',resolve(archive,p.name+'.gpg')],{encoding:'utf8',maxBuffer:128*1024*1024})).stdout;
 }
 if(checksum(data)!==p.digest)throw Error('Backup integrity failure: '+p.name);
 const rows=JSON.parse(data);
 if(rows.length!==p.entries)throw Error('Archive row count mismatch');
 return rows;
}
await mkdir(target,{mode:0o700});
const pg=await PGlite.create(resolve(target));
try{
 await pg.exec(await readFile(join(archive,'schema.sql'),'utf8'));
 const tables=m.packets.filter(p=>!p.name.startsWith('_'));
 const catalog=await pg.query("SELECT tablename FROM pg_tables WHERE schemaname='public'");
 if(catalog.rows.map(r=>r.tablename).sort().join()!==tables.map(p=>p.name).sort().join())throw Error('Archive/schema table mismatch');
 // Restore parents first, then dependent rows. The only pre-existing rows are the two schema seeds in this new local database.
 const parents=['studio_users','articles','opportunity_terms','opportunities'];
 const ordered=[...new Set([...parents,...tables.map(p=>p.name)])];
 await pg.transaction(async tx=>{
  await tx.exec("SET LOCAL TIME ZONE 'UTC'; DELETE FROM content_clock; DELETE FROM appearance");
  for(const name of ordered){
   const p=tables.find(x=>x.name===name);const rows=await unpack(p);
   if(rows.length)await tx.query('INSERT INTO '+ident(name)+' OVERRIDING SYSTEM VALUE SELECT * FROM jsonb_populate_recordset(NULL::'+ident(name)+',$1::jsonb)',[JSON.stringify(rows)]);
   const result=await tx.query("SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text COLLATE \"C\"),'[]'::jsonb)::text AS data FROM "+ident(name)+" t");
   if(checksum(result.rows[0].data)!==p.digest)throw Error('Restored row digest mismatch: '+name);
  }
  const sequences=await unpack(m.packets.find(x=>x.name==='_sequences'));
  for(const s of sequences)if(s.last_value!=null)await tx.query('SELECT setval($1,$2,true)',[s.sequencename,s.last_value]);
  const localSequences=await tx.query("SELECT sequencename,last_value FROM pg_sequences WHERE schemaname='public' ORDER BY sequencename");
  if(localSequences.rows.length!==sequences.length||sequences.some((s,i)=>s.sequencename!==localSequences.rows[i].sequencename||String(s.last_value)!==String(localSequences.rows[i].last_value)))throw Error('Sequence verification failed');
  const queries={
   _columns:"SELECT table_name,ordinal_position,column_name,data_type,udt_name,is_nullable,column_default,identity_generation FROM information_schema.columns WHERE table_schema='public' ORDER BY table_name,ordinal_position",
   _indexes:"SELECT indexname,indexdef FROM pg_indexes WHERE schemaname='public' ORDER BY indexname",
   _constraints:"SELECT r.relname AS tablename, conname AS name, pg_get_constraintdef(c.oid) AS definition FROM pg_constraint c JOIN pg_class r ON r.oid=c.conrelid WHERE r.relnamespace='public'::regnamespace AND c.contype<>'n' ORDER BY tablename,name"};
  for(const [key,sql] of Object.entries(queries)){
   const live=await unpack(m.packets.find(x=>x.name===key)),local=(await tx.query(sql)).rows;
   if(local.length!==live.length||live.some((r,i)=>Object.keys(r).some(k=>String(r[k])!==String(local[i][k]))))throw Error('Restored catalogue differs: '+key);
  }
 });
 console.log(JSON.stringify({tables:tables.length,rows:tables.reduce((a,p)=>a+p.entries,0),verified:'row counts, SHA-256, sequences, columns, indexes and constraints'}));
}finally{await pg.close()}
