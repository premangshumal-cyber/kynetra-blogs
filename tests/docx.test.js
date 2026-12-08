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

test('combined row and column spans preserve text, header cells, nested tables and adjacent columns',async()=>{
 const p=text=>'<w:p><w:r><w:t>'+text+'</w:t></w:r></w:p>';
 const cell=(props,body)=>'<w:tc><w:tcPr>'+props+'</w:tcPr>'+body+'</w:tc>';
 const row=(body,props='')=>'<w:tr>'+props+body+'</w:tr>';
 const span='<w:gridSpan w:val="2"/>';
 const nested='<w:tbl>'+row(cell('',p('Nested')))+'</w:tbl>';
 const table='<w:tbl>'+row(cell(span+'<w:vMerge w:val="restart"/>',p('Series'))+cell('',p('Station')),'<w:trPr><w:tblHeader/></w:trPr>')+
  row(cell(span+'<w:vMerge/>',p(''))+cell('',nested))+row(cell(span+'<w:vMerge w:val="continue"/>',p('Note'))+cell('',p('End')))+
  row(cell(span,p('Next'))+cell('<w:vMerge/>',p('Loose')))+'</w:tbl>';
 const {html,warnings}=await convertDocx(await zipped('<w:document xmlns:w="'+word+'"><w:body>'+table+'</w:body></w:document>'),()=>{});
 assert.match(html,/<th colspan="2" rowspan="3"><p>Series<\/p><p>Note<\/p><\/th><th><p>Station/);
 assert.match(html,/<td><table><tbody><tr><td><p>Nested/);
 assert.match(html,/<td colspan="2"><p>Next<\/p><\/td><td><p>Loose/);
 assert.equal(warnings.filter(s=>s.includes('merge')).length,1);
});
