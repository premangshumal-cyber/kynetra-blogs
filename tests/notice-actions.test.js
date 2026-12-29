import test from 'node:test';
import assert from 'node:assert/strict';
import {noticeLinks,isOfficialPdfSource} from '../lib/notice-actions.js';
test('notice action links preserve official PDFs and fall back safely',()=>{
 assert.deepEqual(noticeLinks({source_url:'https://example.edu/apply',pdf:'a'.repeat(64)+'.pdf'}),{official:'https://example.edu/apply',pdf:'/api/media?id='+'a'.repeat(64)+'.pdf',application:null});
 assert.equal(noticeLinks({source_url:'https://example.edu/file.pdf'}).official,'https://example.edu/');
 assert.equal(noticeLinks({source_url:'https://example.edu/file.pdf',application_url:'https://example.edu/admissions'}).official,'https://example.edu/admissions');
 assert.equal(noticeLinks({source_url:'https://example.edu/apply'}).pdf,null);
 assert.equal(noticeLinks({source_url:'javascript:alert(1)'}).official,null);
});


test('recognises only the known official C-DAC PDF wrapper',()=>{
 const source='https://www.cdac.in/index.aspx?dynamicid=PDF%2FAdmission+Booklet+V1_0.pdf&id=acts_photo';
 assert.equal(isOfficialPdfSource(source),true);assert.equal(noticeLinks({source_url:source}).pdf,source);
 for(const bad of [source.replace('www.cdac.in','example.edu'),source.replace('https:', 'http:'),source.replace('acts_photo','other'),source.replace('Admission+Booklet+V1_0','..%2Fnot-allowed')])assert.equal(isOfficialPdfSource(bad),false);
});
