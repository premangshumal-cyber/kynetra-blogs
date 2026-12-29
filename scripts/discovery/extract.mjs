// Separate resource-limited process. stdin is a single public PDF.
import {blankRaster} from './blank.mjs';
import {getDocument} from 'pdfjs-dist/legacy/build/pdf.mjs';
import {pageText} from '../../web/pdf-text.js';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
const bytes=readFileSync(0);
const task=getDocument({data:new Uint8Array(bytes),isEvalSupported:false,useWasm:false,useSystemFonts:false,disableFontFace:true,verbosity:0,stopAtErrors:true,maxImageSize:12000000});
try{
 const doc=await task.promise;
 if((await doc.getPermissions())?.some?.(()=>true))throw Error('restricted');
 const pages=[];let count=0,error=null,ocrPages=0;
 for(let i=1;i<=doc.numPages;i++){
  if(i>110||count>=200000){error='Page or text limit';break}
  const page=await doc.getPage(i);
  let body=pageText(await page.getTextContent()).replaceAll('\0',' ').trim();
  let blank=false;
  if(body.length<25 && ocrPages<12 && process.env.KYNETRA_OCR==='1'){
   ocrPages++;
   try{
    const run=(name,args,input)=>execFileSync(name,args,{input,timeout:5000,maxBuffer:10000000,stdio:['pipe','pipe','ignore']});
    const raster=format=>run('pdftoppm',['-singlefile','-f',String(i),'-l',String(i),'-scale-to','1600',format,'-'],bytes);
    const ocr=run('tesseract',['stdin','stdout','-l','eng'],raster('-png')).toString().trim();
    if(ocr.length>body.length)body=ocr;
    blank=!body && blankRaster(raster('-gray'));
   }catch{error='OCR unavailable'}
  }
  if(!blank&&body.length<25)error='Sparse or scanned page';
  if(body.length+count>200000)error='Text limit';
  pages.push(body.slice(0,200000-count));count+=body.length;page.cleanup();
 }
 process.stdout.write(JSON.stringify({pages,error:count?error:'No selectable text'}));
}finally{await task.destroy()}
