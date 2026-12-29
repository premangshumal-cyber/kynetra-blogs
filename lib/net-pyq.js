import {publishedNetEntryCount} from './net-pyq-meta.js';
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const BASE='/explore/pyq/';
export const NET_EXAMS=['UGC NET','CSIR NET'];
const limit=36;
const tidy=v=>typeof v==='string'?v.trim().normalize('NFC').replace(/\s+/g,' '):'';
const text=(v,n=200)=>tidy(v).slice(0,n);
export function safePaperURL(raw){
  if(typeof raw!=='string'||raw.length>1800)return '';
  try{const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&u.hostname.includes('.')&&!/^(?:localhost|127\.|0\.|10\.|192\.168\.|169\.254\.)/.test(u.hostname)?u.href:'';}catch{return '';}
}
const subjectNameKey=v=>tidy(v).toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const codeFor=(exam,raw)=>{const value=typeof raw==='number'?String(raw):text(raw,30);return /^\d{1,3}$/.test(value)?String(+value).padStart(exam==='UGC NET'?2:3,'0'):value;};
export function normalizeNetPaper(row){
  const exam=text(row?.exam),year=Number(row?.year),cycle=text(row?.session),session=/\b(?:19|20)\d{2}\b/.test(cycle)?cycle:`${cycle} ${year}`,subject=text(row?.subject,250),code=codeFor(exam,row?.code),paper=text(row?.paper,130),shift=text(row?.shift,80).replace(/^shift\s*/i,''),date=text(row?.date,60),source=safePaperURL(row?.source),url=safePaperURL(row?.url);
  if(!NET_EXAMS.includes(exam)||!Number.isInteger(year)||year<1980||year>2026||!cycle||!subject||!paper||!source)throw Error('Invalid NET paper metadata');
  if(row.status==='available'&&!url)throw Error('Available paper must have a safe public link');
  if(!['available','unavailable'].includes(row.status))throw Error('Invalid status');
  return {exam,year,session,subject,code,paper,shift,date,source,url:row.status==='available'?url:'',status:row.status,verification:text(row.verification||row.evidence||'',160),variant:text(row.variant,120),booklet:text(row.booklet,40),sourceTitle:text(row.sourceTitle,220),scheduleNote:text(row.scheduleNote,250)};
}
const months={january:1,february:2,march:3,april:4,may:5,june:6,july:7,august:8,september:9,october:10,november:11,december:12};
const order=row=>{const matches=[...row.session.toLowerCase().matchAll(/(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{4})/g)];const last=matches.at(-1);return last?Number(last[2])*100+months[last[1]]:row.year*100;};
const groupKey=r=>`${r.exam}:${r.code||subjectNameKey(r.subject)}`;
const scheduleKey=r=>[r.exam,r.session,r.code||subjectNameKey(r.subject)].map(x=>String(x).toLowerCase()).join('|');
export function netRows(input=[]){
  const normalized=input.map(normalizeNetPaper),known=new Map();
  for(const r of normalized)if(r.code)known.set(`${r.exam}:${subjectNameKey(r.subject)}`,r.code);
  for(const r of normalized)if(!r.code)r.code=known.get(`${r.exam}:${subjectNameKey(r.subject)}`)||'';
  const availability=new Map(),byKey=new Map();
  // Preserve distinct published PDF variants and booklet sets; only exact records are deduplicated.
  for(const r of normalized){
    if(r.url){const k=[scheduleKey(r),r.paper,r.shift,r.date,r.booklet,r.url].join('|');if(!byKey.has(k)){byKey.set(k,r);let l=availability.get(scheduleKey(r));if(!l)availability.set(scheduleKey(r),l=[]);l.push(r);}}
  }
  for(const r of normalized)if(!r.url){
    const matches=availability.get(scheduleKey(r))||[];
    if(matches.some(a=>(!/^paper\s+(?:i{1,3}|[123])$/i.test(r.paper)||a.paper.toLowerCase()===r.paper.toLowerCase())&&(!r.shift||!a.shift||a.shift===r.shift)&&(!r.date||!a.date||a.date===r.date)&&(!r.booklet||!a.booklet||a.booklet===r.booklet)))continue;
    const k=[scheduleKey(r),r.paper,r.shift,r.date,r.booklet].join('|').toLowerCase();if(!byKey.has(k))byKey.set(k,r);
  }
  return [...byKey.values()].sort((a,b)=>order(b)-order(a)||a.exam.localeCompare(b.exam)||a.subject.localeCompare(b.subject)||a.date.localeCompare(b.date)||a.paper.localeCompare(b.paper)||a.shift.localeCompare(b.shift,undefined,{numeric:true})||a.url.localeCompare(b.url));
}
let cached;
export async function loadNetRows(){if(!cached){const {netPaperData}=await import('./net-pyq-data.js');cached=netRows(netPaperData);}return cached;}
export const netPaperCount=()=>publishedNetEntryCount;
const options=(label,items,selected)=>`<option value="">${e(label)}</option>`+items.map(v=>`<option value="${e(v)}"${v===selected?' selected':''}>${e(v)}</option>`).join('');
function searchKey(v){return tidy(v).toLowerCase().replace(/\bcsir[ -]ugc\b/g,'csir').replace(/\bgeo graphical\b/g,'geographical');}
export function netPaperPage(params={},all=[]){
  const exam=NET_EXAMS.includes(params.exam)?params.exam:'',subject=text(params.subject),session=text(params.session),year=/^\d{4}$/.test(params.year||'')?params.year:'',query=text(params.q),available=['available','unavailable'].includes(params.available)?params.available:'';
  const group=all.filter(r=>!exam||r.exam===exam);
  const groups=new Map();for(const r of group){const key=groupKey(r);if(!groups.has(key))groups.set(key,{key,label:r.code==='00'&&r.exam==='UGC NET'?'General Paper I (Teaching & Research Aptitude)':r.subject,code:r.code,exam:r.exam});}
  const subjects=[...groups.values()].sort((a,b)=>a.label.localeCompare(b.label)||a.exam.localeCompare(b.exam));
  const selected=groups.get(subject);
  const subjectRows=group.filter(r=>!subject||groupKey(r)===subject||r.subject===subject);
  const years=[...new Set(group.map(r=>String(r.year)))].sort((a,b)=>Number(b)-Number(a));
  const sessions=[...new Set(group.filter(r=>!year||String(r.year)===year).map(r=>r.session))];
  const words=searchKey(query).split(/\s+/).filter(Boolean);
  const matching=subjectRows.filter(r=>(!year||String(r.year)===year)&&(!session||r.session===session)&&(!available||r.status===available)&&words.every(w=>searchKey([r.exam,r.subject,r.code,r.session,r.year,r.paper,r.shift,r.date].join(' ')).includes(w)));
  const pages=Math.max(1,Math.ceil(matching.length/limit)),raw=Number(params.page),page=Number.isInteger(raw)&&raw>0?Math.min(raw,pages):1;
  return {rows:matching.slice((page-1)*limit,page*limit),count:matching.length,found:matching.filter(r=>r.url).length,page,pages,subjects,years,sessions,selectedSubject:selected?.label||subject,filters:{exam,subject,year,session,q:query,available}};
}
const link=(filters,page)=>`${BASE}?${new URLSearchParams(Object.entries({...filters,page:String(page)}).filter(([k,v])=>v&&(k!=='page'||page!==1))).toString()}`;
export function netPaperHtml(params={},all=[]){
  const {rows,count,found,page,pages,subjects,years,sessions,selectedSubject,filters}=netPaperPage(params,all);
  const selectedKey=subjects.find(s=>s.key===filters.subject||s.label===filters.subject)?.key||filters.subject;
  const subjectChoices='<option value="">All subjects</option>'+subjects.map(s=>`<option value="${e(s.key)}"${s.key===selectedKey?' selected':''}>${e(s.label)}${s.code?' ('+e(s.code)+')':''}${filters.exam?'':' · '+e(s.exam)}</option>`).join('');
  const sessionList=sessions.includes(filters.session)||!filters.session?sessions:[filters.session,...sessions];
  const form=`<form class="pyq-filter" method="get" action="${BASE}"><div class="pyq-fields"><label for="net-exam">Exam<select id="net-exam" name="exam">${options('All NET exams',NET_EXAMS,filters.exam)}</select></label><label for="net-subject">Subject<select id="net-subject" name="subject">${subjectChoices}</select></label><label for="net-year">Year<select id="net-year" name="year">${options('All years',years,filters.year)}</select></label><label for="net-session">Session<select id="net-session" name="session">${options('All sessions',sessionList,filters.session)}</select></label><label for="net-available">PDF status<select id="net-available" name="available"><option value="">All papers</option><option value="available"${filters.available==='available'?' selected':''}>PDF available</option><option value="unavailable"${filters.available==='unavailable'?' selected':''}>PDF not available</option></select></label><label for="pyq-search">Search papers<input id="pyq-search" name="q" type="search" maxlength="200" value="${e(filters.q)}" placeholder="Subject, code, year or shift"></label></div><button class="primary">Apply filters</button> <a href="${BASE}">Clear filters</a></form>`;
  const intro=`<p>Browse UGC NET and CSIR NET question papers by subject, year and exam session. The catalogue links to public source PDFs rather than hosting copies. Missing links are shown only for evidenced paper/session combinations; the collection is not a guarantee that every paper or shift was published. A missing paper may be available later.</p>`;
  const tabs=`<nav class="pyq-tabs" aria-label="Choose NET exam"><a href="${BASE}"${!filters.exam?' aria-current="page"':''}>All NET exams</a>${NET_EXAMS.map(exam=>`<a href="${BASE}?${e(new URLSearchParams({exam}).toString())}"${filters.exam===exam?' aria-current="page"':''}>${e(exam)}</a>`).join('')}</nav>`;
  const summary=`<p role="status" class="pyq-count">${count.toLocaleString('en-IN')} matching entries · ${found.toLocaleString('en-IN')} with PDF links · ${(count-found).toLocaleString('en-IN')} without a public PDF link</p>`;
  const fallback=filters.exam&&filters.subject&&filters.session&&!filters.q&&!filters.available?`<article class="pyq-entry"><h2>${e(selectedSubject)}</h2><p>${e(filters.exam)} · ${e(filters.session)}</p><details class="pyq-unavailable"><summary>View PDF</summary><p role="status">PDF not available.</p></details><p>No verified public paper is listed for this combination. This does not confirm that the subject was offered in this session.</p></article>`:'<article>No matching paper entries. Change the filters or clear the search.</article>';
  const official=source=>{const host=new URL(source).hostname;return ['nta.ac.in','nta.nic.in','nta.gov.in','ugcnetonline.in','ugc.gov.in','csirhrdg.res.in','csir.res.in'].some(d=>host===d||host.endsWith('.'+d));};
  const cards=rows.map(r=>`<article class="pyq-entry" data-entry><h2>${e(r.subject)}${r.code?` <span class="pyq-code">${e(r.code)}</span>`:''}</h2><p><strong>${e(r.exam)} · ${e(r.session)}</strong></p><p>${e(r.paper)}${r.shift?` · ${/^shift/i.test(r.shift)?e(r.shift):'Shift '+e(r.shift)}`:''}${r.date?` · ${e(r.date)}`:''}${r.booklet?` · Booklet ${e(r.booklet)}`:''}</p>${r.variant?`<p class="pyq-variant">Source file: ${e(r.variant)}</p>`:''}${r.sourceTitle&&r.variant?`<p class="pyq-variant">${e(r.sourceTitle)}</p>`:''}${r.scheduleNote?`<p class="pyq-variant">${e(r.scheduleNote)}</p>`:''}${r.url?`<a class="save" href="${e(r.url)}" target="_blank" rel="noopener noreferrer">View PDF<span class="sr-only"> for ${e(r.subject)} ${e(r.session)} ${e(r.paper)}</span></a>`:`<details class="pyq-unavailable"><summary>View PDF<span class="sr-only"> for ${e(r.subject)} ${e(r.session)}</span></summary><p role="status">PDF not available.</p></details>`}<p class="pyq-source"><a href="${e(r.source)}" target="_blank" rel="noopener noreferrer">${official(r.source)?'Official source':'Other source'}: ${e(new URL(r.source).hostname)}</a>${r.url?' · '+(/direct-verified|HEAD 200|pdf-header/i.test(r.verification)?'Direct PDF checked':'Linked by source'):' · PDF not available'}</p></article>`).join('');
  const pagination=`<nav class="pyq-pagination" aria-label="Papers pagination">${page>1?`<a class="save" href="${e(link(filters,page-1))}">← Previous</a>`:''}<p>Page ${page} of ${pages}</p>${page<pages?`<a class="save" href="${e(link(filters,page+1))}">Next →</a>`:''}</nav>`;
  return intro+tabs+form+summary+(cards?`<div class="pyq-list">${cards}</div>`:fallback)+pagination;
}
