import test from 'node:test';
import assert from 'node:assert/strict';
import {testServer} from '../scripts/test-server.mjs';
import {design} from '../lib/preferences.js';
import {paletteCSS} from '../lib/brand-theme.js';

test('legacy appearance and invalid palettes stay blue, red text meets AA',()=>{
 for(const value of [undefined,null,'purple','red;display:none']){
  assert.equal(design({brandTheme:value}).brandTheme,'blue');
  assert.equal(paletteCSS(value),'');
 }
 const lum=s=>s.match(/../g).reduce((sum,c,i)=>{
  const x=parseInt(c,16)/255;
  return sum+[.2126,.7152,.0722][i]*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
 },.05);
 for(const [light,dark] of [['ffffff','b20e25'],['ffedef','b20e25'],['ffadb4','461d29'],['ffe8ea','ae1229']])assert.ok(lum(light)/lum(dark)>=4.5);
});
test('admin theme round trip preserves independent live and draft settings',async()=>{
 const app=await testServer();
 const post=(endpoint,body,cookie,origin=app.url)=>fetch(app.url+'/api/'+endpoint,{method:'POST',headers:{origin,'Content-Type':'application/json',...(cookie?{cookie}:{authorization:'Bearer '+app.secret})},body:JSON.stringify(body)});
 const login=async()=> (await post('content',{action:'login'})).headers.get('set-cookie').split(';')[0];
 try{
  const owner=await login();
  const save={action:'saveDesign',version:0,brandOnly:true,design:{brandTheme:'red'},publish:false};
  const send=(body,cookie=owner)=>post('management',body,cookie);
  assert.equal((await send(save,'invalid=x')).status,403);
  assert.equal((await post('management',save,owner,'https://example.invalid')).status,403);
  await post('accounts',{action:'create',username:'writer',role:'author',password:'a local fixture passphrase'},owner);
  const writer=await post('accounts',{action:'login',username:'writer',password:'a local fixture passphrase'});
  assert.equal((await send(save,writer.headers.get('set-cookie').split(';')[0])).status,403);
  await app.db.query(`UPDATE appearance SET draft='{"width":850}',live='{"width":720}' WHERE singleton=1`);
  assert.equal((await send({...save,design:{brandTheme:'other'}})).status,400);
  const draft=await (await send(save)).json();
  assert.equal(draft.draft.brandTheme,'red');assert.equal(draft.live.brandTheme,'blue');
  const read=async path=>(await fetch(app.url+path)).text();
  assert.equal(await read('/brand-palette'),'');
  assert.equal((await send(save)).status,409);
  const other=await login();
  const live=await (await send({...save,version:draft.version,publish:true},other)).json();
  assert.equal(live.live.width,720);assert.equal(live.draft.width,850);
  assert.equal((await (await send({action:'design'},other)).json()).live.brandTheme,'red');
  assert.equal(await read('/brand-palette'),paletteCSS('red'));
  assert.match(await read('/'),/data-brand-theme="red"/);
  const history=await (await send({action:'history'},other)).json();
  const revert=await (await send({...save,version:live.version,publish:true,design:{brandTheme:design(history[0].document).brandTheme}},other)).json();
  assert.equal(revert.live.brandTheme,'blue');
 }finally{await app.close()}
});
