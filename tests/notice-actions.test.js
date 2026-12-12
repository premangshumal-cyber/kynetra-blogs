import test from 'node:test';
import assert from 'node:assert/strict';
import {noticeLinks} from '../lib/notice-actions.js';
test('notice action links preserve official PDFs and fall back safely',()=>{
 assert.deepEqual(noticeLinks({source_url:'https://example.edu/apply',pdf:'a'.repeat(64)+'.pdf'}),{official:'https://example.edu/apply',pdf:'/api/media?id='+'a'.repeat(64)+'.pdf',application:null});
 assert.equal(noticeLinks({source_url:'https://example.edu/file.pdf'}).official,'https://example.edu/');
 assert.equal(noticeLinks({source_url:'https://example.edu/file.pdf',application_url:'https://example.edu/admissions'}).official,'https://example.edu/admissions');
 assert.equal(noticeLinks({source_url:'https://example.edu/apply'}).pdf,null);
 assert.equal(noticeLinks({source_url:'https://example.edu/notice',pdf:'https://example.edu/original.pdf'}).pdf,'https://example.edu/original.pdf');
 assert.equal(noticeLinks({pdf:'javascript:alert(1)'}).pdf,null);
 assert.equal(noticeLinks({source_url:'javascript:alert(1)'}).official,null);
});
