import {createHash,randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {put} from '@vercel/blob/client';
import {del,get} from '@vercel/blob';
import {gunzipSync} from 'node:zlib';
if(process.env.VERCEL_ENV!=='preview'||process.env.VERCEL_GIT_COMMIT_REF!=='ops/verify-v03-acceptance')throw Error('Isolated verification branch required.');
const entry=new URL(process.env.KYNETRA_SMOKE_SITE);
if(entry.protocol!=='https:'||!/^kynetra-blogs-[a-z0-9]+-premangshu\.vercel\.app$/.test(entry.hostname))throw Error('Unexpected staging host.');
const origin=entry.origin;
const jar=new Map();
async function request(path,body,admin=false){
 let url=new URL(path,origin);
 if(url.origin!==origin)throw Error('Unexpected destination');
 for(const [k,v] of entry.searchParams)url.searchParams.set(k,v);
 for(let hop=0;hop<4;hop++){
  const headers={origin,cookie:[...jar].map(([k,v])=>k+'='+v).join('; ')};
  if(process.env.VERCEL_OIDC_TOKEN)headers['x-vercel-trusted-oidc-idp-token']=process.env.VERCEL_OIDC_TOKEN;
  if(admin)headers.authorization='Bearer '+process.env.KYNETRA_SMOKE_ADMIN;
  if(body)headers['content-type']='application/json';
  const r=await fetch(url,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined,redirect:'manual',signal:AbortSignal.timeout(60000)});
  for(const value of r.headers.getSetCookie()){const pair=value.split(';')[0],sep=pair.indexOf('=');if(sep>0&&/^_{1,2}vercel/.test(pair))jar.set(pair.slice(0,sep),pair.slice(sep+1))}
  if(![301,302,303,307,308].includes(r.status))return r;
  const next=new URL(r.headers.get('location'),url);if(next.origin!==origin)throw Error('Protected preview access refused.');url=next;
 }
 throw Error('Preview redirected repeatedly.');
}
async function json(path,body){const r=await request(path,body,true);if(!r.ok)throw Error('Preview '+(body?.action||path)+' returned HTTP '+r.status);return r.json()}
const marker=await request('/api/content?previewCheck=1');
assert.equal((await marker.json()).branch,'ops/stage-v03-acceptance');
const front=await request('/');assert.equal(front.status,200);
assert.match(await front.text(),/Discover Opportunities\. Build Your Future\./);
const op=(action,extra={})=>json('/api/opportunities',{action,...extra});
assert.equal((await request('/api/opportunities',{action:'list'})).status,401);
const id=randomUUID(),namespace='kynetra-preview/'+Buffer.from('ops/stage-v03-acceptance').toString('base64url')+'/';
const files=[];
let revision=0;
const record={id,title:'Protected acceptance '+id,kind:'project',description:'Test of isolated publishing.',source_url:'https://example.org/',state:'draft',extracted_text:'Hydrological glaciology'};
try{
 const pdf=Buffer.alloc(200*1024*1024,32);
 let offset=0;const loc=[0];const write=s=>{offset+=pdf.write(s,offset,'ascii')};
 write('%PDF-1.4\n%'+id+'\n');
 for(const obj of ['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 300] >>']){loc.push(offset);write((loc.length-1)+' 0 obj\n'+obj+'\nendobj\n')}
 const xref=offset;write('xref\n0 4\n0000000000 65535 f \n'+loc.slice(1).map(v=>String(v).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size 4 /Root 1 0 R >>\n');
 const tail='\nstartxref\n'+xref+'\n%%EOF\n';pdf.write(tail,pdf.length-tail.length,'ascii');
 const hash=createHash('sha256').update(pdf).digest('hex');record.pdf=hash+'.pdf';
 const ticket=await json('/api/media',{id:record.pdf,size:pdf.length});
 assert.equal(ticket.pathname,namespace+'media/'+record.pdf);files.push(ticket.pathname,ticket.pathname.replace('/media/','/verified/')+'.json');
 await put(ticket.pathname,new Blob([pdf],{type:'application/pdf'}),{access:'private',token:ticket.token,multipart:true,contentType:'application/pdf'});
 assert.equal((await json('/api/media',{id:record.pdf,size:pdf.length})).exists,true);console.log('Isolated private Blob accepted and verified a 209715200-byte PDF.');
 revision=(await op('save',{notice:record})).revision;
 assert.equal((await request('/notification/'+id)).status,404);
 assert.equal((await request('/api/media?id='+record.pdf)).status,404);
 revision=(await op('save',{notice:{...record,revision,state:'published'}})).revision;
 assert.match(await (await request('/notifications?q=glaciology')).text(),new RegExp(id));
 const doc=await request('/api/media?id='+record.pdf);assert.equal(doc.status,200);
 const received=createHash('sha256');for await(const chunk of doc.body)received.update(chunk);assert.equal(received.digest('hex'),hash);
 revision=(await op('save',{notice:{...record,revision,state:'published',closes:'2000-01-01'}})).revision;
 assert.match(await (await request('/archive')).text(),new RegExp(id));
 const b=await op('backup');assert.ok((await op('backups')).some(x=>x.name===b.name));
 const path=namespace+'database-backups/'+b.name;files.push(path);
 const stored=await get(path,{access:'private',useCache:false});const bytes=Buffer.from(await new Response(stored.stream).arrayBuffer());assert.ok(b.name.includes(createHash('sha256').update(bytes).digest('hex')));
 assert.equal(JSON.parse(gunzipSync(bytes)).tables.opportunities.some(x=>x.id===id),true);
 console.log('Hosted draft privacy, publishing, official PDF download digest, search, expiry, archive and private database snapshot passed.');
}finally{
 if(revision){const current=await op('get',{id});await op('save',{notice:{...current,state:'deleted'}})}
 if(files.length)await del(files);
}
