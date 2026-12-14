// Read-only public DNS/HTTPS audit. No account API, secrets, writes or load test.
import {execFileSync} from 'node:child_process';
import {randomBytes} from 'node:crypto';
const domain='kynetra.in';
function dig(name,type,server){
 try{
  const args=[...(server?['@'+server,'+norecurse']:[]),name,type,'+time=3','+tries=1','+noall','+answer','+authority','+comments'];
  const output=execFileSync('dig',args,{encoding:'utf8',timeout:12000});
  return {status:output.match(/status: (\w+)/)?.[1]??'UNKNOWN',
   records:output.split('\n').filter(l=>l&&!l.startsWith(';')).map(l=>{
    const p=l.trim().split(/\s+/);
    // TXT strings can contain domain verification values; do not print them.
    if(p[3]==='TXT')return [...p.slice(0,4),'[redacted TXT value]'].join(' ');
    if(p[3]==='SOA')return [...p.slice(0,5),'[redacted RNAME]',...p.slice(6)].join(' ');
    return l;
   })};
 }catch(e){return {status:'QUERY_FAILED',records:[]}}
}
const parent=dig('in.','NS');
const parentNs=parent.records.map(l=>l.trim().split(/\s+/)).filter(p=>p[3]==='NS'&&p[0]==='in.').map(p=>p[4]);
const delegation=parentNs.slice(0,2).map(ns=>({server:ns,result:dig(domain+'.','NS',ns)}));
console.log('PARENT_DELEGATION '+JSON.stringify(delegation));
for(const server of parentNs.slice(0,2))console.log('PARENT_DS '+JSON.stringify({server,...dig(domain+'.','DS',server)}));
const probes=[[domain,'NS'],[domain,'A'],[domain,'AAAA'],[domain,'MX'],[domain,'TXT'],[domain,'CAA'],[domain,'DS'],['www.'+domain,'CNAME'],['www.'+domain,'A'],['_dmarc.'+domain,'TXT'],['autodiscover.'+domain,'CNAME']];
const nonce=randomBytes(10).toString('hex');
for(const label of ['audit-'+nonce,'audit2-'+nonce,'admin','api','app','cdn'])for(const type of ['A','AAAA','CNAME'])probes.push([label+'.'+domain,type]);
for(const [name,type] of probes)console.log('DNS '+JSON.stringify({name,type,...dig(name+'.',type)}));
// Inspect each delegated authoritative server rather than combining different zones' answers.
const delegated=[...new Set(delegation.flatMap(d=>d.result.records.map(l=>l.trim().split(/\s+/)).filter(p=>p[0]===domain+'.'&&p[3]==='NS').map(p=>p[4])))];
const expected=['kolton.ns.cloudflare.com.','sonia.ns.cloudflare.com.'];
const observed=delegated.map(s=>s.toLowerCase()).sort();
const consistent=delegation.length===2&&delegation.every(d=>JSON.stringify(d.result.records.map(l=>l.trim().split(/\s+/)).filter(p=>p[0]===domain+'.'&&p[3]==='NS').map(p=>p[4].toLowerCase()).sort())===JSON.stringify(expected));
console.log('DELEGATION_CHECK '+JSON.stringify({expected,observed,consistent}));
for(const server of delegated){
 for(const [name,type] of [[domain,'SOA'],[domain,'NS'],[domain,'A'],[domain,'MX'],[domain,'TXT'],[domain,'CAA'],['www.'+domain,'CNAME'],['*.'+domain,'CNAME'],['_domainconnect.'+domain,'CNAME'],['zb31165457.'+domain,'CNAME'],['xdqedhmgtzwd.'+domain,'CNAME'],['zmail._domainkey.'+domain,'TXT'],['_dmarc.'+domain,'TXT'],['audit-'+nonce+'.'+domain,'A'],['admin.'+domain,'A']]){
  console.log('AUTH '+JSON.stringify({server,name,type,...dig(name+'.',type,server)}));
 }
}
// Check only GET/HEAD endpoints, with small bounded response bodies; never authenticate or submit forms.
const paths=['/','/notifications?q=NTA','/research-projects/','/state-government-jobs/all-india/','/archive/','/studio','/sitemap.xml','/robots.txt','/feed.xml'];
async function probe(url,init={}){
 try{
  const started=performance.now();const response=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(20000),...init});
  const result={url,status:response.status,fetchHeadersMs:Math.round(performance.now()-started),headers:Object.fromEntries(['location','content-type','cache-control','cdn-cache-control','cf-cache-status','age','x-vercel-cache','x-robots-tag','content-range','content-length','etag','strict-transport-security'].map(k=>[k,response.headers.get(k)]).filter(([,v])=>v!==null))};
  await response.body?.cancel();
  console.log('HTTP '+JSON.stringify(result));
 }catch(e){console.log('HTTP '+JSON.stringify({url,error:e.name}))}
}
for(const p of paths)await probe('https://'+domain+p);
await probe('https://www.'+domain+'/');
const media='dfa3af83d5723bba655f20ec3c945a26bc4687e3c7794db6313e6eac56e64dcd.pdf';
await probe('https://'+domain+'/api/media?id='+media,{headers:{Range:'bytes=0-63','Accept-Encoding':'identity'}});
console.log('Public DNS observations are not a complete registrar zone export; this audit authorizes no deletions or cutover.');


