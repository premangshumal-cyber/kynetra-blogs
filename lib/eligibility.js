// Source-based eligibility: no inference from search/discovery taxonomy.
export const applicationKinds=['phd','project','central','state','exam'];
export const examGroups={gate:'GATE',net:'NET (UGC / CSIR)',cuet:'CUET (UG / PG)',other:'Other examinations'};
const modes=['listed','allied','any','unknown'];
const types=['choice','minimum','maximum','range','confirm','custom'];
const text=(v,max)=>{if(v==null)return '';if(typeof v!=='string'||v.length>max)throw Error('Eligibility text exceeds its limit.');return v.trim()};
const norm=s=>String(s||'').normalize('NFKC').toLowerCase().trim().replace(/\s+/g,' ').replace(/[.]/g,'');
const names=(x,max=100)=>{if(!Array.isArray(x)||x.length>max)throw Error('Invalid eligibility choices.');return [...new Set(x.map(v=>text(v,160)).filter(Boolean))]};
const number=(x)=>{if(x===''||x==null||typeof x==='boolean'||!Number.isFinite(Number(x))||Number(x)<0)throw Error('Use a non-negative numeric threshold.');return Number(x)};
export function validateEligibility(input){
 if(input==null)return null;
 if(typeof input!=='object'||Array.isArray(input))throw Error('Invalid eligibility rules.');
 const summary=text(input.summary,12000),source=text(input.source,1500),verified=input.verified===true,complete=input.complete===true,enabled=input.enabled===true,scope=text(input.scope,1000);
 if(complete&&!verified)throw Error('Complete eligibility requires source verification.');
 if(verified&&(!source||!summary))throw Error('Verified eligibility requires the official source reference and a summary.');
 if(!Array.isArray(input.pathways)||input.pathways.length>30)throw Error('Use at most 30 alternative pathways.');
 const pathways=input.pathways.map((p,i)=>{
  if(!p||typeof p!=='object'||!modes.includes(p.subjectMode))throw Error('Choose a subject acceptance policy.');
  const label=text(p.label,200)||'Pathway '+(i+1),subjectMode=p.subjectMode,subjects=names(p.subjects||[]),subjectEvidence=text(p.subjectEvidence,2000);
  if(subjects.some(s=>norm(s)==='others'||norm(s)==='other'))throw Error('List actual subject names; Others is an input option, not an accepted subject.');
  if((subjectMode==='listed'||subjectMode==='allied')&&!subjects.length)throw Error('List the expressly named subjects.');
  if(verified&&subjectMode!=='unknown'&&!subjectEvidence)throw Error('Enter the official subject clause or page reference.');
  if(!Array.isArray(p.criteria)||p.criteria.length>30)throw Error('Use at most 30 criteria per pathway.');
  const criteria=p.criteria.map(r=>{
   if(!r||!types.includes(r.type))throw Error('Invalid criterion type.');
   const label=text(r.label,350),evidence=text(r.evidence,2000),type=r.type,unit=text(r.unit,100),help=text(r.help,500),advisory=r.advisory===true;
   const common={label,evidence,type,help,advisory};
   if(!label||verified&&!evidence)throw Error('Each criterion needs a question and, when verified, official evidence.');
   if(type==='choice'){const options=names(r.options||[],80);if(!options.length)throw Error('Enter the accepted choices.');return {...common,options}}
   if(type==='minimum'||type==='maximum')return {...common,value:number(r.value),unit};
   if(type==='range'){const min=number(r.min),max=number(r.max);if(min>max)throw Error('Range minimum exceeds maximum.');return {...common,min,max,unit}}
   if(type==='custom'){if(!Array.isArray(r.answers)||!r.answers.length||r.answers.length>80)throw Error('Enter custom answers and outcomes.');const answers=r.answers.map(a=>{const name=text(a.name,160),outcome=a.outcome;if(!name||!['pass','fail','review'].includes(outcome))throw Error('Invalid custom answer.');return {name,outcome}});if(new Set(answers.map(a=>norm(a.name))).size!==answers.length)throw Error('Duplicate custom answer.');return {...common,answers}}
   return common;
  });
  if(complete&&(subjectMode==='unknown'||(!criteria.length&&subjectMode==='any')))throw Error('Complete pathways require defined subject scope and sufficient criteria.');
  return {label,subjectMode,subjects,subjectEvidence,criteria};
 });
 if(complete&&!pathways.length)throw Error('Complete eligibility needs at least one pathway.');
 return {summary,source,verified,complete,enabled,scope,pathways};
}
// Related disciplines are explanatory only, never an automatic equivalence decision.
const clusters=[
 /^(geography|physical geography|earth sciences?|earth sciences? and geology|geology|geophysics|ocean sciences?|oceanography|climate sciences?|climate and atmospheric sciences|atmospheric sciences?|meteorology|hydrology|hydrogeology|geomorphology|glaciology|environmental sciences?|remote sensing|gis|geoinformatics)$/,
 /^(computer science|computer science and engineering|information technology|artificial intelligence|artificial intelligence and data science|data science|machine learning)$/,
 /^(botany|zoology|life sciences?|biotechnology|biochemistry|microbiology|genetics|biological sciences?)$/
];
function related(a,b){return clusters.some(g=>g.test(norm(a))&&b.some(s=>g.test(norm(s))))}
function subjectResult(p,input){
 const value=norm(input);
 if(p.subjectMode==='any')return {status:'pass',reason:'The reviewed source does not restrict subjects for this pathway.'};
 if(p.subjectMode==='unknown')return {status:'review',reason:'The notice subject requirement is not established.'};
 if(!value)return {status:'review',reason:'Enter your exact degree subject.'};
 if(p.subjects.some(s=>norm(s)===value))return {status:'pass',reason:'Exact listed subject match.'};
 if(p.subjectMode==='listed')return {status:'fail',reason:'Your entered subject is not in the verified exhaustive subject list for this pathway.'};
 return {status:'review',reason:(related(value,p.subjects)?'Your subject may be academically related to the named disciplines. ':'Your subject is not expressly named. ' )+'The notice permits allied, relevant or equivalent subjects; the institution must validate equivalence. This is not an eligibility approval.'};
}
function criterionResult(r,input){
 if(input===undefined||input===null||String(input).trim()===''||input==='unsure')return {status:'review',reason:'Answer or evidence is missing.'};
 if(r.type==='custom'){const match=r.answers.find(a=>norm(a.name)===norm(input));return {status:match?.outcome||'review',reason:match?.outcome==='pass'?'Matches the source-defined condition.':match?.outcome==='fail'?'Does not meet this source-defined condition.':'This answer requires confirmation.'}}
 if(r.type==='choice')return r.options.some(s=>norm(s)===norm(input))?{status:'pass',reason:'Matches an accepted option.'}:{status:'fail',reason:'Does not match the accepted options for this pathway.'};
 if(r.type==='confirm')return input==='yes'?{status:'pass',reason:'Self-reported as satisfied.'}:input==='no'?{status:'fail',reason:'You indicated this mandatory condition is not satisfied.'}:{status:'review',reason:'Confirm against the source.'};
 const v=Number(input);if(!Number.isFinite(v)||v<0)return {status:'review',reason:'Enter a valid comparable numeric value.'};
 if(r.type==='range'){const pass=v>=r.min&&v<=r.max;return {status:pass?'pass':'fail',reason:(pass?'Within':'Outside')+' the required range '+r.min+'–'+r.max+' '+r.unit+'.'}}
 const pass=r.type==='minimum'?v>=r.value:v<=r.value;
 return {status:pass?'pass':'fail',reason:(pass?'Meets':'Does not meet')+' the '+(r.type==='minimum'?'minimum ':'maximum ')+r.value+(r.unit?' '+r.unit:'')+'.'};
}
export function evaluateEligibility(config,answers=[],selected=null){
 if(!config?.verified||!config?.complete)return {status:'review',label:'Further validation needed',reason:'The complete official eligibility rules have not been verified. Read the original notice.',pathways:[]};
 const results=config.pathways.map((p,i)=>({p,i})).filter(({i})=>selected===null||i===selected).map(({p,i})=>{
  const a=answers[i]||{},checks=[{label:'Subject',...subjectResult(p,a.subject)},...p.criteria.map((r,j)=>({label:r.label,advisory:r.advisory===true,...criterionResult(r,a.criteria?.[j])}))];
  return {label:p.label,checks,status:checks.some(c=>!c.advisory&&c.status==='fail')?'fail':checks.every(c=>c.advisory||c.status==='pass')?'pass':'review'};
 });
 const status=results.some(p=>p.status==='pass')?'pass':results.length&&results.every(p=>p.status==='fail')?'fail':'review';
 return {status,label:status==='pass'?'Appears eligible'+(selected===null?'':' for this pathway'):status==='fail'?'Ineligible for the assessed pathway(s)':'Further validation needed',reason:status==='pass'?'At least one complete pathway matches your self-reported information. Official document verification and institutional decisions still apply.':status==='fail'?'The assessed pathway(s) have an unmet mandatory requirement. Other pathways may have different requirements. Check your inputs and the official notice.':'No complete pathway has been confirmed. Review missing answers, equivalence or ambiguous conditions with the institution.',pathways:results};
}
