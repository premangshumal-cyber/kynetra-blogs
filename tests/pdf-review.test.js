import test from 'node:test';import assert from 'node:assert/strict';
import {documentReview} from '../lib/discovery/pdf-review.js';
import {documentStatus} from '../lib/discovery/pdf-status.js';
const r={id:'8d72ef56-dd5c-4d8d-b422-68bbc917cb81',revision:1,source_url:'https://iiitkalyani.ac.in/api/serve/2026/12/10/PhD_Admission_Spring_Semester_2026_27_Advertisement_Website_1796884107_fb8c5f31.pdf',pdf:'',extracted_text:''};
test('Studio sees exact-revision verified page state with no raw text',()=>{
 const v=documentReview(r);assert.deepEqual(v,{state:'indexed',pages:7,date:'2026-12-29'});
 assert.match(documentStatus({...r,document_review:v}),/page search available/);
 assert.equal(documentReview({...r,revision:2}).state,'superseded');
 assert.equal(documentReview({...r,source_url:'https://example.edu/other.pdf'}).state,'superseded');
 assert.match(documentStatus({...r,document_review:v},{sourceChanged:true}),/superseded/);
});