// A bounded comparison of the live public API on each host, not a load test.
import {createHash} from 'node:crypto';
async function publicInventory(origin){
 const ids={active:[],archived:[]},terms=[];
 for(const archive of ['0','1']){
  let ended=false;
  for(let page=1;page<=30;page++){
   const u=new URL('/api/public-notices',origin);
   u.searchParams.set('archive',archive);u.searchParams.set('page',String(page));
   const res=await fetch(u,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});
   if(!res.ok)throw Error('Public list HTTP '+res.status);
   const data=await res.json();
   if(data.version!==1||!Array.isArray(data.items)||data.page!==page||typeof data.more!=='boolean')throw Error('Invalid list projection');
   for(const row of data.items){
    if(!/^[a-f0-9-]{36}$/.test(row.id)||!Array.isArray(row.terms))throw Error('Invalid public record');
    ids[archive==='1'?'archived':'active'].push(row.id);
    for(const term of row.terms)terms.push(JSON.stringify([row.id,term.kind,term.name]));
   }
   if(!data.more){ended=true;break}
  }
  if(!ended)throw Error('Public pagination audit bound exceeded');
 }
 const all=[...ids.active,...ids.archived];
 if(new Set(all).size!==all.length)throw Error('Duplicate public ID');
 const digest=a=>createHash('sha256').update(JSON.stringify([...a].sort())).digest('hex');
 return {total:all.length,active:ids.active.length,archived:ids.archived.length,links:terms.length,publicIdSha256:digest(all),activeSha256:digest(ids.active),archivedSha256:digest(ids.archived),taxonomySha256:digest(terms)};
}
const origins=['https://kynetra.in','https://57a6551e.kynetra-infra-staging.pages.dev','https://integration-infra-experience.kynetra-infra-staging.pages.dev'];
let baseline;
for(const origin of origins){
 try{
  const inventory=await publicInventory(origin);
  if(!baseline&&origin===origins[0])baseline=inventory;
  const matches=baseline?['publicIdSha256','activeSha256','archivedSha256','taxonomySha256'].every(k=>inventory[k]===baseline[k]):null;
  console.log('PUBLIC_INVENTORY '+JSON.stringify({origin,...inventory,matches}));
 }catch(e){console.log('PUBLIC_INVENTORY '+JSON.stringify({origin,error:e.message.slice(0,120)}))}
}

// Compare known public documents across the staging deployment inventory.
// Read a small range, never follow redirects and never log document content.
const documents=["f23348dd9638a600fe4ae93828663e5509a9423b02d5b9d0b2266e6d71054b25.pdf","e7070b5a2cf981cf71c13a383f2d159d8f9384b54608204caa6683444981910b.pdf","dfa3af83d5723bba655f20ec3c945a26bc4687e3c7794db6313e6eac56e64dcd.pdf"];
const deployments=["5967f457","4096344a","b275f61a","cc9b30ea","57a6551e","82298129","da0fb3d6","c82a5721","48522436","666ab14f","fda075a7","ff3e7a3e","5f3603e7"];
for(const host of [domain,...deployments.map(id=>id+'.kynetra-infra-staging.pages.dev')]){
 const results=[];
 for(const prefix of host===domain?['/api/media?id=']:['/media/','/api/media?id=']){
  const checks=await Promise.all(documents.map(async name=>{
   try{
    const r=await fetch('https://'+host+prefix+name,{redirect:'manual',signal:AbortSignal.timeout(7000),headers:{Range:'bytes=0-63','Accept-Encoding':'identity'}});
    let pdf=false;
    try{
     if(r.ok&&r.body){const reader=r.body.getReader();try{pdf=Buffer.from((await reader.read()).value||[]).subarray(0,5).toString()==='%PDF-'}finally{reader.releaseLock()}}
    }finally{if(r.body&&!r.body.locked)await r.body.cancel()}
    return [r.status,pdf];
   }catch(e){return [e.name,false]}
  }));
  results.push({prefix,checks});
 }
 console.log('DOCUMENT_PATHS '+JSON.stringify({host,results}));
}
