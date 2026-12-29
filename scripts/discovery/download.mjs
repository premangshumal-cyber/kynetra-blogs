import {createHash} from 'node:crypto';
import {open,constants} from 'node:fs/promises';
import {isAbsolute,join} from 'node:path';
import {get} from 'node:https';
import {lookup} from 'node:dns/promises';
import ipaddr from 'ipaddr.js';
const official=/^(?:[a-z0-9-]+\.)+(?:edu|ac|res|gov)\.in$|^(?:aiimsbhubaneswar\.nic\.in|jmicoe\.in|home\.pspcl\.in|kynetra\.in)$/;
export function validateSource(url){
 const u=new URL(url);
 if(u.protocol!=='https:'||u.port||u.username||u.password||!official.test(u.hostname)||
    (u.hostname==='kynetra.in'&&!/^\/api\/media\?id=[a-f0-9]{64}\.pdf$/.test(u.pathname+u.search))||
    (u.hostname!=='kynetra.in'&&!/\.pdf$/i.test(u.pathname)))throw Error('Unapproved source');
 return u;
}
export async function download(url){
 const u=validateSource(url);
 const {address,family}=await lookup(u.hostname,{family:4});
 if(ipaddr.process(address).range()!=='unicast')throw Error('Non-public address');
 // Use this one validated address for the TLS connection. Never follow redirects.
 return new Promise((resolve,reject)=>{
  const req=get(u,{agent:false,family,lookup:(_host,_opts,cb)=>cb(null,address,family),signal:AbortSignal.timeout(15000)},res=>{
   if(res.statusCode!==200||Number(res.headers['content-length'])>12000000){res.destroy();reject(Error('PDF unavailable'));return}
   let size=0;const chunks=[];
   res.on('data',b=>{size+=b.length;if(size>12000000)res.destroy(Error('Size limit'));else chunks.push(b)});
   res.on('error',reject);res.on('end',()=>resolve(Buffer.concat(chunks)));
  });
  req.on('error',reject);
 });
}

// In a protected preview, local uploads live in the branch namespace.
// Read an operator-staged, content-addressed copy. Never send auth to a PDF host.
export function mediaReader(directory){
 if(!directory||!isAbsolute(directory))throw Error('Absolute media directory required');
 return async url=>{
  const u=validateSource(url);
  if(u.hostname!=='kynetra.in')return download(url);
  const id=u.searchParams.get('id');
  const file=await open(join(directory,id),constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  try{
   const info=await file.stat();
   if(!info.isFile()||info.size<5||info.size>12000000)throw Error('Invalid staged PDF');
   const data=Buffer.alloc(info.size);
   let offset=0;
   while(offset<data.length){
    const {bytesRead}=await file.read(data,offset,data.length-offset,offset);
    if(!bytesRead)throw Error('Short staged PDF');
    offset+=bytesRead;
   }
   if(data.toString('ascii',0,5)!=='%PDF-'||createHash('sha256').update(data).digest('hex')+'.pdf'!==id)throw Error('Staged PDF mismatch');
   return data;
  }finally{await file.close()}
 };
}
