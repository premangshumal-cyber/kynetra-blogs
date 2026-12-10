import test from 'node:test';
import assert from 'node:assert/strict';
import {testServer} from '../scripts/test-server.mjs';
import {saveNotice,changeTerm,getNotice} from '../lib/opportunities.js';
import {noticePath,noticeSchema,homeTitle,categoryPath} from '../lib/seo.js';
const admin={id:null,role:'administrator'};
function schema(html){return JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1])['@graph']}
test('SEO routes, HTML, schema, archives, sitemap and branding assets',async()=>{
 const server=await testServer();
 try{
  const {db,url}=server,request=async p=>{const r=await fetch(url+p);return {status:r.status,html:await r.text()}};
  const terms=await db.transaction(q=>changeTerm(q,{kind:'subject',name:'Geography'}));
  const base={title:'PhD in river science',kind:'phd',description:'Official doctoral admission and eligibility.',region:'West Bengal',source_url:'https://example.edu/notice.pdf',state:'published',terms:terms.map(t=>t.id)};
  const save=n=>db.transaction(q=>saveNotice(q,n,admin));
  const id=(await save(base)).id,n=await getNotice(db.query,id),path=noticePath(n);
  const home=await request('/');assert.equal(home.status,200);assert.ok(home.html.includes(homeTitle));assert.ok(home.html.includes('lang="en-IN"'));assert.ok(schema(home.html).some(x=>x['@type']==='Organization'));assert.ok(schema(home.html).some(x=>x['@type']==='WebSite'));
  for(const route of ['/phd-admissions/','/phd-admissions/geography/','/research-projects/','/research-projects/geography/','/central-government-jobs/','/state-government-jobs/','/state-government-jobs/west-bengal/','/archive/']){
   const page=await request(route);assert.equal(page.status,200,route+': '+page.html.slice(0,100));assert.equal((page.html.match(/<h1>/g)||[]).length,1);assert.ok(page.html.includes('https://kynetra.in'+route),route);assert.ok(schema(page.html).some(x=>x['@type']==='BreadcrumbList'),route)
  }
  const detail=await request(path);assert.equal(detail.status,200);assert.ok(detail.html.includes(base.title));assert.ok(detail.html.includes(base.description));assert.ok(detail.html.includes(base.source_url));assert.ok(detail.html.includes('Last updated'));assert.ok(schema(detail.html).some(x=>x['@type']==='Article'));assert.ok(schema(detail.html).some(x=>x['@type']==='BreadcrumbList'));
  const old=await request('/notification/'+id);assert.equal(old.status,200);assert.ok(old.html.includes('https://kynetra.in'+path));assert.ok((await request('/notifications?kind=phd')).html.includes(base.title));
  const closed=(await save({...base,title:'Closed admission',closes:'2000-01-01'})).id;const closedPath=noticePath(await getNotice(db.query,closed));assert.ok((await request(closedPath)).html.includes('Closed'));assert.ok((await request('/archive/')).html.includes('Closed admission'));
  const draft=(await save({...base,title:'Private draft',state:'draft'})).id;assert.equal((await request('/notification/'+draft)).status,404);
  const site=await request('/sitemap.xml');assert.equal(site.status,200);assert.ok(site.html.includes(path));assert.ok(site.html.includes(closedPath));assert.ok(site.html.includes('/phd-admissions/geography/'));assert.ok(site.html.includes('<lastmod>'));assert.ok(!site.html.includes(draft));assert.ok(!site.html.includes('/studio'));
  const robots=await request('/robots.txt');assert.ok(robots.html.includes('Disallow: /studio'));assert.ok(robots.html.includes('Sitemap: https://kynetra.in/sitemap.xml'));
  for(const asset of ['favicon.ico','favicon.svg','favicon-32.png','apple-touch-icon.png','icon-192.png','icon-512.png','site.webmanifest','social-card.png'])assert.equal((await fetch(url+'/'+asset)).status,200,asset);
  const studio=await request('/studio');assert.ok(studio.html.includes('noindex,nofollow,noarchive'));assert.ok(studio.html.includes('/favicon.svg'));
  const job={...n,kind:'project',status:'open',region:'West Bengal',closes:'2099-12-31',description:'Role.\nOriginal posting date: 2025-01-01\nJob location: Kolkata\nSingle job posting: yes',terms:[{kind:'institution',name:'Example university'}]};
  assert.ok(noticeSchema(job,path)['@graph'].some(x=>x['@type']==='JobPosting'));assert.ok(!noticeSchema({...job,status:'archived'},path)['@graph'].some(x=>x['@type']==='JobPosting'));assert.ok(!noticeSchema({...job,description:'No original posting date.'},path)['@graph'].some(x=>x['@type']==='JobPosting'));
 }finally{await server.close()}
});

test('subject discovery includes zero-count categories, while research topics stay separate',async()=>{
 const server=await testServer();
 try{
  const {db,url}=server;
  const terms=await db.transaction(q=>changeTerm(q,{kind:'subject',name:'Remote Sensing'}));
  await db.transaction(q=>changeTerm(q,{kind:'subject',name:'Geoinformatics'}));
  const subject=terms.find(t=>t.name==='Remote Sensing');
  const save=n=>db.transaction(q=>saveNotice(q,n,admin));
  const id=(await save({title:'Example research opportunity',kind:'project',description:'Example research notice.',source_url:'https://example.edu/notice.pdf',state:'published',terms:[subject.id],metadata:{research_specialisations:['Forest Biomass','Synthetic Aperture Radar']}})).id;
  const page=await (await fetch(url+'/research-projects/')).text();
  assert.match(page,/Geoinformatics/);
  assert.match(page,/aria-label="0 notifications"/);
  assert.match(page,/Matching notices, not individual seats or posts/);
  const zero=await fetch(url+'/research-projects/geoinformatics/');
  assert.equal(zero.status,200);
  assert.match(await zero.text(),/No notices match/);
  const filtered=await (await fetch(url+'/research-projects/remote-sensing/')).text();
  assert.match(filtered,/Example research opportunity/);
  const detail=await (await fetch(url+noticePath(await getNotice(db.query,id)))).text();
  assert.match(detail,/Research specialisations \(not eligibility requirements\)/);
  assert.match(detail,/Forest Biomass/);
  assert.match(await (await fetch(url+'/research-projects/?q=Forest%20Biomass')).text(),/Example research opportunity/);
  const old=await getNotice(db.query,id);
  await save({...old,metadata:{...old.metadata,title:'Updated search title'},terms:old.terms});
  assert.deepEqual((await getNotice(db.query,id)).metadata.research_specialisations,['Forest Biomass','Synthetic Aperture Radar']);
 }finally{await server.close()}
});
