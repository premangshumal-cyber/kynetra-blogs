// Optional one-build recovery drill. Only ciphertext leaves the build process.
// A separately provisioned empty slot on the paired preview is required.
import postgres from 'postgres';
import {createMessage,encrypt,readKey} from 'openpgp';
import {gzipSync} from 'node:zlib';
import {get,list} from '@vercel/blob';
import {digest} from './prepare.mjs';
import {target} from '../../lib/discovery/background.js';
import {auditObjects} from './rehearse.mjs';

export async function seal(key,api={get,list}){
 if(key.isPrivate())throw Error('Public recipient required');
 const entries=[];
 const report=await auditObjects(null,api,(meta,data)=>{
  const id=meta.path.match(/\/media\/([a-f0-9]{64})\./)?.[1];
  if(id&&id!==meta.sha256)throw Error('Media mismatch');
  entries.push({...meta,data:data.toString('base64')});
 });
 const plain=gzipSync(Buffer.from(JSON.stringify({format:'kynetra-object-recovery/1',entries})));
 const packet=Buffer.from(await encrypt({message:await createMessage({binary:plain}),encryptionKeys:key,format:'binary'}));
 return {packet,checksum:digest(packet),objects:report.objects,bytes:report.bytes};
}

export async function capture(env){
 const plan=target(env),[sha,recipient]=String(env.KYNETRA_SEAL_ONCE||'').split(':');
 if(env.VERCEL_ENV!=='preview'||!plan||sha!==env.VERCEL_GIT_COMMIT_SHA||!/^([a-f0-9]{40})$/.test(sha))return;
 const key=await readKey({binaryKey:Buffer.from(recipient,'base64')});
 const sql=postgres(plan.url,{max:1,ssl:'verify-full',prepare:false,connect_timeout:10});
 try{
  const [slot]=await sql`SELECT checksum FROM discovery.recovery_slot WHERE current_database()=${plan.name}
   AND job=${sha} AND recipient=${key.getFingerprint()}`;
  if(!slot)throw Error('No matching slot');
  if(slot.checksum)return;
  const {packet,checksum,objects,bytes}=await seal(key);
  const [ok]=await sql`UPDATE discovery.recovery_slot SET packet=${packet},checksum=${checksum},objects=${objects},bytes=${bytes}
   WHERE job=${sha} AND recipient=${key.getFingerprint()} AND packet IS NULL RETURNING encode(sha256(packet),'hex') AS actual`;
  if(ok?.actual!==checksum)throw Error('Ciphertext verification failed');
  console.log('Sealed and verified private objects',objects,bytes);
 }finally{await sql.end({timeout:5})}
}
