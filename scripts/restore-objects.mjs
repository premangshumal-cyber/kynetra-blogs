// Restore to an empty local directory. File names inside the backup are untrusted.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {readMessage,readPrivateKey,decrypt} from 'openpgp';
import postgres from 'postgres';
const [source,keyfile,destination]=process.argv.slice(2);
const remote=/^[a-f0-9]{40}$/.test(source||'');
if(!source||!keyfile||!destination||(remote&&!process.env.KYNETRA_RECOVERY_READ_URL))throw Error('Provide an encrypted packet or recovery job, private key file and a new directory');
const sql=remote?postgres(process.env.KYNETRA_RECOVERY_READ_URL,{ssl:'require',max:1,prepare:false}):null;
try{
 const [r]=remote?await sql`SELECT packet,checksum,objects FROM kynetra_blob_recovery.sealed WHERE job=${source}`:[{packet:await readFile(source)}];
 const hash=b=>createHash('sha256').update(b).digest('hex');
 if(!r||(remote&&hash(r.packet)!==r.checksum))throw Error('Invalid recovery packet');
 const key=await readPrivateKey({armoredKey:await readFile(keyfile,'utf8')});
 const result=await decrypt({message:await readMessage({binaryMessage:r.packet}),decryptionKeys:key,format:'binary'});
 const m=JSON.parse(gunzipSync(Buffer.from(result.data),{maxOutputLength:64*1024*1024}));
 if(m.format!=='kynetra-object-recovery/1'||!Array.isArray(m.entries)||(remote&&m.entries.length!==r.objects))throw Error('Invalid manifest');
 const root=resolve(destination);await mkdir(root,{mode:0o700});
 for(const e of m.entries){
  if(!/^(kynetra-v2|kynetra-recovery)\//.test(e.path)||e.path.split('/').some(s=>!s||s==='.'||s==='..')||e.path.includes('\\'))throw Error('Invalid object path');
  const bytes=Buffer.from(e.data,'base64');if(bytes.length!==e.size||hash(bytes)!==e.sha256)throw Error('Invalid object bytes');
  const p=resolve(root,e.path);await mkdir(dirname(p),{recursive:true,mode:0o700});await writeFile(p,bytes,{flag:'wx',mode:0o600});
 }
 console.log('Verified and restored',m.entries.length,'objects into new local storage.');
}finally{await sql?.end()}
