import assert from 'node:assert/strict';
const base='https://kynetra.in';
async function read(path,kind='json'){
 const start=performance.now(),r=await fetch(base+path,{signal:AbortSignal.timeout(15000)});
 assert.equal(r.status,200,path);
 const body=await (kind==='json'?r.json():r.text());
 console.log(JSON.stringify({path:/[?&]q=/.test(path)?path.split('?')[0]+'?q=[public title]':path,status:r.status,ms:Math.round(performance.now()-start),cdn:r.headers.get('x-vercel-cache')||'unknown',etag:!!r.headers.get('etag')}));
 return {r,body};
}
const [{r:listResponse,body:list},{r:termResponse,body:terms},{body:version},{body:landing}]=await Promise.all([
 read('/api/public-notices?kind=phd'),read('/api/public-notices?view=terms'),read('/version.json'),read('/phd-admissions/','html')]);
assert.equal(list.version,1);assert.ok(Array.isArray(list.items));assert.ok(listResponse.headers.get('etag'));assert.equal(terms.version,1);assert.ok(Array.isArray(terms.terms));assert.ok(termResponse.headers.get('etag'));
assert.ok(Number.isInteger(version.latestVersionCode)&&version.latestVersionCode>=1);assert.ok(version.minSupportedVersionCode>=1&&version.minSupportedVersionCode<=version.latestVersionCode);
if(version.apkUrl){assert.match(version.sha256,/^[a-f0-9]{64}$/i);assert.equal(new URL(version.apkUrl).protocol,'https:')}
assert.match(landing,/data-portal/);const published=landing.match(/class="count">([0-9]+) notices?\b/);assert.ok(published,'PhD landing count missing');
const total=Number(published[1]);assert.equal(list.items.length,Math.min(total,24),'Public API and SSR first page disagree');assert.equal(list.more,total>24);
// An empty result is valid only when the independent SSR count agrees.
if(list.items.length){
 const item=list.items[0];assert.match(item.id,/^[a-f0-9-]{36}$/i);assert.equal(item.kind,'phd');assert.ok(item.title);
 const [{body:detail},{body:search}]=await Promise.all([read('/api/public-notices?id='+encodeURIComponent(item.id)),read('/api/public-notices?kind=phd&q='+encodeURIComponent(item.title.slice(0,250)))]);
 assert.equal(detail.version,1);assert.equal(detail.item.id,item.id);assert.equal(detail.item.title,item.title);assert.ok(Array.isArray(search.items));assert.ok(search.items.some(x=>x.id===item.id),'Exact public title missing from search results');
}
