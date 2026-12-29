import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {noticeCard,urgency,categories,searchForm} from '../lib/portal-components.js';
import {noticeActions} from '../lib/portal.js';
import {errorPage} from '../lib/support.js';
import {testServer} from '../scripts/test-server.mjs';
import {splitInteractionCss} from '../scripts/experience-css.mjs';

test('application deadlines follow IST dates and preserve non-application status',()=>{
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const date=days=>new Date(Date.parse(today+'T00:00:00Z')+days*86400000).toISOString().slice(0,10);
 for(const [days,expected] of [[0,'today'],[1,'soon'],[7,'soon'],[8,'mid'],[21,'mid'],[22,'later']]){
  assert.equal(urgency({status:'open',kind:'phd',closes:date(days)}),expected);
 }
 for(const record of [{status:'archived'},{status:'upcoming'},{kind:'merit'},{kind:'admit'},{closes:null},{kind:'exam',metadata:{exam_stage:'schedule'}}]){
  assert.equal(urgency({status:'open',kind:'phd',closes:today,...record}),'neutral');
 }
});
test('cards retain notice and official destinations with independent subject controls',()=>{
 const n={id:'test-a',title:'Admissions & fellowships',kind:'phd',status:'open',terms:['A','B','C','D','E','F'].map(name=>({kind:'subject',name})),source_url:'https://example.edu/apply'};
 const render=n=>noticeCard(n,false,noticeActions(n,true));
 const html=render(n);
 assert.match(html,/href="\/notice\/.+test-a\//);
 assert.match(html,/href="https:\/\/example.edu\/apply"/);
 assert.match(html,/No official PDF is attached/);
 assert.match(html,/No closing date/);
 assert.match(html,/aria-controls="subjects-test-a".*data-extra="2"/);
 assert.match(render({...n,id:'test-b'}),/aria-controls="subjects-test-b"/);
 assert.doesNotMatch(html,/<a\b[^>]*>[^<]*<button/);
 assert.doesNotMatch(render({...n,terms:[]}),/data-extra=/);
});
test('the public theme is built, served and shared with generated errors',async()=>{
 const s=await testServer();
 try{
  const css=await fetch(s.url+'/assets/theme.css');
  assert.equal(css.status,200);
  const source=await readFile(new URL('../assets/theme.css',import.meta.url),'utf8');
  const split=splitInteractionCss(source);
  assert.equal(await css.text(),split.critical);
  const deferred=await fetch(s.url+'/assets/theme.interaction.css');
  assert.equal(deferred.status,200);assert.equal(await deferred.text(),split.deferred);
  assert.match(split.deferred,/@media\(hover:hover\)/);
  assert.equal((await fetch(s.url+'/assets/experience.css')).status,200);
  for(const path of ['/','/notifications?q=missing','/archive/','/about','/contact','/privacy','/not-a-page']){
   const response=await fetch(s.url+path);
   assert.equal(response.status,path==='/not-a-page'?404:200,path);
   const html=await response.text();
   assert.equal(html.split('href="/assets/theme.css"').length,2,path);
   assert.doesNotMatch(html,/href="\/style.css"/);
   assert.match(html,/class="skip"/);
   assert.match(html,/data-kynetra-deferred/);assert.match(html,/href="\/assets\/experience.css"/);
   if(path.includes('q='))assert.match(html,/Clear the filters/);
   if(path==='/contact')assert.match(html,/id="response"/);
  }
  assert.match(errorPage(404),/class="search" action="\/notifications"/);
  assert.doesNotMatch(await (await fetch(s.url+'/studio')).text(),/assets\/theme.css/);
 }finally{await s.close()}
});
test('archive search and category selection retain the filter context',()=>{
 const f={kind:'project',archive:'1',q:'climate',region:'Delhi'};
 const html=categories(f);
 assert.equal((html.match(/class="cat"/g)||[]).length,7);
 assert.match(html,/href="\/archive\/\?kind=project[^"]*" title="[^"]*" aria-current="page"/);
 const form=searchForm(f,true);
 assert.match(form,/action="\/archive"/);
 for(const name of ['kind','q','region'])assert.ok(form.includes('name="'+name+'"'));
 assert.ok(form.includes('value="climate"'));
});

test('suggested searches explicitly reset incompatible category and subject filters',()=>{
 for(const archive of [false,true])for(const kind of ['','phd','project','central','state','exam','admit','merit']){
  const html=searchForm({kind,region:'Delhi',subject_name:'Law',institution:'31',exam_group:'other',recruitment_group:'other',page:3,archive:archive?'1':''},archive);
  assert.match(html,/All categories &amp; states/);
  const links=[...html.matchAll(/data-example href="([^"]+)"/g)];assert.equal(links.length,5);
  for(const link of links){const url=new URL(link[1].replaceAll('&amp;','&'),'https://kynetra.in');assert.equal(url.pathname,archive?'/archive/':'/search');assert.deepEqual([...url.searchParams.keys()],['q']);assert.ok(url.searchParams.get('q'));}
 }
});

test('public release marker contains only the validated build commit',async()=>{
 const marker=JSON.parse(await readFile(new URL('../public/release.json',import.meta.url),'utf8'));
 assert.deepEqual(Object.keys(marker),['commit']);
 const sha=process.env.VERCEL_GIT_COMMIT_SHA||process.env.GITHUB_SHA||'';
 assert.equal(marker.commit,/^[a-f0-9]{40}$/i.test(sha)?sha.toLowerCase():null);
});
