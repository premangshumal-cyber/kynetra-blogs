import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const base='https://kynetra.in';
const read=async p=>{const r=await fetch(base+p,{redirect:'follow',signal:AbortSignal.timeout(20000)});return {path:p,status:r.status,url:r.url,body:await r.text(),type:r.headers.get('content-type')}};
let home;
for(let i=0;i<18;i++){try{home=await read('/');if(home.status===200&&home.body.includes('/editorial-policy')&&home.body.includes('/phd-admissions/'))break}catch{}await new Promise(r=>setTimeout(r,10000))}
assert.ok(home?.body.includes('/phd-admissions/'),'New SEO deployment was not live');
const results=[];
const inspect=async p=>{const r=await read(p);assert.equal(r.status,200,p);const entry={path:p,status:r.status,final:r.url};if(r.type?.includes('text/html')){entry.title=r.body.match(/<title>([^<]+)<\/title>/)?.[1];entry.h1=(r.body.match(/<h1[ >]/g)||[]).length;entry.canonical=r.body.match(/rel="canonical" href="([^"]+)"/)?.[1];entry.schema=JSON.parse(r.body.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)?.[1]||'{}')['@graph']?.map(x=>x['@type'])||[];assert.equal(entry.h1,1,p);assert.ok(entry.title&&entry.canonical,p)}results.push(entry);return r};
for(const p of ['/','/about','/contact','/privacy','/accessibility','/terms','/editorial-policy','/advertising','/disclaimer','/phd-admissions/','/phd-admissions/geography/','/research-projects/','/research-projects/environmental-science/','/central-government-jobs/','/state-government-jobs/','/state-government-jobs/west-bengal/','/archive/','/notifications','/notifications?kind=project','/notifications?kind=state&region=West+Bengal'])await inspect(p);
const sm=await inspect('/sitemap.xml'),robots=await inspect('/robots.txt');assert.ok(robots.body.includes('Sitemap: https://kynetra.in/sitemap.xml'));assert.ok(robots.body.includes('Disallow: /studio'));assert.ok(sm.body.includes('<lastmod>'));
const rss=await inspect('/feed.xml');assert.ok(rss.type.includes('rss+xml'));assert.ok(rss.body.includes('<rss version="2.0">'));assert.ok(!rss.body.includes('Published articles'));
assert.ok(sm.body.includes('/editorial-policy</loc>'));assert.ok(!sm.body.includes('/articles</loc>'));
const notices=[...sm.body.matchAll(/<loc>https:\/\/kynetra\.in(\/notice\/[^<]+)<\/loc>/g)].map(m=>m[1]);assert.ok(notices.length);
const sample=await inspect(notices[0]);assert.ok(sample.body.includes('Last updated'));assert.ok(sample.body.includes('Read the notification PDF')||sample.body.includes('Open official website'));assert.ok(sample.body.includes('data-notification='));
const pages=[...sm.body.matchAll(/<loc>https:\/\/kynetra\.in([^<]+)<\/loc>/g)].map(m=>m[1]);
for(let i=0;i<pages.length;i+=5)await Promise.all(pages.slice(i,i+5).map(async path=>{
 const r=await inspect(path);assert.ok(r.body.includes('data-portal'),path);
 assert.ok(r.body.includes('rel="canonical" href="'+base+path+'"'),path);
 assert.ok(!r.body.includes('content="noindex'),path);
}));
const old=await Promise.allSettled(notices.map(async p=>{const id=p.match(/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}/g)?.at(-1);assert.ok(id);const r=await read('/notification/'+id);assert.equal(r.status,200);assert.ok(r.body.includes(base+p));return {id,status:r.status}}));
const oldOK=old.filter(x=>x.status==='fulfilled').length;assert.equal(oldOK,notices.length);
const assets=await Promise.all(['favicon.ico','favicon.svg','favicon-32.png','apple-touch-icon.png','icon-192.png','icon-512.png','site.webmanifest','social-card.png'].map(async f=>{const r=await fetch(base+'/'+f);assert.equal(r.status,200,f);return {asset:f,status:r.status,contentType:r.headers.get('content-type')}}));
const redirects=await Promise.all(['http://kynetra.in/','https://www.kynetra.in/'].map(async u=>{const r=await fetch(u,{redirect:'manual'});return {url:u,status:r.status,location:r.headers.get('location')}}));
const out={checkedAt:new Date().toISOString(),pages:results,noticeCount:notices.length,legacyNoticeURLsPassed:oldOK,assets,redirects};
await writeFile('live-seo-evidence.json',JSON.stringify(out,null,2));console.log(JSON.stringify(out,null,2));
