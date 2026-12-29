import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {vector} from '@electric-sql/pglite-pgvector';
import {parseIntent,assess,fuse} from '../lib/discovery/intent.js';
import {discover,ranking} from '../lib/discovery/search.js';
import {listNotices,noticeFilters,subjectCounts} from '../lib/opportunities.js';
import {model} from '../lib/discovery/model.js';
import {split,extract} from '../scripts/discovery/prepare.mjs';
import {manageSearch} from '../lib/discovery/admin.js';
import {opportunityHandler} from '../api/opportunities.js';
const row={title:'Water research',core:'hydrology MSc',context:'Fellowship ₹35,000. GATE mandatory.',kind:'project',closes:'2027-01-01',region:'Gujarat'};
test('named topics outrank broad subject lists without overriding exact titles',()=>{
 const p=parseIntent('remote sensing');
 const hit=(id,title,similarity,exact_title=false)=>assess({...row,id,revision:1,title,similarity,exact_title,subjects:['remote sensing']},p);
 const rows=fuse([hit('a','General project recruitment',0.91),hit('z','Microwave Remote Sensing and Forest Biomass',0.85),hit('b','Remote sensing',0.81,true)]);
 assert.deepEqual(rows.map(r=>r.reason),['Exact title','Title match','Subject match']);
});
test('English, Bengali and Hindi intents and explicit constraints',()=>{
 assert.equal(parseIntent('ভূগোলে পিএইচডি').mapped,'geography');
 assert.deepEqual(parseIntent('एमएससी के लिए सरकारी नौकरी').kind,['central','state']);
 assert.equal(parseIntent('PhD opportunities in West Bengal').location,'West Bengal');
 assert.equal(parseIntent('Geograpyh projects').mapped,'geography');
 assert.equal(parseIntent('NET qualified for PhD admission only').netOnly,true);
 for(const q of ['Research projects with fellowship above ₹40,000','Hydrology projects with GATE without GATE','projects closing before 2026-12-01','PhD in hydrology','projects in Delhi','xyzabcq'])assert.equal(assess(row,parseIntent(q)),null,q);
 for(const q of ['Research projects with fellowship above ₹30,000','projects in Gujarat','Hydrology projects without GATE','Research projects related to river morphology'])assert.ok(assess(row,parseIntent(q)),q);
});
test('Reviewed alternatives, incomplete evidence, no CGPA conversion and nonbinding criteria',()=>{
 const route={subjectMode:'any',criteria:[{type:'confirm',label:'GATE mandatory?'}]};
 const check=(paths,q='Hydrology projects without GATE')=>assess({...row,eligibility:{verified:true,complete:true,pathways:paths}},parseIntent(q));
 assert.equal(check([route]),null);
 assert.ok(check([route,{subjectMode:'unknown',criteria:[]}]));
 assert.ok(check([{...route,criteria:[{...route.criteria[0],advisory:true}]}]));
 const marks={...route,criteria:[{type:'minimum',unit:'%',label:'Marks',value:60}]};
 assert.equal(check([marks],'projects with 55% marks'),null);
 assert.match(check([marks],'projects with 7 CGPA').verification,/verification/);
 assert.match(assess(row,parseIntent('Hydrology projects without GATE')).verification,/verification/);
});
test('Bounded extraction and chunk overlap',()=>{
 assert.throws(()=>extract(Buffer.from('invalid')));
 const parts=split('word '.repeat(1300));assert.ok(parts.length>6&&parts.every(s=>s.length<=950));
 assert.ok(parts[1].startsWith(parts[0].slice(-96)));
});
test('Only Studio administrators can control indexing',async()=>{
 const res={setHeader(){},status(n){this.code=n;return this},json(){}};
 await opportunityHandler({query:async()=>({rows:[]})})({method:'POST',headers:{},body:{action:'discovery'}},res);
 assert.equal(res.code,401);
});
test('Real pgvector, revision isolation, filters, pagination, excerpts, kill switch and model mismatch',async()=>{
 const db=new PGlite({extensions:{vector}}),q=db.query.bind(db);
 try{
 for(const path of ['schema','discovery','discovery'])await db.exec(await readFile(new URL('../db/'+path+'.sql',import.meta.url),'utf8'));
 const v=JSON.stringify([1,...Array(383).fill(0)]);
 await q("INSERT INTO discovery.topics VALUES('hydrology',$1)",[v]);
 await q("INSERT INTO discovery.passages(hash,body,embedding) VALUES('abc','special palaeochannel monitoring by a research group',$1)",[v]);
 await q("INSERT INTO opportunities(id,title,kind,region,description,state,publish_at,closes) SELECT gen_random_uuid(),'Hydrology '||i,'project','Gujarat','description','published',now()-i*interval '1 hour',current_date+i FROM generate_series(1,30)i");
 const id=(await q('SELECT id FROM opportunities ORDER BY title LIMIT 1')).rows[0].id;
 const payload={model,documents:[{id,revision:1,parts:[{hash:'abc',page:7}]}]};
 await q('SELECT discovery.ingest($1)',[JSON.stringify(payload)]);
 await assert.rejects(q('SELECT discovery.ingest($1)',[JSON.stringify({...payload,model:'bad'})]));
 const search=async (raw,extra={})=>{const f={q:raw,kind:'project',...extra};await discover(q,f,noticeFilters,true);return f};
 assert.equal((await search('hydrology'))[ranking],undefined);
 await q('UPDATE discovery.settings SET enabled=true');
 const panel=await manageSearch({query:q},{operation:'status'});
 assert.equal(panel.status.indexed,1);assert.equal(panel.status.pending,29);
 await manageSearch({query:q},{operation:'one',id});
 await manageSearch({query:q},{operation:'batch'});
 await manageSearch({query:q},{operation:'retry'});
 await assert.rejects(manageSearch({query:q},{operation:'one',id:'invalid'}));
 const f=await search('Hydrology projects without GATE',{sort:'closing'});
 assert.equal(f[ranking].length,30);assert.ok(f[ranking].some(x=>x.semantic>0.99));
 assert.equal((await subjectCounts(q,f)).total,30);
 assert.equal((await listNotices(q,f)).items[0].title,'Hydrology 1');
 assert.equal((await listNotices(q,{...f,page:2})).items.length,6);
 assert.equal((await search('hydrology',{region:'Delhi'}))[ranking].length,0);
 const hit=await search('palaeochannel');
 assert.match(hit[ranking][0].reason,/page 7/);
 assert.match(hit[ranking][0].excerpt,/palaeochannel/);
 await q("UPDATE opportunities SET revision=2 WHERE id=$1",[id]);
 assert.equal((await search('palaeochannel'))[ranking].length,0);
 assert.equal((await listNotices(q,hit)).items.length,0);
 await q("UPDATE opportunities SET state='draft' WHERE id=$1",[id]);
 assert.equal((await search('hydrology'))[ranking].length,29);
 }finally{await db.close()}
});
import {limiter} from '../lib/discovery/limits.js';
test('Rate limit has isolated counters, expiry and no dependence on model credentials',()=>{
 const allow=limiter(2);
 assert.ok(allow('reader',5)&&allow('reader',6));assert.ok(!allow('reader',7));
 assert.ok(allow('another',8)&&allow('reader',61000));
});
test('Money, location and age evidence remains specific',()=>{
 assert.equal(assess({...row,context:'Application fee ₹35000'},parseIntent('projects with fellowship above ₹30000')),null);
 assert.equal(assess({...row,context:'Upper age limit 35 years.'},parseIntent('projects below 30 years')),null);
 assert.ok(assess({...row,context:'Upper age limit 28 years.'},parseIntent('projects below 30 years')));
 assert.equal(parseIntent('IIT Delhi').topic,'iit delhi');
});
test('The public topic catalogue and additional language aliases stay aligned',()=>{
 for(const [q,expected] of [['রসায়ন','chemistry'],['कृषि','agriculture'],['கணினி அறிவியல்','computer science'],['ભૂગોળ','geography'],['Aerospace Engineering','aerospace engineering']]){
  assert.equal(parseIntent(q).mapped,expected);
 }
});
test('Mixed languages, longer questions and explicit alternative exams preserve intent',()=>{
 for(const [text,topic,place] of [
  ['ভূগোলে পিএইচডি করার সুযোগ','geography'],
  ['पश्चिम बंगाल में भूगोल पीएचडी','geography','West Bengal'],
  ['PhD in Geography with NET but without JRF','geography'],
  ['Hydrology research without mandatory GATE','hydrology'],
  ['GATE ছাড়া জলবিদ্যা গবেষণা','hydrology'],
  ['Research opportunities related to river sediment transport','sediment transport'],
  ['Climate science PhD in West Bengal','climate science','West Bengal']
 ]){
  const p=parseIntent(text);
  assert.equal(p.mapped,topic,text);assert.equal(p.location,place,text);
 }
 const net=parseIntent('PhD in Geography with NET but without JRF');
 assert.deepEqual(net.negative,['jrf']);assert.deepEqual(net.exams,['net']);
 for(const text of ['Hydrology research without mandatory GATE','GATE ছাড়া জলবিদ্যা গবেষণা']){
  assert.deepEqual(parseIntent(text).negative,['gate']);assert.deepEqual(parseIntent(text).exams,[]);
 }
 assert.deepEqual(parseIntent('Hydrology research without mandatory GATE').kind,['project']);
 assert.deepEqual(parseIntent('Geography PhD research without JRF').kind,['phd']);
 assert.ok(assess({...row,context:'Satellite data from ERA5'},parseIntent('Research projects involving CHIRPS or ERA5 data')));
 assert.ok(assess({...row,core:'Remote sensing synthetic aperture radar'},parseIntent('Remote sensing projects involving SAR')));
 assert.ok(assess({...row,core:'Senior Research Fellow'},parseIntent('SRF opportunities')));
 assert.ok(assess({...row,core:'Project Associate I'},parseIntent('Project Associate positions')));
});
test('Mandatory JRF and alternative entrance routes are distinct and never confer eligibility',()=>{
 const query=parseIntent('PhD in Geography with NET but without JRF');
 const check=(labels,complete=true)=>assess({...row,kind:'phd',core:'Geography NET',context:'NET admitted for doctoral research',eligibility:{
  verified:true,complete,pathways:labels.map(label=>({subjectMode:'any',criteria:[{type:'confirm',label}]}))
 }},query);
 assert.equal(check(['JRF mandatory']),null);
 for(const labels of [['NET mandatory'],['JRF mandatory','Institute entrance examination accepted'],['JRF mandatory','GATE qualified'],['JRF exemption available'],['JRF preferred'],['NET qualified for PhD admission only']]){
  assert.match(check(labels).verification,/verification required/);
 }
 assert.match(check(['JRF mandatory'],false).verification,/verification required/);
});

