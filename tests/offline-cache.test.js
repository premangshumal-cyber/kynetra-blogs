import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const code=await readFile(new URL('../studio-sw.js',import.meta.url),'utf8');
const url='https://kynetra.in/notification/demo';
const html='<!doctype html><html><body data-portal><main id="main">Test notice</main><script>notForOffline()</script></body></html>';
const page=()=>new Response(html,{headers:{'content-type':'text/html','cache-control':'public,max-age=60'}});
function fixture(){
 const listeners=new Map(),entries=new Map();let network=async()=>page(),delay=Promise.resolve(),cacheOpen=async()=>cache;
 const cache={put:async(req,res)=>{await delay;entries.set(req.url,res.clone())},match:async req=>entries.get(req.url)?.clone(),keys:async()=>[...entries.keys()].map(url=>({url})),delete:async req=>entries.delete(req.url)};
 vm.runInNewContext(code,{self:{addEventListener:(name,fn)=>listeners.set(name,fn)},location:{origin:'https://kynetra.in'},URL,Response,Headers,Date,caches:{open:()=>cacheOpen()},fetch:req=>network(req),Promise});
 const nav=(target=url)=>{let response,work;listeners.get('fetch')({request:{url:target,method:'GET',mode:'navigate'},respondWith:p=>{response=p},waitUntil:p=>{work=p}});return {response,work}};
 const seed=(hours)=>entries.set(url,new Response(html,{headers:{'x-kynetra-saved-at':String(Date.now()-hours*3600000),'content-type':'text/html'}}));
 return {nav,entries,seed,setNetwork:fn=>network=fn,setDelay:p=>delay=p,setCacheOpen:fn=>cacheOpen=fn};
}
test('reader navigation responds before cache I/O and keeps worker alive until save',async()=>{
 const f=fixture();let release;f.setDelay(new Promise(r=>release=r));const n=f.nav();
 const response=await Promise.race([n.response,new Promise((_,reject)=>setTimeout(()=>reject(Error('response waited on cache')),500))]);
 assert.equal(response.status,200);assert.equal(await response.text(),html);assert.equal(f.entries.size,0);release();await n.work;assert.equal(f.entries.size,1);
});
test('offline copies expire at six hours and never replay scripts',async()=>{
 const f=fixture();f.setNetwork(async()=>{throw Error('offline')});f.seed(5);
 const saved=await f.nav().response;assert.equal(saved.status,200);assert.match(await saved.text(),/Offline saved copy/);
 const body=await (await f.nav().response).text();assert.doesNotMatch(body,/<script/);assert.match(body,/check the official notice/);
 f.seed(7);assert.equal((await f.nav().response).status,503);
 f.seed(-1);assert.equal((await f.nav().response).status,503);
});
test('withdrawn pages evict saved copies; 503 never substitutes stale content; queries bypass worker',async()=>{
 const f=fixture();f.seed(1);f.setNetwork(async()=>new Response('unavailable',{status:503}));const unavailable=f.nav();assert.equal((await unavailable.response).status,503);await unavailable.work;assert.equal(f.entries.size,1);
 f.setNetwork(async()=>new Response('withdrawn',{status:404}));const withdrawn=f.nav();assert.equal((await withdrawn.response).status,404);await withdrawn.work;assert.equal(f.entries.size,0);
 f.setNetwork(async()=>{throw Error('offline')});assert.equal((await f.nav().response).status,503);
 assert.equal(f.nav(url+'?q=test').response,undefined);
});
test('a withdrawal queued behind an in-flight page write wins',async()=>{
 const f=fixture();let release;f.setDelay(new Promise(r=>release=r));const old=f.nav();await old.response;
 f.setNetwork(async()=>new Response('withdrawn',{status:410}));const withdrawn=f.nav();assert.equal((await withdrawn.response).status,410);
 release();await Promise.all([old.work,withdrawn.work]);assert.equal(f.entries.size,0);
});
test('private HTTP responses never enter public offline cache',async()=>{
 const f=fixture();f.setNetwork(async()=>new Response(html,{headers:{'content-type':'text/html','cache-control':'private,no-store'}}));const n=f.nav();assert.equal((await n.response).status,200);await n.work;assert.equal(f.entries.size,0);
});
