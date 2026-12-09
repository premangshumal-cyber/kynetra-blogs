import {kinds,regions} from './academic.js';
import {visible,termList} from './opportunities.js';
import {publicWhere,problem} from './repository.js';
export const origin='https://kynetra.in';
export const homeTitle='Kynetra – PhD Admissions, Research Projects and Government Jobs in India';
export const subjects=["Aerospace Engineering","Agricultural Sciences","Anthropology","Architecture and Planning","Artificial Intelligence and Data Science","Biochemistry","Biomedical Engineering","Biotechnology","Botany","Chemical Engineering","Chemistry","Civil Engineering","Climate and Atmospheric Sciences","Commerce","Computer Science","Defence and Strategic Studies","Earth Sciences and Geology","Economics","Education","Electrical Engineering","Electronics and Communication","Energy Science","English and Literature","Environmental Science","Fisheries Science","Food Technology","Forestry","Genetics","Geography","Hindi and Indian Languages","History","Law","Library and Information Science","Linguistics","Management","Materials Science and Engineering","Mathematics","Mechanical Engineering","Medical Sciences","Metallurgy","Microbiology","Mining Engineering","Nanoscience","Neuroscience","Pharmaceutical Sciences","Philosophy","Physics","Political Science","Psychology","Public Health","Sociology","Statistics","Textile Technology","Veterinary Science","Zoology","Others"];
export const categories={phd:'phd-admissions',project:'research-projects',central:'central-government-jobs',state:'state-government-jobs'};
export const slugify=s=>String(s||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
export const noticePath=n=>'/notice/'+(slugify(n.title).slice(0,100).replace(/-$/,'')||'notification')+'-'+n.id+'/';
export const categoryPath=(kind,facet='')=>'/'+categories[kind]+'/'+(facet?slugify(facet)+'/':'');
export const isPortal=route=>route==='/'||route==='/notifications'||route==='/archive'||route.startsWith('/notification/')||route.startsWith('/notice/')||Object.values(categories).some(s=>route==='/'+s||route.startsWith('/'+s+'/'));
export const lastmod=v=>v&&Number.isFinite(Date.parse(v))?new Date(v).toISOString().slice(0,10):undefined;
export function parsePortal(route,input,terms){
 const f={...input,archive:route==='/archive'?'1':''};
 const seg=route.split('/').filter(Boolean),kind=Object.keys(categories).find(k=>categories[k]===seg[0]);
 if(kind){
  f.kind=kind;
  if(seg.length>2)throw problem(404,'Page unavailable.');
  if(seg[1]){
   if(kind==='central')throw problem(404,'Page unavailable.');
   if(kind==='state'){f.region=regions.find(s=>slugify(s)===seg[1]);if(!f.region)throw problem(404,'State unavailable.')}
   else{f.subject_name=[...subjects,...terms.filter(t=>t.kind==='subject').map(t=>t.name)].find(s=>slugify(s)===seg[1]);if(!f.subject_name)throw problem(404,'Subject unavailable.');delete f.subject}
  }
 }
 if(!f.kind&&!f.archive)f.kind='phd';
 if(f.kind&&!Object.hasOwn(categories,f.kind))throw problem(404,'Category unavailable.');
 if(f.subject_name){const s=terms.find(t=>t.kind==='subject'&&t.name===f.subject_name);f.subject=String(s?.id||0)}
 else if(f.subject){const t=terms.find(t=>t.kind==='subject'&&String(t.id)===String(f.subject));if(t)f.subject_name=t.name}
 return f;
}
export function filterPath(f,patch={}){
 const next={...f,...patch},q=new URLSearchParams();
 let base='/notifications';
 if(next.archive==='1'){base='/archive/';for(const k of ['kind','region','subject_name'])if(next[k])q.set(k,next[k])}
 else if(Object.hasOwn(categories,next.kind)){
  const subject=(next.kind==='phd'||next.kind==='project')&&next.subject_name,region=next.kind==='state'&&next.region;
  base=categoryPath(next.kind,subject||region||'');
  if(next.region&&!region)q.set('region',next.region);
  if(next.subject&&!next.subject_name)q.set('subject',next.subject);
 }
 for(const k of ['q','page','institution','qualification','category'])if(next[k]&&!(k==='page'&&String(next[k])==='1'))q.set(k,next[k]);
 return base+(q.size?'?'+q:'');
}
const org={'@type':'Organization','@id':origin+'/#organization',name:'Kynetra Academic & Careers',url:origin+'/',logo:{'@type':'ImageObject',url:origin+'/icon-512.png',width:512,height:512}};
const website={'@type':'WebSite','@id':origin+'/#website',name:'Kynetra',alternateName:'Kynetra Academic & Careers',url:origin+'/',inLanguage:'en-IN',publisher:{'@id':org['@id']},potentialAction:{'@type':'SearchAction',target:{'@type':'EntryPoint',urlTemplate:origin+'/notifications?q={search_term_string}'},'query-input':'required name=search_term_string'}};
const graph=nodes=>({'@context':'https://schema.org','@graph':nodes});
export const homeSchema=()=>graph([org,website]);
export function breadcrumbs(items){return {'@type':'BreadcrumbList',itemListElement:[['Home','/'],...items].map(([name,path],i)=>({'@type':'ListItem',position:i+1,name,item:origin+path}))}}
export const listSchema=(title,canonical,kind,facet)=>graph([breadcrumbs(facet&&kind?[[kinds[kind],categoryPath(kind)],[title,canonical]]:[[title,canonical]])]);
export function noticeSchema(n,canonical){
 const crumb=breadcrumbs([[kinds[n.kind],categoryPath(n.kind)],[n.title,canonical]]);
 const description=n.description||'',publisher={'@id':org['@id']};
 const page={'@type':n.kind==='phd'?'Article':'WebPage','@id':origin+canonical+'#page',url:origin+canonical,name:n.title,headline:n.title,description,inLanguage:'en-IN',datePublished:lastmod(n.publish_at),dateModified:lastmod(n.updated_at),publisher,mainEntityOfPage:origin+canonical,image:origin+'/social-card.png'};
 // Only explicit, visible source-verified fields qualify; do not substitute portal publish date for employer date.
 const posted=description.match(/^Original posting date:\s*(\d{4}-\d{2}-\d{2})\s*$/mi)?.[1],city=description.match(/^Job location:\s*([^\n]+)$/mi)?.[1]?.trim(),hiring=(n.terms||[]).filter(t=>t.kind==='institution');
 const single=description.match(/^Single job posting:\s*yes\s*$/mi),safeDate=posted&&lastmod(posted)===posted;
 const job=n.kind!=='phd'&&n.status==='open'&&n.closes&&n.region&&city&&hiring.length===1&&single&&safeDate&&posted<=lastmod(new Date())&&posted<=n.closes&&description&&n.source_url?{'@type':'JobPosting',title:n.title,description,datePosted:posted,validThrough:n.closes+'T23:59:59+05:30',hiringOrganization:{'@type':'Organization',name:hiring[0].name},jobLocation:{'@type':'Place',address:{'@type':'PostalAddress',addressLocality:city,addressRegion:n.region,addressCountry:'IN'}},url:origin+canonical}:null;
 return graph([org,crumb,page,...(job?[job]:[])]);
}
const xml=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
export async function sitemap(db){
 const [notices,terms,articles]=await Promise.all([
 db.query("SELECT o.id,o.title,o.kind,o.region,o.updated_at,coalesce((SELECT jsonb_agg(t.name) FROM opportunity_links l JOIN opportunity_terms t ON t.id=l.term_id WHERE l.notice_id=o.id AND t.kind='subject'),'[]') AS subjects FROM opportunities o WHERE "+visible+" ORDER BY o.id LIMIT 48000"),
 termList(db.query,true),db.query("SELECT slug,document->>'updatedAt' AS modified FROM articles WHERE "+publicWhere+" LIMIT 500")
 ]);
 const pages=new Map(),launch='2026-12-09';
 const add=(path,date)=>{const value=lastmod(date);if(!pages.has(path)||value&&(value>(pages.get(path)||'')))pages.set(path,value)};
 for(const p of ['/','/archive/','/articles','/about','/contact','/privacy','/terms','/accessibility'])add(p,launch);
 for(const k of Object.keys(categories))add(categoryPath(k),launch);
 for(const s of [...new Set([...subjects,...terms.filter(t=>t.kind==='subject').map(t=>t.name)])])for(const k of ['phd','project'])add(categoryPath(k,s),launch);
 for(const state of regions)add(categoryPath('state',state),launch);
 for(const n of notices.rows){add(noticePath(n),n.updated_at);add('/',n.updated_at);add('/archive/',n.updated_at);add(categoryPath(n.kind),n.updated_at);if(n.kind==='state'&&n.region)add(categoryPath('state',n.region),n.updated_at);if(n.kind==='phd'||n.kind==='project')for(const s of n.subjects)add(categoryPath(n.kind,s),n.updated_at)}
 for(const a of articles.rows)add('/article/'+encodeURIComponent(a.slug),a.modified);
 return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+[...pages].map(([p,d])=>'<url><loc>'+xml(origin+p)+'</loc>'+(d?'<lastmod>'+d+'</lastmod>':'')+'</url>').join('')+'</urlset>';
}
