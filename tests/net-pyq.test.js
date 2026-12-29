import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeNetPaper,safePaperURL,netRows,netPaperPage,netPaperHtml,netPaperCount,loadNetRows } from '../lib/net-pyq.js';
import { explore } from '../lib/explore.js';
const row=(overrides={})=>({exam:'UGC NET',year:2025,session:'June 2025',subject:'Geography',code:'80',paper:'Question paper',shift:'1',date:'2025-06-20',source:'https://nta.ac.in/Downloads',url:'https://nta.ac.in/paper.pdf',status:'available',verification:'official-index',...overrides});
test('catalogue validates safe links and preserves available evidence rather than broken duplicate',()=>{
  assert.equal(safePaperURL('javascript:alert(1)'),'');assert.equal(safePaperURL('https://example.org:8080/a.pdf'),'');assert.equal(safePaperURL('https://u:p@example.org/a.pdf'),'');
  assert.throws(()=>normalizeNetPaper(row({url:'javascript:alert(1)'})));
  const data=netRows([row({status:'unavailable',url:''}),row(),row({date:'2025-06-21',url:'https://nta.ac.in/paper2.pdf'})]);
  assert.equal(data.length,2);assert.equal(data.filter(x=>x.url).length,2);
});
test('subject and session filters, availability and pagination are accurate',()=>{
  const data=netRows([row(),row({subject:'Commerce',code:'8'}),row({exam:'CSIR NET',subject:'Life Sciences',code:'',status:'unavailable',url:''}),row({year:2024,session:'December 2024',date:'2024-12-20',status:'unavailable',url:''})]);
  assert.equal(netPaperPage({exam:'UGC NET',subject:'Geography'},data).count,2);
  assert.equal(netPaperPage({exam:'UGC NET',subject:'Geography',available:'available'},data).count,1);
  assert.equal(netPaperPage({q:'geography 2025'},data).count,1);
  assert.equal(netPaperPage({exam:'CSIR NET'},data).count,1);
  assert.equal(netPaperPage({exam:'UGC NET',year:'2024'},data).count,1);
  assert.equal(netPaperPage({exam:'UGC NET',subject:'UGC NET:80'},data).count,2);
  const many=netRows(Array.from({length:40},(_,i)=>row({shift:String(i+1)})));
  assert.equal(netPaperPage({},many).rows.length,36);assert.equal(netPaperPage({page:'2'},many).rows.length,4);assert.equal(netPaperPage({page:'100'},many).page,2);
});
test('available PDF is linked and unavailable PDF expands a clear message',()=>{
  const data=netRows([row(),row({subject:'History',code:'6',status:'unavailable',url:''})]);
  const html=netPaperHtml({},data);
  assert.match(html,/href="https:\/\/nta.ac.in\/paper.pdf"/);assert.match(html,/View PDF/);assert.match(html,/<details class="pyq-unavailable">/);assert.match(html,/PDF not available\./);assert.match(html,/id="net-subject"/);
  const gap=netPaperHtml({exam:'UGC NET',subject:'Geography',session:'December 2020'},data);
  assert.match(gap,/does not confirm that the subject was offered/);assert.doesNotMatch(gap,/href="https:\/\/nta.ac.in\/paper.pdf"/);
  const injection=netPaperHtml({q:'<script>alert(1)</script>'},data);assert.doesNotMatch(injection,/<script>alert/);assert.match(injection,/&lt;script&gt;/);
});
test('public NET page does not need a live database',async()=>{
  const old=process.env.KYNETRA_PYQ;delete process.env.KYNETRA_PYQ;
  try {const html=await explore('/explore/pyq/',()=>{throw Error('No DB permitted')});assert.match(html,/Subject/);assert.match(html,/UGC NET/);assert.match(html,/CSIR NET/);assert.ok(netPaperCount()>=100,'published bundle must contain a real catalogue');}
  finally{if(old!==undefined)process.env.KYNETRA_PYQ=old;}
});

 test('shipped data has both exams, documented recent roster and unique safe paper links',async()=>{
  const rows=await loadNetRows();assert.equal(rows.length,netPaperCount());
  assert.ok(rows.some(r=>r.exam==='CSIR NET'&&r.url));assert.ok(rows.some(r=>r.exam==='UGC NET'&&r.url));
  const latest=rows.filter(r=>r.exam==='UGC NET'&&r.session==='December 2026');assert.equal(new Set(latest.map(r=>r.code)).size,87);assert.equal(latest.filter(r=>r.code==='43').length,2);
  assert.equal(rows.filter(r=>r.exam==='UGC NET'&&r.code==='41'&&r.session==='June 2009'&&!r.url).length,2);
  const environment=rows.find(r=>r.url.endsWith('paper_73110292022.pdf'));assert.equal(environment.date,'2022-09-30');assert.equal(environment.shift,'1');
  const geography=rows.find(r=>r.exam==='UGC NET'&&r.code==='80'&&r.session==='December 2021 & June 2022 (merged)');assert.equal(geography.date,'2022-10-12');assert.equal(geography.shift,'2');assert.equal(geography.url,'');
  assert.ok(rows.every(r=>!r.url||safePaperURL(r.url)));
  assert.ok(rows.filter(r=>r.url).length>3400);
 });
