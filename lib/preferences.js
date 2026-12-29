import {problem} from './repository.js';
import {brandTheme} from './brand-theme.js';
export const defaults={brandTheme:'blue',accent:'#24449a',paper:'#f2f4f7',width:740,articleSize:18,font:'serif',showContents:true,analytics:false,comments:false,sections:['featured','latest','search']};
export function design(value={}){
 const colour=(key)=>/^#[0-9a-f]{6}$/i.test(value[key]||'')?value[key]:defaults[key];
 const number=(k,min,max)=>Number.isInteger(value[k])?Math.max(min,Math.min(max,value[k])):defaults[k];
 const sections=Array.isArray(value.sections)?[...new Set(value.sections.filter(s=>defaults.sections.includes(s)))]:defaults.sections;
 return {brandTheme:brandTheme(value.brandTheme),accent:colour('accent'),paper:colour('paper'),width:number('width',480,1000),articleSize:number('articleSize',14,26),font:value.font==='sans'?'sans':'serif',showContents:value.showContents!==false,analytics:value.analytics===true,comments:value.comments===true,sections:sections.length?sections:defaults.sections};
}
export async function readDesign(q){
 const {rows:[r]}=await q('SELECT version,draft,live FROM appearance WHERE singleton=1');
 return {version:Number(r?.version||0),draft:design(r?.draft),live:design(r?.live)};
}
export async function saveDesign(db,version,next,publish,brandOnly=false){
 return db.transaction(async q=>{
  const {rows:[row]}=await q('SELECT * FROM appearance WHERE singleton=1 FOR UPDATE');
  if(Number(row.version)!==version)throw problem(409,'Website design changed. Reload it first.');
  // Older Studio clients omit the field. Keep their saves backward compatible.
  if(next?.brandTheme!==undefined && !['red','blue'].includes(next.brandTheme))throw problem(400,'Unknown brand theme.');
  if(brandOnly){
   if(!next?.brandTheme)throw problem(400,'Select a theme.');
   const patch=JSON.stringify({brandTheme:next.brandTheme});
   if(publish)await q('INSERT INTO appearance_history(document) VALUES($1::text::jsonb)',[JSON.stringify(row.live)]);
   await q('UPDATE appearance SET draft=draft || $1::text::jsonb,'+(publish?'live=live || $1::text::jsonb,':'')+'version=version+1 WHERE singleton=1',[patch]);
   return readDesign(q);
  }
  const value=JSON.stringify(design({brandTheme:row.draft?.brandTheme,...next}));
  if(publish){await q('INSERT INTO appearance_history(document) VALUES($1::text::jsonb)',[JSON.stringify(design(row.live))]);await q('UPDATE appearance SET draft=$1::text::jsonb,live=$1::text::jsonb,version=version+1 WHERE singleton=1',[value])}
  else await q('UPDATE appearance SET draft=$1::text::jsonb,version=version+1 WHERE singleton=1',[value]);
  return readDesign(q);
 });
}
export function themeCSS(input){
 const t=design(input),font=t.font==='sans'?'var(--sans)':'Georgia,"Nirmala UI",serif';
 return '<style>:root[data-theme=light]{--paper:'+t.paper+';--brand:'+t.accent+'}@media(prefers-color-scheme:light){:root:not([data-theme=dark]){--paper:'+t.paper+';--brand:'+t.accent+'}}.reading-grid{grid-template-columns:minmax(130px,190px) minmax(0,'+t.width+'px)}.story .article{font-size:'+t.articleSize+'px;font-family:'+font+'}@media(max-width:720px){.reading-grid{grid-template-columns:1fr}}</style>';
}