test('Literal merit-list titles survive inferred PhD intent while explicit filters and withdrawal still apply',async()=>{
 const db=new PGlite({extensions:{vector}}),q=db.query.bind(db);
 try{
  for(const name of ['schema','discovery'])await db.exec(await readFile(new URL('../db/'+name+'.sql',import.meta.url),'utf8'));
  await q('UPDATE discovery.settings SET enabled=true');
  const title='Regional university – PhD mathematics second merit list';
  const {rows:[{id}]}=await q("INSERT INTO opportunities(id,title,kind,region,description,state,publish_at) VALUES(gen_random_uuid(),$1,'merit','Gujarat','Selection results','published',now()) RETURNING id",[title]);
  const run=async extra=>{
   const f={q:title.toUpperCase(),...extra};
   await discover(q,f,noticeFilters);
   return (await listNotices(q,f)).items;
  };
  const first=await run({});
  assert.equal(first[0]?.id,id);
  assert.equal(first[0].discovery.reason,'Exact title');
  for(const f of [{kind:'phd'},{region:'Delhi'},{archive:'1'},{q:'PhD mathematics'}])assert.equal((await run(f)).length,0);
  await q("UPDATE opportunities SET state='draft' WHERE id=$1",[id]);
  assert.equal((await run({})).length,0);
  const eligibility={verified:true,complete:true,pathways:[{subjectMode:'any',criteria:[{type:'confirm',label:'GATE mandatory?'}]}]};
  assert.equal(assess({...row,exact_title:true,eligibility},parseIntent('Hydrology projects without GATE')),null);
 }finally{await db.close()}
});

