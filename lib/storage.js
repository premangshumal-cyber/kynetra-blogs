import {get,put} from '@vercel/blob';
import {blank} from './content.bundle.cjs';
import {problem} from './repository.js';

export function namespace() {
  if(process.env.VERCEL_ENV==='preview') {
    const branch=process.env.VERCEL_GIT_COMMIT_REF || process.env.VERCEL_URL;
    if(!branch) throw Error('Preview namespace unavailable');
    return 'kynetra-preview/'+Buffer.from(branch).toString('base64url')+'/';
  }
  return 'kynetra-v2/';
}
export async function readLegacy(){
  const obj=await get(namespace()+'state.json',{access:'private',useCache:false});
  if(!obj)return {state:blank(),etag:null};
  if(obj.statusCode!==200)throw Error('Storage unavailable');
  return {state:JSON.parse(await new Response(obj.stream).text()),etag:obj.blob.etag};
}
export async function saveLegacy(state,etag){
  const body=JSON.stringify(state);
  if(Buffer.byteLength(body)>3000000)throw problem(413,'Legacy content store is full. Export a verified backup and migrate to PostgreSQL.');
  await put(namespace()+'state.json',body,{access:'private',contentType:'application/json',addRandomSuffix:false,allowOverwrite:!!etag,...(etag?{ifMatch:etag}:{})});
}

