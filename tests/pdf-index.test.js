import test from 'node:test';import assert from 'node:assert/strict';
import {parseIntent} from '../lib/discovery/intent.js';
import {pageKeys,phraseKey,queryKey} from '../lib/discovery/pdf-terms.js';
import {indexCoverage,indexedPageCandidates,indexedPageEvidence} from '../lib/discovery/pdf-index.js';
const row={id:'8d72ef56-dd5c-4d8d-b422-68bbc917cb81',revision:1,source_url:'https://iiitkalyani.ac.in/api/serve/2026/12/10/PhD_Admission_Spring_Semester_2026_27_Advertisement_Website_1796884107_fb8c5f31.pdf',pdf:''};
test('PDF phrase hashes are normalized, exclude links and identifiers and do not index raw text',()=>{
 const keys=pageKeys('Computer Science, example@example.edu https://site.com 123456');
 assert.equal(keys.has(phraseKey('computer science')),true);
 assert.equal(keys.has(phraseKey('example')),false);
 assert.equal(keys.has(phraseKey('123456')),false);
 assert.ok([...keys].every(k=>/^[a-f0-9]{16}$/.test(k)));
});
test('source/revision-bound index lookup of actual verified Kalyani PDF',()=>{
 const p=parseIntent('computer science'),c=indexedPageCandidates(p);
 assert.ok(c.has(row.id));assert.equal(indexedPageEvidence(row,p,c)?.page,1);
 assert.equal(indexedPageEvidence({...row,revision:2},p,c),null);
 assert.equal(indexedPageEvidence({...row,source_url:'https://example.edu/other.pdf'},p,c),null);
 assert.equal(indexedPageEvidence(row,parseIntent('computer science without JRF')),null);
 assert.deepEqual(indexCoverage(),{documents:75,pages:464,keys:119991});
});
test('unknown single words and eligibility queries cannot open PDF candidate path',()=>{
 for(const q of ['notaword','computer science without GATE','computer science MSc 60%','computer science salary above 10000'])assert.equal(queryKey(parseIntent(q)),null);
});
