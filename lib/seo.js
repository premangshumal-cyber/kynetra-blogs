import {pages} from './editorial.js';
import {slugify,noticePath,metadata,jobFacts} from './academic.js';
export {slugify,noticePath};
import {kinds,regions} from './academic.js';
import {visible} from './opportunities.js';
import {examGroups} from './eligibility.js';
import {publicWhere,problem} from './repository.js';
export const origin='https://kynetra.in';
export const homeTitle='Kynetra – PhD Admissions, Research Projects and Government Jobs in India';
// Approved public discovery catalogue: empty categories may be shown, but draft-only taxonomy is private.
export const subjects=["Aeronautical Engineering","Aerospace Engineering","Agricultural Biotechnology","Agricultural Economics","Agricultural Life Sciences","Agricultural Sciences","Allied Health Sciences","Animal Science","Anthropology","Any Discipline","Applied Geology","Applied Optimisation in Energy","Applied Physics","Aquaculture","Arabic","Archaeology","Architecture and Planning","Artificial Intelligence","Artificial Intelligence and Data Analysis","Artificial Intelligence and Data Science","Artificial Intelligence and Machine Learning","Artificial Intelligence and Robotics","Atmospheric Science","Aviation Management","Aviation Science and Technology","Big Data Engineering","Biochemical Engineering","Biochemistry","Bioengineering","Bioinformatics","Biological Sciences","Biomedical Engineering","Biomedical Technology","Bioprocessing","Biotechnology","Botany","Business Administration","Cell Biology","Chemical Engineering","Chemistry","Civil Engineering","Climate Science","Climate and Atmospheric Sciences","Clinical Research","Commerce","Communication Systems and Networks","Communication and Information Engineering","Communication and Information Technology","Computational Biology","Computer Applications","Computer Engineering","Computer Science","Computer Science and Applications","Computer Science and Engineering","Computer Science and Information Engineering","Computer Science and Information Technology","Computer Science and Technology","Computer Technology","Computer and Information Engineering","Computer and Information Technology","Cultural Studies","Cyber Security","Cyber Security and Incident Responses","Data Analytics","Data Science","Data Science and Engineering","Data Science and Technology","Deep Learning","Defence and Strategic Studies","Dental Sciences","Design","Earth Sciences","Earth Sciences and Geology","Earth System Science","Ecology","Economics","Education","Electrical Engineering","Electrical and Electronics Engineering","Electronics","Electronics Engineering","Electronics and Communication","Electronics and Instrumentation Engineering","Electronics and Telecommunication Engineering","Energy Engineering","Energy Science","Energy Systems Modelling and Analysis","Engineering","Engineering Physics","English and Literature","Environmental Engineering","Environmental Management","Environmental Science","Environmental Studies","Fine Arts","Fisheries Science","Food Technology","Forensic Science","Forestry","French","GIS","Gandhian Studies","Gandhian and Peace Studies","Gender Studies","Genetics","Genetics and Plant Breeding","Geography","Geoinformatics","Geology","Health Sciences","Hindi and Indian Languages","History","Horticulture","Humanities","Hydrology","Immunology","Information Engineering","Information Science and Engineering","Information Science and Technology","Information Sciences","Information Technology","Instrumentation","Instrumentation and Control","Journalism and Mass Communication","Law","Library and Information Science","Life Sciences","Linguistics","Machine Learning","Machine Learning and Deep Learning","Management","Management Studies","Manufacturing Engineering","Manuscriptology","Materials Science and Engineering","Mathematics","Mathematics and Computing","Mechanical Engineering","Media Studies","Media and Communication","Media, Film and Entertainment","Medical Biotechnology","Medical Sciences","Metallurgy","Meteorology","Microbiology","Microelectronics and Microsystems","Mining Engineering","Molecular Biology","Nanoscience","Nanotechnology","Natural Sciences","Neuroscience","Nursing Sciences","Operations Management","Operations Research","Optics","Organic Chemistry","Others","Pali","Performing Arts","Perfumery","Persian","Pharmaceutical Analysis","Pharmaceutical Biotechnology","Pharmaceutical Chemistry","Pharmaceutical Sciences","Pharmaceutics","Pharmacology","Pharmacy","Philosophy","Photonics","Physical Education","Physics","Physics and Chemistry","Physics, Mathematics and Computer Science","Physiotherapy","Plant Biology","Plant Biotechnology","Plant Breeding and Molecular Genetics","Plant Molecular Biology","Plant Science","Political Science","Polymer Engineering","Post-Harvest Management","Power Systems Engineering","Prakrit","Production Engineering","Psychology","Public Health","Quantum Science and Technology","Remote Sensing","Remote Sensing and GIS","Robotics","Sanskrit","Science","Science with Computer Applications","Signal Processing","Social Sciences","Social Work","Sociology","Software Engineering","Space Engineering","Space Physics","Space Science","Space Science and Engineering","Statistical Computing","Statistical Computing in Data Science","Statistics","Sustainability","Technology","Textile Technology","Urdu","Veterinary Science","Virology","Visual Arts","Yogic Sciences and Naturopathy","Zoology"];
export const categories={phd:'phd-admissions',project:'research-projects',central:'central-government-jobs',state:'state-government-jobs',exam:'exams',admit:'admit-cards',merit:'merit-lists'};
export const categoryPath=(kind,facet='')=>'/'+categories[kind]+'/'+(facet?slugify(facet)+'/':'');
export const isPortal=route=>route==='/'||route==='/search'||route==='/notifications'||route==='/archive'||route.startsWith('/notification/')||route.startsWith('/notice/')||Object.values(categories).some(s=>route==='/'+s||route.startsWith('/'+s+'/'));
export const lastmod=v=>v&&Number.isFinite(Date.parse(v))?new Date(v).toISOString().slice(0,10):undefined;
export function parsePortal(route,input,terms){
 const f={...input,archive:route==='/archive'?'1':''};
 const seg=route.split('/').filter(Boolean),kind=Object.keys(categories).find(k=>categories[k]===seg[0]);
 if(kind){
  f.kind=kind;
  if(seg.length>2)throw problem(404,'Page unavailable.');
  if(seg[1]){
   if(kind==='central'||kind==='admit'||kind==='merit')throw problem(404,'Page unavailable.');
   if(kind==='exam'){if(!Object.hasOwn(examGroups,seg[1]))throw problem(404,'Exam unavailable.');f.exam_group=seg[1]}
   else if(kind==='state'){f.region=regions.find(s=>slugify(s)===seg[1]);if(!f.region)throw problem(404,'State unavailable.')}
   else{f.subject_name=[...subjects,...terms.filter(t=>t.kind==='subject').map(t=>t.name)].find(s=>slugify(s)===seg[1]);if(!f.subject_name)throw problem(404,'Subject unavailable.');delete f.subject}
  }
 }
 if(!f.kind&&!f.archive&&route!=='/search'&&!f.q)f.kind='phd';
 if(f.kind&&!Object.hasOwn(categories,f.kind))throw problem(404,'Category unavailable.');
 if(f.subject_name){const s=terms.find(t=>t.kind==='subject'&&t.name===f.subject_name);f.subject=f.subject_name==='Others'?'others':String(s?.id||0)}
 else if(f.subject){const t=terms.find(t=>t.kind==='subject'&&String(t.id)===String(f.subject));if(t)f.subject_name=t.name}
 if(['phd','project','central','state'].includes(f.kind))delete f.exam_group;
 if(!['central','state'].includes(f.kind))delete f.recruitment_group;
 return f;
}
export function filterPath(f,patch={}){
 const next={...f,...patch},q=new URLSearchParams();
 let base='/search';
 if(next.archive==='1'){base='/archive/';for(const k of ['kind','region','subject_name','exam_group'])if(next[k])q.set(k,next[k])}
 else if(Object.hasOwn(categories,next.kind)){
  const subject=(next.kind==='phd'||next.kind==='project')&&next.subject_name,region=next.kind==='state'&&next.region;
  const exam=next.kind==='exam'&&next.exam_group;
  base=categoryPath(next.kind,subject||region||exam||'');
  if(next.exam_group&&!exam)q.set('exam_group',next.exam_group);
  if(next.region&&!region)q.set('region',next.region);
  if(next.subject&&!next.subject_name)q.set('subject',next.subject);
 }
 // Preserve explicit discovery filters across pages, including cross-category searches.
 if(next.archive!=='1'&&!Object.hasOwn(categories,next.kind)&&next.region)q.set('region',next.region);
 if(next.subject_name&&next.archive!=='1'&&!['phd','project'].includes(next.kind))q.set('subject_name',next.subject_name);
 if(['newest','closing'].includes(next.sort))q.set('sort',next.sort);
 for(const k of ['q','page','institution','qualification','category','recruitment_group'])if(next[k]&&!(k==='page'&&String(next[k])==='1'))q.set(k,next[k]);
 return base+(q.size?'?'+q:'');
}
const org={'@type':'Organization','@id':origin+'/#organization',name:'Kynetra Academic & Careers',url:origin+'/',logo:{'@type':'ImageObject',url:origin+'/icon-512.png',width:512,height:512}};
const website={'@type':'WebSite','@id':origin+'/#website',name:'Kynetra',alternateName:'Kynetra Academic & Careers',url:origin+'/',inLanguage:'en-IN',publisher:{'@id':org['@id']},potentialAction:{'@type':'SearchAction',target:{'@type':'EntryPoint',urlTemplate:origin+'/notifications?q={search_term_string}'},'query-input':'required name=search_term_string'}};
const graph=nodes=>({'@context':'https://schema.org','@graph':nodes});
export const homeSchema=()=>graph([org,website]);
export function breadcrumbs(items){return {'@type':'BreadcrumbList',itemListElement:[['Home','/'],...items].map(([name,path],i)=>({'@type':'ListItem',position:i+1,name,item:origin+path}))}}
export const listSchema=(title,canonical,kind,facet,items=[])=>graph([{'@type':'CollectionPage',url:origin+canonical,name:title,mainEntity:{'@type':'ItemList',itemListElement:items.map((n,i)=>({'@type':'ListItem',position:i+1,name:n.title,url:origin+noticePath(n)}))}},breadcrumbs(facet&&kind?[[kinds[kind],categoryPath(kind)],[title,canonical]]:[[title,canonical]])]);
export function noticeSchema(n,canonical){
 const crumb=breadcrumbs([[kinds[n.kind],categoryPath(n.kind)],[n.title,canonical]]);
 const description=n.description||'',publisher={'@id':org['@id']};
 const page={'@type':n.kind==='phd'?'Article':'WebPage','@id':origin+canonical+'#page',url:origin+canonical,name:n.title,headline:n.title,description,inLanguage:'en-IN',datePublished:lastmod(n.publish_at),dateModified:lastmod(n.updated_at),publisher,mainEntityOfPage:origin+canonical,image:origin+'/social-card.png'};
 // Only explicit, visible source-verified fields qualify; do not substitute portal publish date for employer date.
 const {posted,city,employers:hiring,eligible}=jobFacts(n);
 const job=eligible?{'@type':'JobPosting',title:n.title,description,datePosted:posted,validThrough:n.closes+'T23:59:59+05:30',hiringOrganization:{'@type':'Organization',name:hiring[0].name},jobLocation:{'@type':'Place',address:{'@type':'PostalAddress',addressLocality:city,addressRegion:n.region,addressCountry:'IN'}},url:origin+canonical}:null;
 return graph([org,crumb,page,...(job?[job]:[])]);
}
const xml=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
export async function sitemap(db){
 const [notices,info,articles,schools]=await Promise.all([
 db.query("SELECT o.id,o.title,o.kind,o.region,o.updated_at,o.metadata->>'exam_group' AS exam_group,(o.state='archived' OR coalesce(o.closes<(now() AT TIME ZONE 'Asia/Kolkata')::date,false)) AS closed,coalesce((SELECT jsonb_agg(t.name) FROM opportunity_links l JOIN opportunity_terms t ON t.id=l.term_id WHERE l.notice_id=o.id AND t.kind='subject'),'[]') AS subjects FROM opportunities o WHERE "+visible+" ORDER BY o.id LIMIT 48000"),
 db.query("SELECT slug,live FROM editorial_pages WHERE live IS NOT NULL"),db.query("SELECT slug,document->>'updatedAt' AS modified FROM articles WHERE "+publicWhere+" LIMIT 500"),institutions(db.query)
 ]);
 const urls=new Map();
 const add=(path,date)=>{const value=lastmod(date);if(!urls.has(path)||value&&(value>(urls.get(path)||'')))urls.set(path,value)};
 add('/');add('/categories');
 for(const key of Object.keys(pages))add('/'+key,info.rows.find(r=>r.slug===key)?.live?.updated||'2026-12-09');
 for(const school of schools)add(institutionPath(school.name),school.changed);
 for(const n of notices.rows){
  add(noticePath(n),n.updated_at);
  if(n.closed){add('/archive/',n.updated_at);if(!['admit','merit'].includes(n.kind))continue}
  if(n.kind==='phd')add('/',n.updated_at);
  add(categoryPath(n.kind),n.updated_at);
  if(n.kind==='state'&&n.region)add(categoryPath('state',n.region),n.updated_at);
  if(n.kind==='exam'&&Object.hasOwn(examGroups,n.exam_group||''))add(categoryPath('exam',n.exam_group),n.updated_at);
  if(n.kind==='phd'||n.kind==='project')for(const s of n.subjects)add(categoryPath(n.kind,s),n.updated_at);
 }
 for(const a of articles.rows)add('/article/'+encodeURIComponent(a.slug),a.modified);
 return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+[...urls].map(([p,d])=>'<url><loc>'+xml(origin+p)+'</loc>'+(d?'<lastmod>'+d+'</lastmod>':'')+'</url>').join('')+'</urlset>';
}
export const institutionPath=name=>'/institutions/'+slugify(name)+'/';
export async function institutions(q){
 const rows=(await q("SELECT t.id,t.name,max(o.updated_at) AS changed FROM opportunity_terms t JOIN opportunity_links l ON t.id=l.term_id JOIN opportunities o ON o.id=l.notice_id WHERE t.kind='institution' AND "+visible+" GROUP BY t.id,t.name HAVING count(*)>=2 ORDER BY t.name")).rows;
 const counts=new Map();
 for(const t of rows){const k=slugify(t.name);counts.set(k,(counts.get(k)||0)+1)}
 return rows.filter(t=>slugify(t.name)&&counts.get(slugify(t.name))===1);
}
export async function seoReport(db){
 const xml=await sitemap(db);
 const {rows}=await db.query(`SELECT o.id,o.kind,o.title,o.region,o.closes::text,left(o.description,500) AS description,o.metadata,o.source_url,o.pdf,
 (SELECT array_agg(t.name) FROM opportunity_links l JOIN opportunity_terms t ON l.term_id=t.id WHERE l.notice_id=o.id AND t.kind='subject') subjects,
 (SELECT coalesce(sum(count),0)::int FROM daily_counts WHERE kind='notification' AND target=o.id::text AND day>=CURRENT_DATE-29) AS views FROM opportunities o WHERE ${visible} ORDER BY o.updated_at DESC`);
 const records=rows.map(n=>({...metadata(n),views:n.views,region:n.region,subjects:n.subjects,id:n.id,issues:[!n.description&&'Missing description',!n.source_url&&!n.pdf&&'Missing source',!n.closes&&'Check deadline',!n.subjects&&['phd','project'].includes(n.kind)&&'Check subjects'].filter(Boolean)}));
 const duplicate={title:0,description:0};
 for(const key of Object.keys(duplicate)){
  const counts=new Map();
  for(const n of records){const v=n[key].toLowerCase();counts.set(v,(counts.get(v)||0)+1)}
  for(const n of records)if(counts.get(n[key].toLowerCase())>1){n.issues.push('Duplicate '+key);duplicate[key]++}
 }
 return {pages:(xml.match(/<loc>/g)||[]).length,records,duplicate};
}
