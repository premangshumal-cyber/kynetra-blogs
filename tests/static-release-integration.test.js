import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,stat,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {testServer} from '../scripts/test-server.mjs';
import {createRelease} from '../scripts/static-release.mjs';
import {sessionCookie} from '../lib/session.js';
import {changeTerm} from '../lib/opportunities.js';

test('integrated static release: immutable assets, public PDF ranges, search, privacy and withdrawal', {timeout:180000}, async()=>{
 const tmp=await mkdtemp(join(tmpdir(),'kynetra-static-acceptance-'));
 const s=await testServer();
 try{
  // Use the loopback Studio endpoint, including its same-origin and session checks.
  const cookie=sessionCookie().split(';')[0];
  const save=async(notice,auth=true)=>{
   const res=await fetch(s.url+'/api/opportunities',{method:'POST',redirect:'error',
    headers:{'Content-Type':'application/json',Origin:s.url,...auth?{Cookie:cookie}:{}},
    body:JSON.stringify({action:'save',notice})});
   assert.equal(res.headers.get('Cache-Control'),'private, no-store');
   assert.equal(res.status,auth?200:401);
   return res.json();
  };
  const pdf=Buffer.from('%PDF-1.4\nSynthetic byte-range fixture; not an official document.\n%%EOF\n');
  const id=createHash('sha256').update(pdf).digest('hex')+'.pdf';
  await s.db.query('INSERT INTO verified_documents VALUES($1)',[id]);
  const term=(await s.db.transaction(q=>changeTerm(q,{kind:'subject',name:'Atmospheric Science'}))).find(t=>t.kind==='subject'&&t.name==='Atmospheric Science').id;
  const fixture={title:'Synthetic atmospheric fellowship',kind:'project',description:'Isolated fixture for static release.',source_url:'https://example.edu/notice',pdf:id,state:'published',terms:[term]};
  const getMedia=async key=>{assert.equal(key,id);return pdf};
  await save(fixture,false);
  const initial=await save({...fixture,state:'draft'});
  const unpublished=join(tmp,'draft');
  const before=await createRelease(s.db,unpublished,{getMedia});
  assert.equal(before.notices,0);
  assert.equal(before.media,0);
  assert.ok(!(await readFile(join(unpublished,'sitemap.xml'),'utf8')).includes(initial.id));
  const published=await save({...fixture,...initial});
  assert.equal(published.id,initial.id);
  const draft=await save({...fixture,title:'Private synthetic draft',state:'draft',pdf:''});
  const out=join(tmp,'release');
  const summary=await createRelease(s.db,out,{getMedia});
  assert.equal(summary.notices,1);
  assert.equal(summary.media,1);
  assert.match(await readFile(join(out,'_headers'),'utf8'),/X-Robots-Tag: noindex/);
  await assert.rejects(createRelease(s.db,join(tmp,'production'),{getMedia,audience:'production',includeEmptyFacets:false}),/suspected fixture/);
  assert.equal(summary.verified.open,1);
  const {verifyRelease}=await import('../scripts/release-integrity.mjs');
  const {publishedDetailMap}=await import('../lib/opportunities.js');
  const details=await publishedDetailMap(s.db.query);
  const {verifyReleaseSeal}=await import('../scripts/release-seal.mjs');
  assert.equal((await verifyReleaseSeal(out)).revision,summary.revision);
  const shard=join(out,'_data/project.json');
  const bytes=await readFile(shard);
  await writeFile(shard,'[]');
  await assert.rejects(verifyRelease(out,details),/search index IDs/);
  await assert.rejects(verifyReleaseSeal(out),/seal mismatch/);
  await writeFile(shard,bytes);
  await writeFile(join(out,'unexpected.txt'),'not part of release');
  await assert.rejects(verifyReleaseSeal(out),/seal mismatch/);
  await rm(join(out,'unexpected.txt'));
  const headersPath=join(out,'_headers'),headersBytes=await readFile(headersPath);
  await writeFile(headersPath,headersBytes.toString().replace('noindex, nofollow','index, follow'));
  await assert.rejects(verifyReleaseSeal(out),/seal mismatch/);
  await writeFile(headersPath,headersBytes);
  assert.equal((await verifyReleaseSeal(out)).revision,summary.revision);
  await assert.rejects(createRelease(s.db,join(tmp,'bad'),{getMedia:async()=>Buffer.from('invalid')}),/checksum/);
  await assert.rejects(stat(join(tmp,'bad','_release.json')),{code:'ENOENT'});
  assert.equal(JSON.parse(await readFile(join(out,'_release.json'))).revision,summary.revision);
  const html=await readFile(join(out,'index.html'),'utf8');
  const sw=await readFile(join(out,'studio-sw.js'),'utf8');
  const manifest=JSON.parse(sw.match(/const IMMUTABLE_PUBLIC_SHELL=(\[[^\n]+\]);/)[1]);
  assert.ok(manifest.some(p=>p.endsWith('/experience.css')));
  assert.ok(manifest.some(p=>p.endsWith('/theme.interaction.css')));
  assert.ok(manifest.some(p=>p.endsWith('/notice-detail.interaction.css')));
  for(const asset of manifest)assert.ok((await stat(join(out,asset))).isFile(),asset);
  assert.ok(html.includes(manifest.find(p=>p.endsWith('/experience.css'))));
  const map=JSON.parse(await readFile(join(out,'_data/notices.json'),'utf8'));
  assert.ok(map[published.id]);assert.equal(map[draft.id],undefined);
  const routes=JSON.parse(await readFile(join(out,'_routes.json'),'utf8'));
  assert.deepEqual(routes.include,['/*']);
  for(const path of [map[published.id],'/about','/about/','/style.css','/studio-sw.js'])assert.ok(routes.exclude.includes(path),path);
  assert.ok(routes.exclude.length+routes.include.length<=100);
  assert.ok(routes.exclude.every(path=>path.length<=100));
  for(const path of ['/','/notifications','/api/media','/media/*','/_data/*','/notice/*','/studio'])assert.ok(!routes.exclude.includes(path),path);
  const {prepareWorkerCandidate,workerFirst}=await import('../scripts/prepare-worker-candidate.mjs');
  const target=join(tmp,'worker-candidate');
  assert.equal((await prepareWorkerCandidate(out,target)).canonicalAssetFirst,1);
  const config=JSON.parse(await readFile(join(target,'wrangler.json'),'utf8'));
  assert.equal(config.workers_dev,false);assert.equal(config.preview_urls,false);assert.equal(config.assets.not_found_handling,'none');assert.equal(config.assets.binding,'ASSETS');
  assert.ok(workerFirst('/'));assert.ok(workerFirst('/research-projects/hydrology/'));assert.ok(workerFirst('/api/public-notices'));assert.ok(workerFirst('/_data/context.json'));assert.ok(workerFirst('/studio'));assert.ok(workerFirst('/media/'+id));assert.ok(workerFirst('/notification/'+published.id));assert.ok(!workerFirst(map[published.id]));
  await assert.rejects(stat(join(target,'assets','_worker.js')),{code:'ENOENT'});
  await assert.rejects(stat(join(target,'assets','_routes.json')),{code:'ENOENT'});
  assert.equal(await readFile(join(target,'assets',map[published.id].slice(1),'index.html'),'utf8'),await readFile(join(out,map[published.id].slice(1),'index.html'),'utf8'));
  const types={'.html':'text/html; charset=utf-8','.json':'application/json','.pdf':'application/pdf','.js':'text/javascript','.css':'text/css','.xml':'application/xml'};
  let activeRoot=out;
  const assets={async fetch(input){
   const req=new Request(input),u=new URL(req.url);
   let path=resolve(activeRoot,'.'+decodeURIComponent(u.pathname));
   if(path!==activeRoot&&!path.startsWith(activeRoot+'/'))return new Response(null,{status:404});
   try{
    if((await stat(path)).isDirectory())path=join(path,'index.html');
    const b=await readFile(path);
    return new Response(req.method==='HEAD'?null:b,{headers:{'X-Robots-Tag':'noindex, nofollow','Content-Type':types[extname(path)]||'application/octet-stream','Content-Length':String(b.length)}});
   }catch{return new Response(null,{status:404})}
  }};
  const modulePath=join(tmp,'worker.mjs');await writeFile(modulePath,await readFile(join(out,'_worker.js')));
  const worker=(await import(pathToFileURL(modulePath))).default;
  const fetchPage=(path,init)=>worker.fetch(new Request('https://example.test'+path,init),{ASSETS:assets});
  const studio=await worker.fetch(new Request('https://example.test/studio'),{ASSETS:assets,STUDIO_ORIGIN:'https://studio.example.test'});
  assert.equal(studio.status,302);
  assert.equal(studio.headers.get('Location'),'https://studio.example.test/studio');
  assert.match(studio.headers.get('Cache-Control'),/private, no-store/);
  assert.match(studio.headers.get('X-Robots-Tag'),/noindex/);
  const home=await fetchPage('/');assert.equal(home.status,200);assert.match(home.headers.get('CDN-Cache-Control'),/max-age=30/);
  const search=await fetchPage('/research-projects/?q=climate%20science');assert.equal(search.status,200);assert.match(await search.text(),/Synthetic atmospheric fellowship/);
  const detail=await fetchPage(map[published.id]);assert.equal(detail.status,200);
  assert.equal((await fetchPage('/_data/context.json')).status,404);
  assert.equal((await fetchPage('/notice/private-'+draft.id+'/')).status,404);
  const media=await fetchPage('/api/media?id='+id);assert.equal(media.status,200);assert.deepEqual(Buffer.from(await media.arrayBuffer()),pdf);
  const range=await fetchPage('/api/media?id='+id,{headers:{Range:'bytes=0-15'}});assert.equal(range.status,206);assert.deepEqual(Buffer.from(await range.arrayBuffer()),pdf.subarray(0,16));
  const mobile=await fetchPage('/api/public-notices?id='+published.id);assert.equal(mobile.status,200);assert.ok(mobile.headers.get('ETag'));
  assert.equal((await fetchPage('/api/public-notices?id='+published.id,{headers:{'If-None-Match':mobile.headers.get('ETag')}})).status,304);
  assert.equal((await fetchPage('/api/public-notices?id='+draft.id)).status,404);
  const {verifyHostedRelease}=await import('../scripts/hosted-release-check.mjs');
  const transport=(url,init)=>worker.fetch(new Request(url,init),{ASSETS:assets});
  const host='https://integration-infra-experience.kynetra-infra-staging.pages.dev';
  const hosted=await verifyHostedRelease(out,host,{transport});
  await assert.rejects(verifyHostedRelease(out,host,{transport:async(url,init)=>{
   const result=await transport(url,init);
   if(url.pathname==='/')result.headers.delete('X-Robots-Tag');
   return result;
  }}),/staging noindex/);
  let transient=0;
  const recoveredRead=await verifyHostedRelease(out,host,{transport:(url,init)=>
   url.pathname==='/' && !transient++ ? new Response(null,{status:503}):transport(url,init)});
  assert.equal(recoveredRead.retries,1);
  assert.equal(recoveredRead.requests,hosted.requests+1);
  assert.equal(hosted.statuses.open.count,1);
  assert.equal(hosted.statuses.archived.count,0);
  assert.equal(hosted.statuses.open.sha256,createHash('sha256').update(published.id).digest('hex'));
  for(const incorrect of ['wrong-status','duplicate','omitted']){
   await assert.rejects(verifyHostedRelease(out,host,{transport:async(url,init)=>{
    const r=await transport(url,init);
    if(url.searchParams.get('archive')!=='0')return r;
    const data=await r.json();
    if(incorrect==='duplicate')data.items.push(data.items[0]);
    if(incorrect==='omitted')data.items=[];
    if(incorrect==='wrong-status')data.items[0].status='archived';
    return Response.json(data,{headers:{'X-Robots-Tag':'noindex'}});
   }}),/listing membership|listing ID set/);
  }
  assert.equal(hosted.notices,1);assert.equal(hosted.media,1);assert.equal(hosted.revision,summary.revision);
  await assert.rejects(verifyHostedRelease(out,'https://kynetra.in',{transport}),/unexpected staging host/);
  await assert.rejects(verifyHostedRelease(out,host,{transport:(url,init)=>url.pathname===map[published.id]?new Response('changed',{headers:{'content-type':'text/html','X-Robots-Tag':'noindex'}}):transport(url,init)}),/asset bytes/);
  const eligibility={summary:'Isolated criteria',source:'Test clause',enabled:true,verified:true,complete:true,
   pathways:[{label:'MSc',subjectMode:'listed',subjects:['Geology'],subjectEvidence:'Only Geology',
    criteria:[{label:'Degree',type:'choice',options:['MSc'],evidence:'Degree required'}]}]};
  const update={...fixture,title:'Synthetic geological fellowship',terms:[],metadata:{eligibility},eligibility_reconfirmed:true};
  const edited=await save({...update,...published});
  activeRoot=join(tmp,'edited');
  const updated=await createRelease(s.db,activeRoot,{getMedia});
  assert.notEqual(updated.revision,summary.revision);
  const editedPath=JSON.parse(await readFile(join(activeRoot,'_data/notices.json'),'utf8'))[published.id];
  const rendered=await (await fetchPage(editedPath)).text();
  assert.match(rendered,/Synthetic geological fellowship/);
  assert.match(rendered,/id="your-eligibility"/);
  const mobileEdit=await (await fetchPage('/api/public-notices?id='+published.id)).json();
  assert.match(JSON.stringify(mobileEdit),/Geology/);
  assert.doesNotMatch(JSON.stringify(mobileEdit),/Atmospheric Science/);
  assert.match(await (await fetchPage('/research-projects/?q=geology')).text(),/Synthetic geological fellowship/);
  // Keep the state published. Only the deadline should move this ID into the archive.
  const expired=await save({...update,...edited,closes:'2001-01-01'});
  activeRoot=join(tmp,'expired');
  await createRelease(s.db,activeRoot,{getMedia});
  const expiryCheck=await verifyHostedRelease(activeRoot,host,{transport});
  assert.equal(expiryCheck.statuses.open.count,0);
  assert.equal(expiryCheck.statuses.archived.sha256,hosted.statuses.open.sha256);
  const withdrawn=await save({...update,...expired,state:'draft'});
  const next=join(tmp,'withdrawn');const result=await createRelease(s.db,next,{getMedia});
  assert.notEqual(await readFile(join(next,'studio-sw.js'),'utf8'),sw);
  assert.equal(result.notices,0);assert.equal(result.media,0);
  assert.deepEqual(JSON.parse(await readFile(join(next,'_data/notices.json'),'utf8')),{});
  assert.ok(!(await readFile(join(next,'sitemap.xml'),'utf8')).includes(published.id));
  assert.equal((await stat(join(out,'_release.json'))).isFile(),true);
  activeRoot=next;
  for(const path of [map[published.id],editedPath,'/notification/'+published.id+'/','/api/public-notices?id='+published.id,'/media/'+id,'/api/media?id='+id]){
   assert.equal((await fetchPage(path)).status,404,path);
  }
  assert.doesNotMatch(await (await fetchPage('/notifications?q=atmospheric')).text(),/Synthetic atmospheric fellowship/);
  assert.doesNotMatch(await (await fetchPage('/notifications?q=geology&archive=1')).text(),/Synthetic geological fellowship/);
  const republished=await save({...fixture,...withdrawn,title:'Recovered synthetic fellowship',metadata:{eligibility:null}});
  const recovered=join(tmp,'recovered');
  await createRelease(s.db,recovered,{getMedia});
  activeRoot=recovered;
  const recoveredMap=JSON.parse(await readFile(join(recovered,'_data/notices.json'),'utf8'));
  assert.match(await (await fetchPage(recoveredMap[republished.id])).text(),/Recovered synthetic fellowship/);
  assert.equal((await fetchPage('/api/media?id='+id)).status,200);
 }finally{await s.close();await rm(tmp,{recursive:true,force:true})}
});
