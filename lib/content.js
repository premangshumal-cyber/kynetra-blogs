import sanitizeHtml from 'sanitize-html';
export const slots=['header','navigation','feed','before','title','inline','after','sidebar','footer','mobile','category','search'];
export const blank=()=>({articles:[],ads:[],version:0});
export const raster=s=>/^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(s||'');
export const assetId=s=>/^[a-f0-9]{64}\.(?:png|jpg|gif|webp)$/.test(s || '');
export const documentId=s=>/^[a-f0-9]{64}\.(?:pdf|docx)$/.test(s||'');
export const attachment=(url,ext)=>typeof url==='string'&&url.startsWith('/api/media?id=')&&documentId(url.slice(14))&&url.endsWith('.'+ext)?url:'';
export const assetUrl=s=>typeof s==='string' && s.startsWith('/api/media?id=') && assetId(s.slice(14));
const colour=/^(?:#[0-9a-f]{3,8}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\))$/i;
const length=/^\d{1,3}(?:\.\d{1,2})?(?:px|pt|em|%)$/;
export const safeHtml=html=>sanitizeHtml(String(html??''),{
 allowedTags:['p','div','span','br','strong','b','em','i','u','s','h1','h2','h3','h4','h5','h6','ul','ol','li','table','thead','tbody','tfoot','tr','th','td','caption','figure','figcaption','img','a','blockquote','sup','sub','pre','code','hr'],
 allowedAttributes:{'*':['style'],a:['href','title','id'],img:['src','alt','width','height','title'],td:['colspan','rowspan','data-colwidth'],th:['colspan','rowspan','data-colwidth'],ol:['start'],span:['data-equation']},
 allowedSchemes:['https','http','mailto'],allowedSchemesByTag:{img:['data']},allowProtocolRelative:false,
 allowedStyles:{'*':{'text-align':[/^(left|right|center|justify)$/],'font-weight':[/^(normal|bold|[1-9]00)$/],'font-style':[/^(normal|italic)$/],'font-family':[/^[\p{L}\p{M} \d,'"-]{1,90}$/u],'text-decoration':[/^(none|underline|line-through)$/],'font-size':[length],color:[colour],'background-color':[colour],width:[length],'margin-left':[length],'margin-top':[length],'margin-bottom':[length],'line-height':[/^\d(?:\.\d{1,2})?$/]}},
 transformTags:{img:(tagName,attribs)=>({tagName,attribs:{...attribs,src:raster(attribs.src)||assetUrl(attribs.src)?attribs.src:''}}),
 a:(tagName,attribs)=>{if(!/^(?:footnote|endnote)(?:-ref)?-[\w-]{1,60}$/.test(attribs.id||''))delete attribs.id;return {tagName,attribs}}}
});
export const visible=(a,now=Date.now())=>a.status==='published'||(a.status==='scheduled'&&Date.parse(a.scheduledAt)<=now);
export function article(input,old={}){
 const title=String(input.title||'').trim().slice(0,200);
 const slug=String(input.slug||title).toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}\p{M}]+/gu,'-').slice(0,100).replace(/^-+|-+$/g,'');
 if(!title)throw Error('Enter an article title before saving.');
 if(!slug)throw Error('Enter a valid URL slug using letters or numbers.');
 const status=['published','scheduled','archived','trash'].includes(input.status)?input.status:'draft';
 if(status==='scheduled'&&!Number.isFinite(Date.parse(input.scheduledAt)))throw Error('Select a publication date and time.');
 const now=new Date().toISOString();
 const html=safeHtml(input.html);
 return {id:String(input.id||''),title,slug,category:String(input.category||'General').slice(0,80),summary:String(input.summary||'').slice(0,500),html,status,updatedAt:now,
  publishedAt:old.publishedAt||(old.status==='published'?old.updatedAt:null)||(status==='published'?now:status==='scheduled'?new Date(input.scheduledAt).toISOString():null),scheduledAt:status==='scheduled'?new Date(input.scheduledAt).toISOString():null,
  cover:assetUrl(input.cover)?input.cover:'',coverAlt:String(input.coverAlt||'').slice(0,300),originalPdf:attachment(input.originalPdf,'pdf'),sourceDocx:attachment(input.sourceDocx,'docx'),
  author:String(input.author??old.author??'').slice(0,120),featured:input.featured===true, tags:[...new Set((Array.isArray(input.tags)?input.tags:[]).map(s=>String(s).trim().slice(0,60)).filter(Boolean))].slice(0,20),
  seoTitle:String(input.seoTitle||'').slice(0,150),seoDescription:String(input.seoDescription||'').slice(0,320),readingMinutes:Math.max(1,Math.ceil(html.replace(/<[^>]+>/g,' ').trim().split(/\s+/u).length/220))};
}
export function ad(input){
 if(!slots.includes(input.slot))throw Error('Invalid placement');
 const url=new URL(String(input.url));if(url.protocol!=='https:')throw Error('HTTPS link required');
 const image=String(input.image||'');if(image&&!raster(image)&&!assetUrl(image))throw Error('Invalid banner');
 const start=input.start||'', end=input.end||'';
 if([start,end].some(d=>d&&!Number.isFinite(Date.parse(d)))||(start&&end&&Date.parse(end)<=Date.parse(start)))throw Error('Enter a valid campaign date range');
 return {id:String(input.id||''),slot:input.slot,title:String(input.title||'Advertisement').slice(0,150),url:url.href,image,enabled:input.enabled===true,start,end};
}
export const activeAd=(a,now)=>a.enabled&&(!a.start||Date.parse(a.start)<=now)&&(!a.end||Date.parse(a.end)>now);
export function publicState(state,now=Date.now()){
 return {articles:state.articles.filter(a=>visible(a,now)).map(a=>({...a,html:safeHtml(a.html)})),ads:state.ads.filter(a=>activeAd(a,now))};
}
