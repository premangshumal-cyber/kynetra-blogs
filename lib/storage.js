import {get,head,put,BlobNotFoundError} from '@vercel/blob';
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
export async function readLegacy(forUpdate=false, provider={get,head}){
  const path=namespace()+'state.json';
  let etag=null;
  if(forUpdate){
    // Capture the storage validator BEFORE reading. A concurrent write then
    // invalidates the subsequent ifMatch, even if it arrives during the GET.
    try{etag=(await provider.head(path)).etag}
    catch(error){if(!(error instanceof BlobNotFoundError))throw error}
  }
  const obj=await provider.get(path,{access:'private',useCache:false});
  if(forUpdate && Boolean(obj)!==Boolean(etag))throw problem(409,'Content changed. Reload before saving.');
  if(!obj)return {state:blank(),etag:null};
  if(obj.statusCode!==200)throw Error('Storage unavailable');
  const state=JSON.parse(await new Response(obj.stream).text());
  if(forUpdate && state.kynetraCutover)throw problem(409,'Publishing storage changed. Reload Studio before saving.');
  return {state,etag};
}
export async function saveLegacy(state,etag){
  const body=JSON.stringify(state);
  if(Buffer.byteLength(body)>3000000)throw problem(413,'Legacy content store is full. Export a verified backup and migrate to PostgreSQL.');
  await put(namespace()+'state.json',body,{access:'private',contentType:'application/json',addRandomSuffix:false,allowOverwrite:!!etag,...(etag?{ifMatch:etag}:{})});
}

