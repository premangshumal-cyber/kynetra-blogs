import test from 'node:test';import assert from 'node:assert/strict';
import {parseIntent,assess} from '../lib/discovery/intent.js';
import {ocrPageCandidates,ocrPageEvidence,ocrCoverage} from '../lib/discovery/pdf-ocr-index.js';
import {documentReview} from '../lib/discovery/pdf-review.js';
import {documentStatus} from '../lib/discovery/pdf-status.js';
const row={id:'6df111aa-b695-45c6-86a1-dd282aa636ad',revision:1,source_url:'https://koraput.odisha.gov.in/sites/default/files/2026-12/122UB%20Advertisement%20of%20diffrent%20posts.pdf',pdf:'',title:'Contractual vacancies',kind:'state',region:'Odisha',core:'contractual vacancy',context:'details pending'};
test('confidence-derived OCR evidence has cautionary page label and lower rank',()=>{
 const p=parseIntent('social work'),c=ocrPageCandidates(p),e=ocrPageEvidence(row,p,c);assert.equal(e.page,2);assert.equal(e.ocr,true);
 const rank=assess({...row,...e},p);assert.equal(rank.reason,'Possible PDF OCR match · page 2');assert.equal(rank.lexical,2);assert.match(rank.excerpt,/may be misread/);
 assert.equal(ocrPageEvidence({...row,revision:2},p,c),null);assert.equal(ocrPageEvidence({...row,source_url:'https://example.edu/changed.pdf'},p,c),null);
 assert.equal(ocrPageEvidence(row,parseIntent('social work without JRF')),null);
});
test('OCR status does not claim full searchable text and page coverage is explicit',()=>{
 const v=documentReview(row);assert.equal(v.state,'ocr-index');assert.match(documentStatus({...row,document_review:v}),/Possible OCR page matches/);
 const c=ocrCoverage();assert.equal(c.documents,38);assert.equal(c.pages,189);assert.equal(c.totalPages,207);
});
