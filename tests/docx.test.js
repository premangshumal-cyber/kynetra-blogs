import test from 'node:test';
import assert from 'node:assert/strict';
import {ZipWriter,BlobWriter,TextReader} from '@zip.js/zip.js';
import {convertDocx} from '../lib/docx.js';
const word='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
async function zipped(body){
 const zip=new ZipWriter(new BlobWriter());await zip.add('[Content_Types].xml',new TextReader('<Types/>'));await zip.add('word/document.xml',new TextReader(body));return zip.close();
}
test('deflated XML converts heading, paragraph style and horizontal cell span',async()=>{
 const file=await zipped('<w:document xmlns:w="'+word+'"><w:body><w:p><w:pPr><w:pStyle w:val="Heading2"/><w:jc w:val="center"/></w:pPr><w:r><w:t>ΔQ</w:t></w:r></w:p><w:tbl><w:tr><w:tc><w:tcPr><w:gridSpan w:val="2"/></w:tcPr><w:p/></w:tc></w:tr></w:tbl></w:body></w:document>');
 const result=await convertDocx(file,()=>{});assert.match(result.html,/<h2 style="text-align:center">ΔQ<\/h2>/);assert.match(result.html,/colspan="2"/);
});
test('rejects missing package and document type declarations',async()=>{
 await assert.rejects(convertDocx(new Blob([]),()=>{}));
 await assert.rejects(convertDocx(await zipped('<!DOCTYPE document><w:document xmlns:w="'+word+'"/>'),()=>{}),/type declarations/);
});
