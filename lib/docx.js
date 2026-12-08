import {ZipReader,BlobReader,configure} from '@zip.js/zip.js';
import {SaxesParser} from 'saxes';
configure({useWebWorkers:false,useCompressionStream:true});
const MiB=1024*1024;
export const MAX_DOCX=200*MiB;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const kids=(n,k)=>n?.children?.filter(c=>c.name===k)||[];
const child=(n,k)=>kids(n,k)[0];
const attr=(n,k='val')=>n?.attrs?.[k]||'';
const txt=n=>typeof n==='string'?n:(n?.children||[]).map(txt).join('');
const namespaces={
 'http://schemas.openxmlformats.org/wordprocessingml/2006/main':'w',
 'http://schemas.openxmlformats.org/officeDocument/2006/math':'m',
 'http://schemas.openxmlformats.org/drawingml/2006/main':'a',
 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing':'wp',
 'http://schemas.openxmlformats.org/package/2006/relationships':'pkg'
};
function xml(text){
 const parser=new SaxesParser({xmlns:true}), root={children:[]}, stack=[root];let count=0;
 parser.on('doctype',()=>{throw Error('Document type declarations are unsupported')});
 parser.on('opentag',tag=>{
  if(++count>350000 || stack.length>100)throw Error('XML structure exceeds the processing budget');
  const attrs=Object.create(null);
  for(const a of Object.values(tag.attributes))attrs[a.local]=a.value;
  const n={name:(namespaces[tag.uri]||'x')+':'+tag.local,attrs,children:[]};
  stack.at(-1).children.push(n);stack.push(n);
 });
 parser.on('text',t=>stack.at(-1).children.push(t));
 parser.on('closetag',()=>stack.pop());
 parser.write(text).close();return root.children[0];
}
async function bounded(entry,max,type){
 if(entry.uncompressedSize>max)throw Error('Package part exceeds the processing budget: '+entry.filename);
 let size=0;const parts=[];
 await entry.getData(new WritableStream({write(chunk){
  size+=chunk.length;
  if(size>max||size>entry.uncompressedSize)throw Error('Unexpected decompressed size');
  parts.push(chunk);
 }}),{checkSignature:true});
 if(size!==entry.uncompressedSize)throw Error('Incomplete package part');
 return new Blob(parts,{type});
}
function locate(base,target){
 if(!target||target.includes('\\')||/[?#:]/.test(target))return '';
 const url=new URL(target,'https://doc.invalid/'+base);
 return url.origin==='https://doc.invalid'?decodeURIComponent(url.pathname.slice(1)):'';
}
export function imageType(b){
 if(b[0]===0x89&&b[1]===80&&b[2]===78&&b[3]===71)return ['png','image/png'];
 if(b[0]===255&&b[1]===216&&b[2]===255)return ['jpg','image/jpeg'];
 const s=String.fromCharCode(...b.slice(0,12));
 if(/^GIF8[79]a/.test(s))return ['gif','image/gif'];
 if(s.startsWith('RIFF')&&s.endsWith('WEBP'))return ['webp','image/webp'];
}
export async function identifyImage(blob){
 if(blob.size>64*MiB)throw Error('Individual image exceeds 64 MiB');
 const type=imageType(new Uint8Array(await blob.slice(0,12).arrayBuffer()));
 if(!type)throw Error('Unsupported raster image');
 const bytes=await blob.arrayBuffer();
 const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
 return {id:Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('')+'.'+type[0],blob:new Blob([bytes],{type:type[1]})};
}
// A Word restart cell owns all matching continuation cells in following rows.
function renderTable(table, render, warnings) {
 const rows = [];
 let previous = new Map();
 function tableChildren(node, name) {
  const result = [];
  for (const item of node.children) {
   if (item.name === name) result.push(item);
   else if (['w:sdt','w:sdtContent','w:customXml','w:ins','w:moveTo'].includes(item.name)) {
    result.push(...tableChildren(item, name));
   }
  }
  return result;
 }
 for (const row of tableChildren(table, 'w:tr')) {
  const rowProperties = child(row, 'w:trPr');
  const before = Number(attr(child(rowProperties, 'w:gridBefore')));
  let column = Number.isInteger(before) && before > 0 && before <= 99 ? before : 0;
  const cells = [];
  if (column) cells.push({ width: column, height: 1, body: '', tag: 'td' });
  const next = new Map();
  const header = child(rowProperties, 'w:tblHeader');
  const tag = header && !['0','false','off'].includes(attr(header)) ? 'th' : 'td';
  for (const cell of tableChildren(row, 'w:tc')) {
   const properties = child(cell, 'w:tcPr');
   const span = attr(child(properties, 'w:gridSpan'));
   const width = /^[1-9]\d?$/.test(span) ? Number(span) : 1;
   const merge = child(properties, 'w:vMerge');
   const owner = previous.get(column);
   const body = cell.children.filter(item => item !== properties).map(render).join('');
   if (merge && ['', 'continue'].includes(attr(merge)) && owner?.width === width) {
    owner.height++;
    if (body.replace(/<p(?: [^>]*)?>\s*<\/p>/g, '').trim()) owner.body += body;
    next.set(column, owner);
   } else {
    const fill = attr(child(properties, 'w:shd'), 'fill');
    const value = { width, height: 1, body, tag, fill: /^[0-9a-f]{6}$/i.test(fill) ? fill : '' };
    cells.push(value);
    if (merge && attr(merge) === 'restart') next.set(column, value);
    else if (merge) warnings.add('A vertical table merge had no matching start. The cell was retained.');
   }
   column += width;
  }
  rows.push(cells);
  previous = next;
 }
 return '<table><tbody>' + rows.map(cells => '<tr>' + cells.map(cell => {
  const span = (cell.width > 1 ? ' colspan="' + cell.width + '"' : '') +
   (cell.height > 1 ? ' rowspan="' + cell.height + '"' : '');
  const style = cell.fill ? ' style="background-color:#' + cell.fill + '"' : '';
  return '<' + cell.tag + span + style + '>' + cell.body + '</' + cell.tag + '>';
 }).join('') + '</tr>').join('') + '</tbody></table>';
}
export async function convertDocx(file,saveAsset,progress=()=>{}){
 if(!file.size||file.size>MAX_DOCX)throw Error('Select a DOCX up to 200 MiB.');
 const zip=new ZipReader(new BlobReader(file));
 try{
  const entries=new Map();let total=0;
  for await(const e of zip.getEntriesGenerator()){
   if(e.directory)continue;
   if(entries.size>=6000 || e.encrypted || entries.has(e.filename) || /(^|\/)\.\.(\/|$)|^[\\/]|\\/.test(e.filename))throw Error('Invalid or unsupported package layout');
   total+=e.uncompressedSize;if(total>700*MiB)throw Error('Expanded document exceeds 700 MiB');
   entries.set(e.filename,e);
  }
  if(!entries.has('[Content_Types].xml')||!entries.has('word/document.xml'))throw Error('Missing Word document parts');
  const warnings=new Set(),images=new Map(), used=new Set();
  const part=async path=>entries.has(path)?xml(await (await bounded(entries.get(path),12*MiB,'text/xml')).text()):null;
  const rels=async path=>new Map(kids(await part(path),'pkg:Relationship').map(r=>[attr(r,'Id'),{target:attr(r,'Target'),external:attr(r,'TargetMode')==='External'}]));
  const mainRels=await rels('word/_rels/document.xml.rels');
  const styles=new Map(kids(await part('word/styles.xml'),'w:style').map(s=>[attr(s,'styleId'),s]));
  const numbering=await part('word/numbering.xml'),nums=new Map(kids(numbering,'w:num').map(n=>[attr(n,'numId'),attr(child(n,'w:abstractNumId'))]));
  const abstract=new Map(kids(numbering,'w:abstractNum').map(n=>[attr(n,'abstractNumId'),n]));
  const media=[...entries.values()].filter(e=>e.filename.startsWith('word/media/'));
  let processed=0;
  for(const e of media){
   const b=await bounded(e,64*MiB,'application/octet-stream');
   if(imageType(new Uint8Array(await b.slice(0,12).arrayBuffer()))){
    const asset=await identifyImage(b);images.set(e.filename,await saveAsset(asset.id,asset.blob));
   }else warnings.add('Unsupported image format: '+e.filename.split('/').pop());
   progress({stage:'Extracting images',done:++processed,total:media.length});
  }
  for(const [pattern,label] of [[/word\/header\d*\.xml/,'Headers'],[/word\/footer\d*\.xml/,'Footers'],[/word\/charts\//,'Charts'],[/word\/diagrams\//,'SmartArt'],[/word\/embeddings\//,'Embedded objects'],[/vbaProject/i,'Macros'],[/word\/comments/,'Review comments']]){
   if([...entries.keys()].some(k=>pattern.test(k)))warnings.add(label+' omitted from the responsive article.');
  }
  let relationships=mainRels,source='word/document.xml';
  const notes={footnote:new Set(),endnote:new Set()};
  function render(n){
   if(typeof n==='string'||!n)return '';
   const children=()=>n.children.map(render).join('');
   const v=(p,k)=>attr(child(p,'w:'+k));
   switch(n.name){
    case 'w:t':case 'm:t':return esc(txt(n));
    case 'w:br':case 'w:cr':return '<br>';
    case 'w:tab':return '&#9;';
    case 'w:p':{
     const p=child(n,'w:pPr'),style=v(p,'pStyle'),definition=styles.get(style);
     const heading=/heading\s*([1-6])/i.exec(v(definition,'name')||style);
     const tag=heading?'h'+heading[1]:/^title$/i.test(style)?'h1':'p';
     const align=v(p,'jc')||v(child(definition,'w:pPr'),'jc'),css=[];
     if(['left','center','right','both','justify'].includes(align))css.push('text-align:'+(align==='both'?'justify':align));
     const spacing=child(p,'w:spacing'),ind=child(p,'w:ind');
     for(const [key,num]of [['margin-left',attr(ind,'left')],['margin-top',attr(spacing,'before')],['margin-bottom',attr(spacing,'after')]])if(/^\d{1,5}$/.test(num))css.push(key+':'+Number(num)/20+'pt');
     if(attr(spacing,'line')&&(!attr(spacing,'lineRule')||attr(spacing,'lineRule')==='auto'))css.push('line-height:'+(Number(attr(spacing,'line'))/240).toFixed(2));
     const body=n.children.filter(c=>c.name!=='w:pPr').map(render).join('');
     const num=child(p,'w:numPr');
     if(num){const level=v(num,'ilvl')||'0',id=v(num,'numId');const lvl=kids(abstract.get(nums.get(id)),'w:lvl').find(l=>attr(l,'ilvl')===level);
      const list=v(lvl,'numFmt')==='bullet'?'ul':'ol';
      if(level!=='0')warnings.add('Review multilevel list indentation and restarts.');
      return '<'+list+'><li><p>'+body+'</p></li></'+list+'>';}
     return '<'+tag+(css.length?' style="'+css.join(';')+'"':'')+'>'+body+'</'+tag+'>';
    }
    case 'w:r':{
     const p=child(n,'w:rPr');let text=n.children.filter(c=>c.name!=='w:rPr').map(render).join('');
     for(const [k,tag]of [['b','strong'],['i','em'],['u','u'],['strike','s']]){const v=child(p,'w:'+k);if(v&&!['false','0','none'].includes(attr(v)))text='<'+tag+'>'+text+'</'+tag+'>'}
     const vertical=v(p,'vertAlign');if(['superscript','subscript'].includes(vertical)){const tag=vertical==='superscript'?'sup':'sub';text='<'+tag+'>'+text+'</'+tag+'>'}
     const css=[],color=v(p,'color'),size=v(p,'sz'),font=attr(child(p,'w:rFonts'),'ascii'),highlight=v(p,'highlight');
     if(/^[0-9a-f]{6}$/i.test(color))css.push('color:#'+color);
     if(/^\d{1,3}$/.test(size))css.push('font-size:'+Number(size)/2+'pt');
     if(/^[\p{L}\p{M} 0-9-]{1,60}$/u.test(font))css.push('font-family:'+font);
     const colours={yellow:'#ffff00',green:'#00ff00',cyan:'#00ffff',red:'#ff0000',magenta:'#ff00ff',blue:'#0000ff',lightGray:'#cccccc'};
     if(colours[highlight])css.push('background-color:'+colours[highlight]);
     return css.length?'<span style="'+css.join(';')+'">'+text+'</span>':text;
    }
    case 'w:tbl':return renderTable(n,render,warnings);
    case 'w:hyperlink':{const link=relationships.get(attr(n,'id'));return link?.external&&/^(https?:\/\/|mailto:)/i.test(link.target)?'<a href="'+esc(link.target)+'">'+children()+'</a>':children()}
    case 'wp:anchor':warnings.add('Floating images use inline placement.');return children();
    case 'w:drawing':{
     const seek=(p,name)=>p?.name===name?p:p?.children?.map(c=>seek(c,name)).find(Boolean);
     const blip=seek(n,'a:blip'),doc=seek(n,'wp:docPr'),extent=seek(n,'wp:extent');
     const rel=relationships.get(attr(blip,'embed')),path=rel&&!rel.external?locate(source,rel.target):'',url=images.get(path);
     if(!url){warnings.add('An unsupported or externally linked drawing was omitted.');return ''}
     if(seek(n,'wp:anchor'))warnings.add('Floating images use inline placement.');
     used.add(path);const width=Math.round(Number(attr(extent,'cx'))/9525);
     return '<img src="'+esc(url)+'" alt="'+esc(attr(doc,'descr'))+'"'+(width>0?' width="'+width+'"':'')+'>';
    }
    case 'w:footnoteReference':case 'w:endnoteReference':{const kind=n.name.includes('footnote')?'footnote':'endnote',id=attr(n,'id');notes[kind].add(id);return '<sup><a href="#'+kind+'-'+esc(id)+'">'+esc(id)+'</a></sup>'}
    case 'm:oMath':warnings.add('Word equations use a linear text fallback. Review mathematical notation.');return '<span>'+children()+'</span>';
    case 'm:f':return '('+render(child(n,'m:num'))+') / ('+render(child(n,'m:den'))+')';
    case 'm:sSup':return render(child(n,'m:e'))+'<sup>'+render(child(n,'m:sup'))+'</sup>';
    case 'm:sSub':return render(child(n,'m:e'))+'<sub>'+render(child(n,'m:sub'))+'</sub>';
    case 'm:rad':return '√('+render(child(n,'m:e'))+')';
    case 'w:sectPr':if(child(n,'w:cols'))warnings.add('Section columns flow in one web column.');return '';
    case 'w:txbxContent':warnings.add('Text boxes flow in reading order.');return children();
    case 'w:del':case 'w:instrText':case 'w:delText':return '';
    case 'w:pict':warnings.add('Legacy drawings require review.');return children();
    default:return children();
   }
  }
  const document=await part('word/document.xml');
  if(document?.name!=='w:document')throw Error('Unsupported Word XML namespace or document type');
  let html=render(document).replaceAll('</ul><ul>','').replaceAll('</ol><ol>','');
  for(const kind of ['footnote','endnote']){
   if(!notes[kind].size)continue;
   source='word/'+kind+'s.xml';relationships=await rels('word/_rels/'+kind+'s.xml.rels');
   const notePart=await part(source);
   for(const n of kids(notePart,'w:'+kind)){const id=attr(n,'id');if(notes[kind].has(id))html+='<p><a id="'+kind+'-'+esc(id)+'">'+esc(id)+'</a></p>'+render(n)}
  }
  if(media.length>used.size)warnings.add('Some package media is outside the supported article body.');
  if(html.length>3_500_000)throw Error('Converted text exceeds the single-article editing budget. Split the manuscript by chapter.');
  return {html,warnings:[...warnings],images:used.size,packageBytes:file.size};
 }finally{await zip.close()}
}

