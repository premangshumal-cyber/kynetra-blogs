import test from 'node:test';
import assert from 'node:assert/strict';
import {searchPlan,subjectMatch,tsExpression} from '../lib/search-vocabulary.js';
import {testServer} from '../scripts/test-server.mjs';
import {saveNotice,changeTerm,listNotices,subjectCounts} from '../lib/opportunities.js';
import {validateEligibility,evaluateEligibility} from '../lib/eligibility.js';

test('shared search dictionary: exact, acronym, related, typo, scope and irrelevant cases',()=>{
 const find=(q,n)=>subjectMatch(n,searchPlan(q));
 assert.equal(find('climate science','Climate Science').rank,5);
 assert.equal(find('climate science','Atmospheric Science').label,'Related subject');
 assert.ok(find('climate science','Meteorology').rank);
 assert.ok(find('geology','Earth Sciences').rank);
 assert.ok(find('geology','Ocean Science').rank);
 assert.ok(find('oceanography','Geology').rank);
 assert.ok(find('NTA','National Testing Agency').rank);
 assert.ok(find('National Testing Agency','NTA').rank);
 assert.ok(find('IIT Indore','Indian Institute of Technology Indore').rank);
 assert.equal(find('IIT Indore','Indian Institute of Technology Jammu').rank,0);
 assert.ok(find('remote sensing and GIS','Geoinformatics').rank);
 assert.ok(find('CLIMATE-SCIENCE','Atmospheric Science').rank);
 assert.ok(find('climte science','Climate Science').rank);
 assert.equal(find('climate science','Law').rank,0);
 assert.equal(find('geology','Nursing Sciences').rank,0);
 assert.equal(find('geology','Artificial Intelligence').rank,0);
 assert.equal(find('AI','Sustainability').rank,0);
 assert.ok(find('Geology','Applied Geology').rank);
 assert.ok(find('ocean science','Earth Sciences').rank>find('ocean science','Fisheries Science').rank);
 assert.equal(searchPlan('IIT Indore climate science JRF').groups.length,3);
 assert.ok(tsExpression(['climate science','NTA']).includes('climate <-> science'));
 assert.doesNotMatch(tsExpression(["x'); DROP TABLE opportunities; --"]),/[';]/);
});
test('subject similarity never modifies exact eligibility requirements',()=>{
 const base=validateEligibility({summary:'Fixture',source:'Fixture clause',enabled:true,verified:true,complete:true,pathways:[{label:'MSc',subjectMode:'listed',subjects:['Geology'],subjectEvidence:'Only Geology',criteria:[{label:'Degree',type:'choice',options:['MSc'],evidence:'Degree required'}]}]});
 assert.ok(subjectMatch('Geology',searchPlan('Earth Science')).rank);
 assert.equal(evaluateEligibility(base,[{subject:'Earth Science',criteria:['MSc']}]).status,'fail');
});
test('notification search ranking, institutional aliases, compound queries, filtering, counts and privacy',async()=>{
 const server=await testServer();
 try{
 const {db,url}=server,admin={id:null,role:'administrator'};
 const term=async(kind,name)=>(await db.transaction(q=>changeTerm(q,{kind,name}))).find(t=>t.kind===kind&&t.name===name).id;
 const climate=await term('subject','Climate Science'),atmos=await term('subject','Atmospheric Science'),earth=await term('subject','Earth Sciences'),law=await term('subject','Law'),iit=await term('institution','Indian Institute of Technology Indore'),nta=await term('institution','National Testing Agency');
 const save=async(title,terms,kind='project',extra={})=>db.transaction(q=>saveNotice(q,{title,kind,description:'Official example opportunity.',source_url:'https://example.edu/notice.pdf',state:'published',terms,...extra},admin));
 await save('Atmospheric Science fellowship',[atmos,iit], 'project',{closes:'2099-01-01'});
 await save('Climate Science fellowship',[climate,iit],'project',{closes:'2099-12-31'});
 await save('Geoscience research opportunity',[earth]);
 await save('Law research opportunity',[law]);
 await save('Private Climate Science draft',[climate],'project',{state:'draft'});
 await save('Expired climate opportunity',[climate],'project',{closes:'2000-01-01'});
 await save('National Testing Agency admission notice',[nta],'exam',{metadata:{exam_group:'other',exam_name:'Example examination'}});
 await save('NTA scholarship update',[nta],'project');
 const search=async(q,extra={})=>(await listNotices(db.query,{q,...extra})).items;
 const a=await search('climate science',{kind:'project'});
 assert.equal(a[0].title,'Climate Science fellowship');assert.ok(a.some(n=>n.title==='Atmospheric Science fellowship'&&n.search_match==='related'));
 assert.ok(!a.some(n=>/Private|Expired|Law/.test(n.title)));
 assert.ok((await search('geology',{kind:'project'})).some(n=>n.title==='Geoscience research opportunity'));
 assert.ok((await search('ocean science',{kind:'project'})).some(n=>n.title==='Geoscience research opportunity'));
 assert.ok((await search('NTA')).some(n=>n.title==='National Testing Agency admission notice'));
 assert.ok((await search('National Testing Agency')).some(n=>n.title==='NTA scholarship update'));
 const combined=await search('IIT Indore climate science',{kind:'project'});assert.equal(combined.length,2);
 assert.equal((await search('climate science',{kind:'project',subject:String(atmos)})).length,1);
 assert.equal((await subjectCounts(db.query,{kind:'project',q:'climate science'})).total,a.length);
 const html=await (await fetch(url+'/research-projects/?q=climate%20science')).text();
 assert.match(html,/Related subject match/);assert.match(html,/\/subject-finder\.js/);assert.match(html,/Search category/);
 assert.doesNotMatch(html,/Private Climate Science draft/);
 assert.equal((await fetch(url+'/subject-finder.js')).status,200);
 }finally{await server.close()}
});
