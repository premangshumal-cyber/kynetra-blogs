import test from 'node:test';
import assert from 'node:assert/strict';
import {testServer} from '../scripts/test-server.mjs';
test('named account permissions, session revocation, validated themes and aggregate reports',async()=>{
 const app=await testServer();
 const post=async(path,b,cookie,token)=>{const r=await fetch(app.url+'/api/'+path,{method:'POST',headers:{'Content-Type':'application/json',origin:app.url,...(cookie?{cookie}:{}),...(token?{authorization:'Bearer '+token}:{})},body:JSON.stringify(b)});return [r,r.status===204?{}:await r.json()]};
 try{
  const [login]=await post('content',{action:'login'},null,app.secret);const owner=login.headers.get('set-cookie').split(';')[0];
  const [created]=await post('accounts',{action:'create',username:'writer',role:'author',password:'a local fixture passphrase'},owner);assert.equal(created.status,200);
  const [auth]=await post('accounts',{action:'login',username:'writer',password:'a local fixture passphrase'});assert.equal(auth.status,200);
  const author=auth.headers.get('set-cookie').split(';')[0];
  let [r]=await post('content',{action:'backup'},author);assert.equal(r.status,403);
  [r]=await post('content',{action:'saveArticle',version:0,article:{title:'Private note',status:'published',html:'<p>Body</p>'}},author);assert.equal(r.status,403);
  let [,s]=await post('content',{action:'saveArticle',version:0,article:{title:'Private note',status:'draft',html:'<p>Body</p>'}},author);assert.equal(s.articles.length,1);
  const id=s.savedId;
  [,s]=await post('content',{action:'saveArticle',version:1,article:{title:'Published',status:'published',html:'<p>Body</p>'}},owner);
  const published=s.savedId;
  [r]=await post('content',{action:'getArticle',id:published},author);assert.equal(r.status,404);
  [r]=await post('management',{action:'saveDesign',design:{analytics:true},version:0,publish:true},author);assert.equal(r.status,403);
  const [,design]=await post('management',{action:'saveDesign',design:{analytics:true,accent:'invalid',width:50000},version:0,publish:true},owner);assert.equal(design.live.width,1000);assert.equal(design.live.accent,'#24449a');
  [r]=await post('management',{action:'count',event:'view',id:published});assert.equal(r.status,204);
  await post('management',{action:'count',event:'view',id});
  const date=new Date().toISOString().slice(0,10),[,report]=await post('management',{action:'report',start:date,end:date},owner);assert.equal(report.length,1);assert.equal(report[0].count,1);
  const [,accounts]=await post('accounts',{action:'list'},owner);
  const userId=accounts[0].id;
  const [changed,roles]=await post('accounts',{action:'role',role:'editor',id:userId},owner);
  assert.equal(changed.status,200);assert.equal(roles[0].role,'editor');
  [r]=await post('content',{action:'list'},author);assert.equal(r.status,401);
  const [,disabled]=await post('accounts',{action:'disable',id:userId},owner);
  assert.equal(disabled[0].enabled,false);
  const [,enabled]=await post('accounts',{action:'enable',id:userId},owner);
  assert.equal(enabled[0].enabled,true);
  [r]=await post('content',{action:'list'},author);assert.equal(r.status,401);
 }finally{await app.close()}
});

