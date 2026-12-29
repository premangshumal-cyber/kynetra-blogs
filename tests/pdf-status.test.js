import test from 'node:test';import assert from 'node:assert/strict';
import {documentStatus} from '../lib/discovery/pdf-status.js';
const checked={id:'31d6d750-e757-4912-869f-aba878ffa4d5',revision:1,source_url:'https://nta.ac.in/Download/Notice/Notice_20261216132607.pdf',pdf:'',extracted_text:''};
test('distinguishes source-only, unprocessed and text present without eligibility claim',()=>{
 assert.match(documentStatus({source_url:'https://example.edu/page'}),/source link only/);
 assert.match(documentStatus({source_url:'https://example.edu/file.pdf'}),/pending/);
 assert.match(documentStatus({...checked,extracted_text:'Text'}),/text present/);
 assert.match(documentStatus({source_url:''}),/No official/);
});
test('verified local OCR not represented as production indexed text and exact revision/source binding',()=>{
 assert.match(documentStatus(checked),/not published to search/);
 assert.match(documentStatus({...checked,revision:2}),/superseded/);
 assert.match(documentStatus({...checked,source_url:'https://example.edu/other.pdf'}),/superseded/);
 assert.match(documentStatus(checked,{sourceChanged:true}),/superseded/);
});
test('temporary extraction status is explicit and non-destructive',()=>{
 for(const [attempt,expected] of [['pending',/pending/],['failed',/failed/],['scanned',/scanned/]])assert.match(documentStatus(checked,{attempt}),expected);
});
