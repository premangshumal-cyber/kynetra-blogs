import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,stat,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {testServer} from '../scripts/test-server.mjs';
import {createRelease} from '../scripts/static-release.mjs';
import {saveNotice,changeTerm} from '../lib/opportunities.js';

test('integrated static release: immutable assets, public PDF ranges, search, privacy and withdrawal', {timeout:180000}, async()=>{
 const tmp=await mkdtemp(join(tmpdir(),'kynetra-static-acceptance-'));
 const s=await testServer();
 try{
  const admin={id:null,role:'administrator'};
  const pdf=Buffer.from('%PDF-1.4\nSynthetic byte-range fixture; not an official document.\n%%EOF\n');
  const id=createHash('sha256').update(pdf).digest('hex')+'.pdf';
  await s.db.query('INSERT INTO verified_documents VALUES($1)',[id]);
  const term=(await s.db.transaction(q=>changeTerm(q,{kind:'subject',name:'Atmospheric Science'}))).find(t=>t.kind==='subject'&&t.name==='Atmospheric Science').id;
  const fixture={title:'Synthetic atmospheric fellowship',kind:'project',description:'Isolated fixture for static release.',source_url:'https://example.edu/notice',pdf:id,state:'published',terms:[term]};
  const published=await s.db.transaction(q=>saveNotice(q,fixture,admin));
  const draft=await s.db.transaction(q=>saveNotice(q,{...fixture,title:'Private synthetic draft',state:'draft',pdf:''},admin));
  const getMedia=async key=>{assert.equal(key,id);return pdf};
  const out=join(tmp,'release');
  const summary=await createRelease(s.db,out,{getMedia});
  assert.equal(summary.notices,1);
  assert.equal(summary.media,1);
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
  const types={'.html':'text/html; charset=utf-8','.json':'application/json','.pdf':'application/pdf','.js':'text/javascript','.css':'text/css','.xml':'application/xml'};
  const assets={async fetch(input){
   const req=new Request(input),u=new URL(req.url);
   let path=resolve(out,'.'+decodeURIComponent(u.pathname));
   if(path!==out&&!path.startsWith(out+'/'))return new Response(null,{status:404});
   try{
    if((await stat(path)).isDirectory())path=join(path,'index.html');
    const b=await readFile(path);
    return new Response(req.method==='HEAD'?null:b,{headers:{'Content-Type':types[extname(path)]||'application/octet-stream','Content-Length':String(b.length)}});
   }catch{return new Response(null,{status:404})}
  }};
  const modulePath=join(tmp,'worker.mjs');await writeFile(modulePath,await readFile(join(out,'_worker.js')));
  const worker=(await import(pathToFileURL(modulePath))).default;
  const fetchPage=(path,init)=>worker.fetch(new Request('https://example.test'+path,init),{ASSETS:assets});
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
  await s.db.transaction(q=>saveNotice(q,{...fixture,id:published.id,revision:published.revision,state:'draft'},admin));
  const next=join(tmp,'withdrawn');const result=await createRelease(s.db,next,{getMedia});
  assert.equal(result.notices,0);assert.equal(result.media,0);
  assert.deepEqual(JSON.parse(await readFile(join(next,'_data/notices.json'),'utf8')),{});
  assert.ok(!(await readFile(join(next,'sitemap.xml'),'utf8')).includes(published.id));
  assert.equal((await stat(join(out,'_release.json'))).isFile(),true);
 }finally{await s.close();await rm(tmp,{recursive:true,force:true})}
});
