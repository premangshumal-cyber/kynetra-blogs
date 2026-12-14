import test from 'node:test';
import assert from 'node:assert/strict';
import {serveMedia} from '../edge/media.js';
const url='https://example.test/media/test.pdf';
const bytes=new TextEncoder().encode('%PDF-123456');
const assets={fetch:async()=>new Response(bytes,{headers:{'Content-Type':'application/pdf','Content-Length':bytes.byteLength,ETag:'"original"'}})};
test('single, suffix and unsatisfiable ranges when storage ignores Range',async()=>{
 for(const [range,status,body] of [['bytes=0-3',206,'%PDF'],['bytes=-3',206,'456'],['bytes=100-',416,'']]){
  const r=await serveMedia(new Request(url,{headers:{Range:range}}),assets,url);
  assert.equal(r.status,status);assert.equal(await r.text(),body);assert.equal(r.headers.get('Accept-Ranges'),'bytes');
 }
 const full=await serveMedia(new Request(url,{headers:{Range:'bytes=1-2','If-Range':'"different"'}}),assets,url);
 assert.equal(full.status,200);assert.equal(await full.text(),'%PDF-123456');
});

test('a streamed public asset with a verified build size supports ranges',async()=>{
 const streamed={fetch:async request=>{
  assert.equal(request.headers.get('Accept-Encoding'),'identity');
  return new Response(bytes,{headers:{'Content-Type':'application/pdf'}});
 }};
 const result=await serveMedia(new Request(url,{headers:{Range:'bytes=2-4'}}),streamed,url,bytes.length);
 assert.equal(result.status,206);
 assert.equal(result.headers.get('Content-Range'),'bytes 2-4/11');
 assert.equal(await result.text(),'DF-');
});

test('Vercel PDF fallback honours If-Range and closes unsatisfiable streams',async()=>{
 const {rangeResponse}=await import('../edge/media.js');
 for(const [range,validator,status,body] of [['bytes=1-3','"pdf"',206,'PDF'],['bytes=-0','"pdf"',416,''],['bytes=0-1','"old"',200,'%PDF-123456']]){
  const response=await rangeResponse({method:'GET',headers:new Headers({Range:range,'If-Range':validator})},
   new Response(new Response(bytes).body,{headers:{ETag:'"pdf"'}}),bytes.length);
  assert.equal(response.status,status);
  assert.equal(await response.text(),body);
 }
});
