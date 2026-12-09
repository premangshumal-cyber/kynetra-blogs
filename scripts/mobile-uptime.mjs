import assert from 'node:assert/strict';
const base='https://kynetra.in';
for(const path of ['/api/public-notices?kind=phd','/api/public-notices?view=terms','/version.json']){
 const start=performance.now(),r=await fetch(base+path,{signal:AbortSignal.timeout(15000)});
 assert.equal(r.status,200,path);
 const j=await r.json();
 if(path==='/version.json'){
  assert.ok(Number.isInteger(j.latestVersionCode)&&j.latestVersionCode>=1);
  assert.ok(j.minSupportedVersionCode>=1&&j.minSupportedVersionCode<=j.latestVersionCode);
  if(j.apkUrl){assert.match(j.sha256,/^[a-f0-9]{64}$/i);assert.equal(new URL(j.apkUrl).protocol,'https:')}
 }else{assert.equal(j.version,1);assert.ok(Array.isArray(j.items||j.terms));assert.ok(r.headers.get('etag'))}
 console.log(JSON.stringify({path,status:r.status,ms:Math.round(performance.now()-start),cdn:r.headers.get('x-vercel-cache')||'unknown',etag:!!r.headers.get('etag')}));
}
