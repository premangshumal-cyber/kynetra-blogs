import {createHash} from 'node:crypto';
import {readFile,readdir} from 'node:fs/promises';
import {join} from 'node:path';

const digest=value=>createHash('sha256').update(value).digest('hex');
// Canonical ordering independent of filesystem enumeration or generation order.
export const releaseRevision=files=>digest(JSON.stringify(Object.keys(files).sort().map(name=>[name,files[name]])));
export async function verifyReleaseSeal(root){
 const files=Object.create(null);
 async function walk(dir,prefix=''){
  for(const entry of await readdir(dir,{withFileTypes:true})){
   const name=prefix+entry.name,path=join(dir,entry.name);
   if(!/^[a-zA-Z0-9_./%-]+$/.test(name)||name.includes('..'))throw Error('Unsafe release entry');
   if(entry.isDirectory()){await walk(path,name+'/');continue}
   if(!entry.isFile())throw Error('Release contains a non-regular file');
   if(name==='_release.json')continue;
   const bytes=await readFile(path);
   if(bytes.length>25*1024*1024)throw Error('Release file budget exceeded');
   files[name]=digest(bytes);
   if(Object.keys(files).length>=19000)throw Error('Release file count exceeds budget');
  }
 }
 const receipt=JSON.parse(await readFile(join(root,'_release.json'),'utf8'));
 if(receipt.sealVersion!==1||!['staging','production'].includes(receipt.audience))throw Error('Unsupported release seal; regenerate the artifact');
 await walk(root);
 if(receipt.files!==Object.keys(files).length+1||receipt.revision!==releaseRevision(files))throw Error('Release seal mismatch');
 const map=JSON.parse(await readFile(join(root,'_data','notices.json'),'utf8'));
 const ids=Object.keys(map).sort();
 if(receipt.notices!==ids.length||receipt.publicIdSha256!==digest(JSON.stringify(ids)))throw Error('Release public ID receipt mismatch');
 if(receipt.media!==Object.keys(files).filter(name=>name.startsWith('media/')).length)throw Error('Release media receipt mismatch');
 return receipt;
}
