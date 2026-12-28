import test from 'node:test';
import assert from 'node:assert/strict';
import {testServer} from '../scripts/test-server.mjs';
test('draft actions require admin access, same origin, and explicit configuration',async()=>{
 const app=await testServer();
 const post=(path,body,cookie,origin=app.url,token)=>fetch(app.url+'/api/'+path,{method:'POST',headers:{'Content-Type':'application/json',origin,...(cookie?{cookie}:{}),...(token?{authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
 const id='a0000000-0000-4000-8000-000000000001';
 try{
  let r=await post('management',{action:'createZohoDraft',id});assert.equal(r.status,403);
  const login=await post('content',{action:'login'},null,app.url,app.secret);
  const owner=login.headers.get('set-cookie').split(';')[0];
  r=await post('management',{action:'zohoDraftStatus'},owner);assert.equal(r.status,200);assert.deepEqual(await r.json(),{enabled:false});
  r=await post('management',{action:'createZohoDraft',id},owner,'https://untrusted.example.invalid');assert.equal(r.status,403);
  r=await post('management',{action:'createZohoDraft',id},owner);assert.equal(r.status,503);
  r=await post('accounts',{action:'create',username:'writer',role:'author',password:'a local fixture passphrase'},owner);assert.equal(r.status,200);
  r=await post('accounts',{action:'login',username:'writer',password:'a local fixture passphrase'});
  const author=r.headers.get('set-cookie').split(';')[0];
  r=await post('management',{action:'createZohoDraft',id},author);assert.equal(r.status,403);
 }finally{await app.close()}
});
