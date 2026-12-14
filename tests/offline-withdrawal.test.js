import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';

test('a confirmed withdrawal evicts saved slugs and listings before going offline',async()=>{
 const script=await readFile('studio-sw.js','utf8');
 for(const status of [404,410]){
  const rows=new Map(),cache={
   keys:async()=>[...rows.keys()].map(url=>new Request(url)),
   delete:async r=>rows.delete(r.url),put:async(r,v)=>rows.set(r.url,v),match:async r=>rows.get(r.url)?.clone()
  };
  let mode=200;
  const navigate=runInNewContext(script+'\npublicNavigation',{
   self:{addEventListener(){}},URL,Response,Headers,caches:{open:async()=>cache},
   fetch:async()=>{
    if(!mode)throw new Error('offline');
    return new Response('<body data-portal><main id="main">Cached page</main></body>',{status:mode,headers:{'Content-Type':'text/html','Cache-Control':'public'}});
   }
  });
  const get=path=>navigate(new Request('https://example.org'+path));
  const id='11111111-1111-4111-8111-111111111111',detail='/notice/new-'+id+'/',alias='/notification/'+id+'/',other='/notice/other-'+id.slice(0,-1)+'2/';
  for(const path of ['/',detail,alias,other])await get(path);
  assert.equal(rows.size,4);
  mode=status;
  assert.equal((await get(detail)).status,status);
  mode=0;
  for(const path of ['/',alias,detail])assert.equal((await get(path)).status,503);
  assert.match(await (await get(other)).text(),/Offline saved copy/);
 }
});
