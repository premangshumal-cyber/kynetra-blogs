import test from 'node:test';
import assert from 'node:assert/strict';
import {validateEligibility,evaluateEligibility} from '../lib/eligibility.js';
import {testServer} from '../scripts/test-server.mjs';
import {getNotice,saveNotice} from '../lib/opportunities.js';
import {noticePath} from '../lib/academic.js';
const base={summary:'Example fixture only',source:'Example clause 4, page 2',verified:true,complete:true,enabled:true,pathways:[{label:'MSc pathway',subjectMode:'allied',subjects:['Geology','Earth Science','Ocean Science','Climate Science'],subjectEvidence:'Example: named subjects or equivalent/relevant subject',criteria:[{label:'Degree',type:'choice',options:['MSc'],evidence:'Example: MSc'},{label:'Marks (%)',type:'minimum',value:55,unit:'%',evidence:'Example: 55%'}]}]};
const config=validateEligibility(base);
test('exact named subjects pass; allied geography requires validation; exhaustive list rejects',()=>{
 assert.equal(evaluateEligibility(config,[{subject:'Geology',criteria:['MSc',55]}]).status,'pass');
 assert.equal(evaluateEligibility(config,[{subject:'Geography',criteria:['MSc',60]}]).status,'review');
 const strict=validateEligibility({...base,pathways:[{...base.pathways[0],subjectMode:'listed'}]});
 assert.equal(evaluateEligibility(strict,[{subject:'Geography',criteria:['MSc',60]}]).status,'fail');
 assert.equal(evaluateEligibility(strict,[{subject:'  geology  ',criteria:['MSc',60]}]).status,'pass');
 assert.equal(evaluateEligibility(strict,[{subject:'Geology',criteria:['MSc',54.99]}]).status,'fail');
 assert.equal(evaluateEligibility(strict,[{subject:'Geology',criteria:['MSc','']}]).status,'review');
 assert.equal(evaluateEligibility(config,[{subject:'Geography',criteria:['BA',60]}]).status,'fail');
 assert.equal(evaluateEligibility({...config,complete:false},[{subject:'Geology',criteria:['MSc',60]}]).status,'review');
 assert.equal(evaluateEligibility(null,[]).status,'review');
 assert.throws(()=>validateEligibility({...base,verified:false}),/verification/);
 assert.throws(()=>validateEligibility({...base,pathways:[{...base.pathways[0],subjects:['Others']}]}),/actual subject/);
});
test('alternative category thresholds are independent, unknown answers stay unknown',()=>{
 const alt=validateEligibility({...base,pathways:[{...base.pathways[0],label:'General',criteria:[{type:'choice',label:'Category',options:['General'],evidence:'Example'},{type:'minimum',label:'Marks %',value:55,evidence:'Example'}]},{...base.pathways[0],label:'Reserved',criteria:[{type:'choice',label:'Category',options:['SC','ST'],evidence:'Example'},{type:'minimum',label:'Marks %',value:50,evidence:'Example'}]}]});
 assert.equal(evaluateEligibility(alt,[{subject:'Geology',criteria:['SC',52]},{subject:'Geology',criteria:['SC',52]}]).status,'pass');
 assert.equal(evaluateEligibility(alt,[{subject:'Geology',criteria:['General',52]},{}]).status,'review');
 assert.equal(evaluateEligibility(alt,[{subject:'Geology',criteria:['General',52]},{subject:'Geology',criteria:['General',52]}]).status,'fail');
});
test('public exam and document routes; persisted rules, subject tags, privacy, source edit invalidation',async()=>{
 const server=await testServer();const {db,url}=server,admin={id:null,role:'administrator'},save=n=>db.transaction(q=>saveNotice(q,n,admin)),get=id=>getNotice(db.query,id);
 try{
  const record={title:'Example GATE exam',kind:'exam',region:'',description:'Example notice for testing only.',source_url:'https://example.edu/notice.pdf',state:'published',metadata:{exam_group:'gate',exam_name:'GATE',eligibility:config},terms:[]};
  const {id}=await save(record),n=await get(id);assert.equal(n.metadata.eligibility.complete,true);assert.ok(n.terms.some(t=>t.name==='Geology'));
  for(const path of ['/exams/','/exams/gate/','/exams/net/','/exams/cuet/','/admit-cards/','/merit-lists/'])assert.equal((await fetch(url+path)).status,200,path);
  const detail=await (await fetch(url+noticePath(n))).text();assert.match(detail,/Your eligibility/);assert.match(detail,/Eligibility criteria/);assert.match(detail,/eligibility-client\.js/);assert.match(detail,/Others — enter manually/);assert.doesNotMatch(detail,/"@type":"JobPosting"/);
  assert.match(await (await fetch(url+'/exams/gate/')).text(),/Example GATE exam/);assert.doesNotMatch(await (await fetch(url+'/exams/net/')).text(),/Example GATE exam/);
  const related=await save({...record,title:'Example GATE linked recruitment',kind:'central',metadata:{exam_group:'gate'},terms:[]});assert.match(await (await fetch(url+'/central-government-jobs/?exam_group=gate')).text(),/Example GATE linked recruitment/);
  const doc=await save({...record,title:'Example merit list',kind:'merit',metadata:{exam_group:'gate'},terms:[]});const html=await (await fetch(url+noticePath(await get(doc.id)))).text();assert.match(html,/not a new application/);assert.doesNotMatch(html,/id="eligibility-form"/);
  const expired=await save({...record,title:'Example closed merit list',kind:'merit',closes:'2000-01-01',metadata:{exam_group:'gate'},terms:[]});assert.match(await (await fetch(url+'/merit-lists/')).text(),/Example closed merit list/);
  const update=await save({...record,title:'Example schedule',metadata:{...record.metadata,exam_stage:'schedule'}});const schedule=await (await fetch(url+noticePath(await get(update.id)))).text();assert.match(schedule,/Exam update/);assert.match(schedule,/not an application form/);
  await save({...n,source_url:'https://example.edu/revised.pdf',terms:n.terms});const changed=await get(id);assert.equal(changed.metadata.eligibility.complete,false);
  assert.doesNotMatch(await (await fetch(url+noticePath(changed))).text(),/id="your-eligibility"/);
  await save({...changed,metadata:{...changed.metadata,eligibility:{...config,enabled:false}},eligibility_reconfirmed:true,terms:changed.terms});assert.doesNotMatch(await (await fetch(url+noticePath(await get(id)))).text(),/id="your-eligibility"/);
  await save({...await get(id),metadata:{...changed.metadata,eligibility:config},eligibility_reconfirmed:true,terms:changed.terms});assert.match(await (await fetch(url+noticePath(await get(id)))).text(),/id="your-eligibility"/);
  const shown=await get(id);await save({...shown,metadata:{...shown.metadata,eligibility:{...shown.metadata.eligibility,enabled:false}},terms:shown.terms});const hidden=await get(id);assert.equal(hidden.metadata.eligibility.verified,true);assert.equal(hidden.metadata.eligibility.enabled,false);assert.doesNotMatch(await (await fetch(url+noticePath(hidden))).text(),/id="your-eligibility"/);
  const draft=await save({...record,title:'Private example exam',state:'draft'});assert.equal((await fetch(url+'/notification/'+draft.id)).status,404);
  assert.equal((await fetch(url+'/eligibility-client.js')).status,200);
 }finally{await server.close()}
});

test('custom option results, range and advisory conditions',()=>{const cfg=validateEligibility({...base,pathways:[{...base.pathways[0],criteria:[{label:'Exam',type:'custom',answers:[{name:'Qualified',outcome:'pass'},{name:'Equivalence pending',outcome:'review'},{name:'Not qualified',outcome:'fail'}],evidence:'Example'},{label:'Age',type:'range',min:21,max:35,evidence:'Example'},{label:'Preferred experience',type:'minimum',value:5,advisory:true,evidence:'Example'}]}]});assert.equal(evaluateEligibility(cfg,[{subject:'Geology',criteria:['Qualified',30,0]}],0).status,'pass');assert.equal(evaluateEligibility(cfg,[{subject:'Geology',criteria:['Equivalence pending',30,0]}],0).status,'review');assert.equal(evaluateEligibility(cfg,[{subject:'Geology',criteria:['Qualified',36,0]}],0).status,'fail')});