test('Doctoral synonyms, research roles and academic deadlines respect scope',async()=>{
 const doctoral=parseIntent('Doctoral admission in Geography');
 assert.deepEqual(doctoral.kind,['phd']);
 assert.equal(doctoral.mapped,'geography');
 assert.equal(parseIntent('postdoctoral').kind,null);
 for(const raw of ['Remote sensing research fellowship','Environmental science research positions'])
  assert.deepEqual(parseIntent(raw).kind,['project']);
 const assistant=parseIntent('GIS research assistant positions');
 assert.equal(assistant.mapped,'gis');
 assert.equal(assess({...row,core:'GIS',title:'Programme Assistant'},assistant),null);
 assert.ok(assess({...row,core:'GIS',title:'Research Assistant'},assistant));
 const f={q:'Academic vacancies with approaching deadlines'};
 const intent=parseIntent(f.q);
 const faculty={...row,title:'Assistant Professor',kind:'state'};
 assert.ok(assess(faculty,intent));
 assert.equal(assess({...faculty,closes:null},intent),null);
 assert.equal(assess({...faculty,kind:'admit'},intent),null);
 assert.equal(assess({...faculty,title:'Office Assistant'},intent),null);
 const q=async sql=>({rows:sql.includes('SELECT enabled')?[{enabled:true,model}]:[]});
 const explicit={...f,sort:'newest'};
 await discover(q,f,noticeFilters);
 await discover(q,explicit,noticeFilters);
 assert.equal(f.sort,'closing');
 assert.equal(explicit.sort,'newest');
});
