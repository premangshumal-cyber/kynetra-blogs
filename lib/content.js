import sanitizeHtml from 'sanitize-html';
export const slots=['header','before','inline','after','sidebar','footer'];
export const blank=()=>({articles:[],ads:[],version:0});
export const raster=s=>/^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(s||'');
export const safeHtml=html=>sanitizeHtml(String(html??''),{
 allowedTags:['p','div','span','br','strong','b','em','i','u','s','h1','h2','h3','h4','h5','h6','ul','ol','li','table','thead','tbody','tfoot','tr','th','td','caption','figure','figcaption','img','a','blockquote','sup','sub','pre','code','hr'],
 allowedAttributes:{'*':['style'],a:['href','title'],img:['src','alt','width','height'],td:['colspan','rowspan'],th:['colspan','rowspan'],ol:['start']},
 allowedSchemes:['https','http','mailto'],allowedSchemesByTag:{img:['data']},allowProtocolRelative:false,
 allowedStyles:{'*':{'text-align':[/^(left|right|center|justify)$/],'font-weight':[/^(normal|bold|[1-9]00)$/],'font-style':[/^(normal|italic)$/],'text-decoration':[/^(none|underline|line-through)$/],'font-size':[/^\d{1,2}(px|pt)$/],color:[/^#[0-9a-f]{3,8}$/i],'background-color':[/^#[0-9a-f]{3,8}$/i],width:[/^\d{1,4}(px|%)$/]}},
 transformTags:{img:(tagName,attribs)=>({tagName,attribs:{...attribs,src:raster(attribs.src)?attribs.src:''}})}
});
export function article(input){const title=String(input.title||'').trim().slice(0,200);const slug=String(input.slug||title).toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}\p{M}]+/gu,'-').slice(0,100).replace(/^-+|-+$/g,'');if(!title)throw Error('Enter an article title before saving.');if(!slug)throw Error('Enter a valid URL slug using letters or numbers.');return {id:String(input.id||''),title,slug,category:String(input.category||'General').slice(0,80),summary:String(input.summary||'').slice(0,500),html:safeHtml(input.html),status:input.status==='published'?'published':'draft',updatedAt:new Date().toISOString()}}
export function ad(input){if(!slots.includes(input.slot))throw Error('Invalid slot');const url=new URL(String(input.url));if(url.protocol!=='https:')throw Error('HTTPS link required');const image=String(input.image||'');if(image&&!raster(image))throw Error('Invalid banner');return {id:String(input.id||''),slot:input.slot,title:String(input.title||'Advertisement').slice(0,150),url:url.href,image,enabled:input.enabled===true,start:String(input.start||''),end:String(input.end||'')}}
export function publicState(state,now=Date.now()){return {articles:state.articles.filter(a=>a.status==='published').map(a=>({...a,html:safeHtml(a.html)})),ads:state.ads.filter(a=>a.enabled&&(!a.start||Date.parse(a.start)<=now)&&(!a.end||Date.parse(a.end)>now))}}
