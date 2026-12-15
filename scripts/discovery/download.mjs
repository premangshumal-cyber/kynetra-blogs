import {get} from 'node:https';
import {lookup} from 'node:dns/promises';
import ipaddr from 'ipaddr.js';
const official=/^(?:[a-z0-9-]+\.)+(?:edu|ac|res|gov)\.in$|^(?:jmicoe\.in|home\.pspcl\.in|kynetra\.in)$/;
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
