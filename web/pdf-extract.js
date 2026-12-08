import {getDocument,GlobalWorkerOptions} from 'pdfjs-dist/build/pdf.mjs';
GlobalWorkerOptions.workerSrc='/pdf-worker.js';
export async function extractPdf(file,progress){
 const task=getDocument({data:new Uint8Array(await file.arrayBuffer()),cMapUrl:'/pdf-assets/cmaps/',cMapPacked:true,standardFontDataUrl:'/pdf-assets/standard_fonts/',isEvalSupported:false,useSystemFonts:false,useWasm:false,disableFontFace:true});
 try{
  const doc=await task.promise;
  let text='';
  for(let i=1;i<=doc.numPages;i++){
   progress('Reading PDF page '+i+' of '+doc.numPages);
   const page=await doc.getPage(i);
   try{const parts=await page.getTextContent();text+=parts.items.map(item=>(item.str||'')+(item.hasEOL?'\n':' ')).join('')+'\n'}finally{page.cleanup()}
   if(text.length>=200000)return {text:text.slice(0,200000).trim(),message:'Indexed the first 200,000 characters.'};
  }
  text=text.trim();return {text,message:text?'PDF text extracted.':'This PDF has no selectable text. Enter its description manually.'};
 }finally{await task.destroy()}
}
