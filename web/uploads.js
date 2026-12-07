import {sha256} from '@noble/hashes/sha2.js';
import {bytesToHex} from '@noble/hashes/utils.js';
import {put,createMultipartUpload,uploadPart,completeMultipartUpload} from '@vercel/blob/client';
import {getLocal,setLocal,removeLocal} from './local.js';
const partSize=8*1024*1024;
export async function originalFile(file,extension){
 if(file.size>200*1024*1024 || !file.size || !file.name.toLowerCase().endsWith('.'+extension))throw Error('Select a matching document up to 200 MiB.');
 const header=new Uint8Array(await file.slice(0,5).arrayBuffer());
 if(extension==='pdf'?String.fromCharCode(...header)!=='%PDF-':header[0]!==0x50||header[1]!==0x4b)throw Error('Unexpected document format');
 const hash=sha256.create(),reader=file.stream().getReader();
 try{while(true){const {value,done}=await reader.read();if(done)break;hash.update(value)}}finally{reader.releaseLock()}
 const id=bytesToHex(hash.digest())+'.'+extension;
 await setLocal('media',id,file.slice(0,file.size,extension==='pdf'?'application/pdf':'application/vnd.openxmlformats-officedocument.wordprocessingml.document'));
 return '/api/media?id='+id;
}
export async function transfer(id,blob,signal,onProgress){
 const r=await fetch('/api/media',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,size:blob.size}),signal});
 if(!r.ok)throw Error('Asset authorisation failed. Your draft is saved locally.');
 const ticket=await r.json();
 if(ticket.exists){await removeLocal('transfers',id);return}
 if(['127.0.0.1','localhost'].includes(location.hostname)&&ticket.localUpload==='/__test_object/'+id){
  const stored=await fetch(ticket.localUpload,{method:'PUT',body:blob,signal});if(!stored.ok)throw Error('Local asset transfer failed');return;
 }
 const confirm=async()=>{const ack=await fetch('/api/media',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,size:blob.size}),signal});if(!ack.ok||!(await ack.json()).exists)throw Error('Uploaded asset could not be verified. Save again to retry.')};
 const common={access:'private',token:ticket.token,contentType:blob.type,abortSignal:signal};
 if(blob.size<=partSize){await put(ticket.pathname,blob,{...common,onUploadProgress:p=>onProgress(p.loaded)});await confirm();return}
 let state=await getLocal('transfers',id);
 if(!state||state.pathname!==ticket.pathname||state.started<Date.now()-23*3600000){
  const session=await createMultipartUpload(ticket.pathname,common);
  state={key:session.key,uploadId:session.uploadId,pathname:ticket.pathname,parts:[],started:Date.now()};await setLocal('transfers',id,state);
 }
 const upload={...common,key:state.key,uploadId:state.uploadId};
 for(let i=state.parts.length;i*partSize<blob.size;i++){
  const part=blob.slice(i*partSize,(i+1)*partSize);
  const result=await uploadPart(ticket.pathname,part,{...upload,partNumber:i+1,onUploadProgress:p=>onProgress(i*partSize+p.loaded)});
  state.parts.push(result);await setLocal('transfers',id,state);onProgress(Math.min(blob.size,(i+1)*partSize));
 }
 await completeMultipartUpload(ticket.pathname,state.parts,upload);await confirm();await removeLocal('transfers',id);
}

