import {searchPlan,normalizeSearch} from './search-vocabulary.js';
import {termKinds} from './academic.js';
import {recruitmentGroups,recruitmentPatterns} from './opportunities.js';
import {examGroups} from './eligibility.js';
import {parsePortal} from './seo.js';
import {renderPortal} from './portal.js';

const dayFormat=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'});
export function currentStatus(row,day=dayFormat.format(new Date())){
 if(row.state==='archived'||row.status==='archived'||(row.closes && row.closes<day))return 'archived';
 return row.opens && row.opens>day?'upcoming':'open';
}
const has=(field,word)=>field.includes(' '+word+' ');
const byText=(a,b)=>a<b?-1:a>b?1:0;
const bad=()=>{throw Object.assign(new Error('Invalid filters'),{httpStatus:400})};

function rank(row,plan){
 if(!plan.groups.length)return {score:0,label:''};
 let direct=true,alias=true,full=true,close=true,core=true,title=true;
 for(const g of plan.groups){
  const matches=(field,words,min=0)=>words.some(w=>w.length>=min&&has(field,w));
  const a=matches(row.core,g.aliases),d=has(row.core,g.literal);
  const body=matches(row.context,g.aliases,3)||matches(row.document,g.aliases,3);
  const related=matches(row.core,g.related);
  if(!(a||body||related||matches(row.context,g.related,5)))return null;
  direct&&=d;alias&&=a;full&&=a||body;core&&=a||related;
  close&&=a||matches(row.core,g.close||[]);title&&=has(row.heading,g.literal);
 }
 return {label:direct?'direct':alias?'alias':full?'text':'related',
  score:(direct?400:alias?300:full?200:100)+(close?40:core?15:0)+(has(' '+normalizeSearch(row.title)+' ',plan.query)?50:title?20:0)};
}

export function selectNotices(rows,f,now=new Date()){
 if((f.q||'').length>250||(f.region||'').length>85)bad();
 if(f.exam_group&&!Object.hasOwn(examGroups,f.exam_group))bad();
 let recruitment;
 if(f.recruitment_group){
  if(!Object.hasOwn(recruitmentGroups[f.kind]||{},f.recruitment_group))bad();
  const patterns=recruitmentPatterns[f.kind];
  recruitment=new RegExp('\\b('+(f.recruitment_group==='other'?Object.values(patterns).join('|'):patterns[f.recruitment_group])+')\\b','i');
 }
 const day=dayFormat.format(now),plan=searchPlan(f.q||''),matches=[],counts=new Map();
 let total=0;
 for(const row of rows){
  const status=currentStatus(row,day),closed=status==='archived';
  if(f.archive==='1'?!closed:closed&&!['merit','admit'].includes(f.kind))continue;
  if(f.kind&&row.kind!==f.kind||f.region&&row.region!==f.region||f.exam_group&&row.exam_group!==f.exam_group)continue;
  if(recruitment && recruitment.test(row.title+' '+(row.exam_name||''))===(f.recruitment_group==='other'))continue;
  if(termKinds.some(k=>k!=='subject'&&f[k]&&!row.terms.some(t=>t.kind===k&&String(t.id)===String(f[k]))))continue;
  const match=rank(row,plan);
  if(!match)continue;
  const subs=row.terms.filter(t=>t.kind==='subject');
  const names=new Set(subs.length?subs.map(t=>t.name):['Others']);
  total++;
  for(const name of names)counts.set(name,(counts.get(name)||0)+1);
  if(f.subject&&(f.subject==='others'?!names.has('Others'):!subs.some(t=>String(t.id)===String(f.subject))))continue;
  matches.push({row,match,status});
 }
 matches.sort((a,b)=>b.match.score-a.match.score||(f.archive==='1'?0:byText(a.row.closes||'9999',b.row.closes||'9999'))||
  byText(b.row.publish_at,a.row.publish_at)||byText(a.row.id,b.row.id));
 const page=Math.min(10000,Math.max(1,parseInt(f.page,10)||1)),offset=(page-1)*24;
 const record={items:matches.slice(offset,offset+24).map(({row,match,status})=>({...row,status,search_match:match.label})),
  page,more:offset+24<matches.length,...(f.q?{total:matches.length}:{})};
 return {record,facets:['phd','project'].includes(f.kind)?{counts:Object.fromEntries(counts),total}:null};
}

export async function searchPage(route,input,load){
 const ctx=await load('context');
 const f=parsePortal(route,input,ctx.terms);
 const rows=(await Promise.all((f.kind?[f.kind]:ctx.kinds).map(load))).flat();
 return renderPortal({home:route==='/'&&!Object.values(input).some(Boolean),detail:false,archive:route==='/archive',
  route,f,...ctx,...selectNotices(rows,f),soon:route==='/archive'?{rows:[]}:ctx.soon}).body;
}
