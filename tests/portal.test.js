import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SaxesParser} from 'saxes';
import {testServer} from '../scripts/test-server.mjs';
import {saveNotice,changeTerm} from '../lib/opportunities.js';
import {pages} from '../lib/editorial.js';
import {errorPage} from '../lib/support.js';

test('public shell, privacy, syndication, collections, contact and administration',async()=>{
 const s=await testServer(),{url,db}=s;
 const read=async(path,status=200)=>{const r=await fetch(url+path);assert.equal(r.status,status,path);return r.text()};
 const post=(b,owner=false)=>fetch(url+'/api/management',{method:'POST',headers:{'Content-Type':'application/json',origin:url,...(owner?{authorization:'Bearer '+s.secret}:{})},body:JSON.stringify(b)});
 try{
  for(const slug of Object.keys(pages))for(const suffix of ['','/']){
   const html=await read('/'+slug+suffix);
   assert.match(html,/data-portal/);assert.doesNotMatch(html,/Page unavailable|href="\/articles"/);assert.equal(html.split('<h1>').length,2);
   assert.ok(html.includes('rel="canonical" href="https://kynetra.in/'+slug+'"'));
  }
  for(const code of [403,404,500,503])assert.match(errorPage(code),/data-portal/);
  await read('/articles',410);await read('/article/missing',404);
  assert.match(await read('/search'),/noindex/);
  const terms=await db.transaction(q=>changeTerm(q,{kind:'institution',name:'River Centre'}));
  const sample={kind:'project',state:'published',title:'Fellowship & water',source_url:'https://example.edu/apply?a=1&b=2',terms:terms.map(t=>t.id),description:'Hydrology <project>',metadata:{title:'Water research | Kynetra',reference:'R34'}};
  const save=n=>db.transaction(q=>saveNotice(q,{...sample,...n},{role:'administrator',id:null}));
  const first=await save({});await save({title:'Closed opportunity',closes:'2001-01-01'});
  const draft=await save({title:'Private',state:'draft'});await save({title:'Future',publish_at:'2099-01-01'});
  assert.match(await read('/notification/'+first.id),/Water research \| Kynetra/);
  const school=await read('/institutions/river-centre/');assert.match(school,/Closed opportunity/);assert.doesNotMatch(school,/Private|Future/);
  const feed=await read('/feed.xml'),xml=await read('/sitemap.xml');
  for(const data of [feed,xml])new SaxesParser().write(data).close();
  assert.match(feed,/Fellowship &amp; water/);assert.doesNotMatch(feed,/Private|Future|Closed opportunity/);
  assert.ok(xml.includes('/institutions/river-centre/'));assert.ok(!xml.includes(draft.id));assert.doesNotMatch(xml,/\/articles|\/research-projects\/geography\//);
  const request={action:'enquiry',name:'Local',email:'test@example.org',topic:'Broken PDF',subject:'Link',message:'Please check',consent:'on'};
  assert.equal((await post({...request,consent:''})).status,400);
  for(let i=0;i<5;i++)assert.equal((await post(request)).status,201);
  assert.equal((await post(request)).status,429);
  for(const action of ['page','savePage','inbox','seo','removeEnquiry'])assert.equal((await post({action})).status,403);
  const inbox=await (await post({action:'inbox'},true)).json();assert.equal(inbox.length,5);
  const change={action:'savePage',slug:'contact',title:'Contact',heading:'Contact us',seoTitle:'Contact Kynetra',description:'Enquiries',body:'<script>private</script>',revision:0};
  assert.equal((await post(change,true)).status,200);
  assert.doesNotMatch(await read('/contact'),/private<\/script>/);
  assert.equal((await post({...change,publish:true},true)).status,409);
  assert.equal((await post({...change,publish:true,revision:1},true)).status,200);
  assert.match(await read('/contact'),/&lt;script&gt;private/);
 }finally{await s.close()}
});
