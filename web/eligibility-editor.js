import {validateEligibility} from '../lib/eligibility.js';
// Guided editor; structured data is persisted in metadata and validated on the server.
export function createEligibilityEditor(form){
 const host=document.getElementById('eligibility-pathways'),field=k=>form.elements.namedItem(k);
 const read=(root,key)=>root.querySelector('[data-field="'+key+'"]');
 const el=(tag,txt)=>{const n=document.createElement(tag);if(txt)n.textContent=txt;return n};
 const box=(root,key,label,value,opts)=>{const wrap=el('label',label),input=el(opts?'select':'textarea');input.dataset.field=key;if(opts){for(const [k,n] of opts)input.add(new Option(n,k));input.value=value||opts[0][0]}else{input.rows=2;input.maxLength=2000;input.value=value||''}wrap.append(input);root.append(wrap);return input};
 const action=(root,label,fn)=>{const b=el('button',label);b.type='button';b.onclick=fn;root.append(b)};
 const move=(node,dir)=>{const target=dir<0?node.previousElementSibling:node.nextElementSibling;if(target){if(dir<0)node.parentNode.insertBefore(node,target);else node.parentNode.insertBefore(target,node);form.dispatchEvent(new Event('input'))}};
 const list=s=>String(s||'').split(/[\n;]+/).map(s=>s.trim()).filter(Boolean);
 function criterion(root,r={}){
  const node=el('fieldset');node.dataset.criterion='1';node.append(el('legend','Mandatory requirement'));
  box(node,'label','Question / criterion (include cutoff date or score scale where relevant)',r.label);
  const type=box(node,'type','Answer type',r.type,[['choice','Accepted choices (degree, category, exam etc.)'],['minimum','Minimum numeric value (marks, experience etc.)'],['maximum','Maximum numeric value (age, attempts etc.)'],['range','Numeric range'],['custom','Custom answers with individual outcomes'],['confirm','Yes / No / Not sure']]);
  const choices=box(node,'options','Accepted choices — one per line',r.options?.join('\n'));
  const value=box(node,'value','Threshold',r.value==null?'':String(r.value));
  const unit=box(node,'unit','Units / scale / cutoff date',r.unit);
  const min=box(node,'min','Minimum of range',r.min==null?'':String(r.min)),max=box(node,'max','Maximum of range',r.max==null?'':String(r.max));
  const custom=box(node,'answers','Custom choices — one per line, format: answer | pass / fail / review',r.answers?.map(a=>a.name+' | '+a.outcome).join('\n'));
  box(node,'help','Optional applicant instructions',r.help);
  box(node,'advisory','Requirement importance',r.advisory?'yes':'no',[['no','Mandatory — affects result'],['yes','Advisory — informational only']]);
  box(node,'evidence','Official clause / page and exact condition',r.evidence);
  const sync=()=>{choices.parentNode.hidden=type.value!=='choice';value.parentNode.hidden=!['minimum','maximum'].includes(type.value);unit.parentNode.hidden=!['minimum','maximum','range'].includes(type.value);min.parentNode.hidden=max.parentNode.hidden=type.value!=='range';custom.parentNode.hidden=type.value!=='custom'};
  type.onchange=sync;sync();action(node,'Move up',()=>move(node,-1));action(node,'Move down',()=>move(node,1));action(node,'Remove requirement',()=>{node.remove();form.dispatchEvent(new Event('input'))});root.append(node);
 }
 function pathway(p={}){
  const node=el('fieldset');node.dataset.pathway='1';node.append(el('legend','Alternative pathway'));
  box(node,'label','Pathway name (e.g. MSc General category, reserved category)',p.label);
  const mode=box(node,'mode','Subject acceptance policy',p.subjectMode||'unknown',[['unknown','Not established — needs review'],['listed','Exhaustive list: only explicitly named subjects'],['allied','Named subjects plus allied / relevant / equivalent subjects'],['any','Any subject explicitly allowed']]);
  const subjects=box(node,'subjects','Exact accepted subject names — one per line',p.subjects?.join('\n'));
  box(node,'subjectEvidence','Official subject clause / page',p.subjectEvidence);
  const sync=()=>{subjects.parentNode.hidden=!['listed','allied'].includes(mode.value)};
  mode.onchange=sync;sync();
  const rules=el('div');rules.dataset.rules='1';node.append(rules);
  for(const r of p.criteria||[])criterion(rules,r);
  action(node,'Add requirement',()=>criterion(rules));action(node,'Move pathway up',()=>move(node,-1));action(node,'Move pathway down',()=>move(node,1));action(node,'Remove pathway',()=>{node.remove();form.dispatchEvent(new Event('input'))});host.append(node);
 }
 document.getElementById('eligibility-add').onclick=()=>pathway();
 const editor={
  load(config){host.replaceChildren();document.getElementById('eligibility-studio-preview').replaceChildren();field('eligibility_enabled').checked=config?.enabled===true;field('eligibility_scope').value=config?.scope||'';field('eligibility_summary').value=config?.summary||'';field('eligibility_source').value=config?.source||'';field('eligibility_reviewed').checked=!!config?.verified;field('eligibility_complete').checked=!!config?.complete;for(const p of config?.pathways||[])pathway(p)},
  capture(){const paths=[...host.querySelectorAll('[data-pathway]')].map(p=>({label:read(p,'label').value,subjectMode:read(p,'mode').value,subjects:list(read(p,'subjects').value),subjectEvidence:read(p,'subjectEvidence').value,criteria:[...p.querySelectorAll('[data-criterion]')].map(r=>({label:read(r,'label').value,type:read(r,'type').value,options:list(read(r,'options').value),value:read(r,'value').value,min:read(r,'min').value,max:read(r,'max').value,help:read(r,'help').value,advisory:read(r,'advisory').value==='yes',answers:list(read(r,'answers').value).map(s=>{const i=s.lastIndexOf('|');return {name:i<0?s:s.slice(0,i).trim(),outcome:i<0?'review':s.slice(i+1).trim()}}),unit:read(r,'unit').value,evidence:read(r,'evidence').value}))}));const summary=field('eligibility_summary').value,source=field('eligibility_source').value,verified=field('eligibility_reviewed').checked,complete=field('eligibility_complete').checked;
  const enabled=field('eligibility_enabled').checked,scope=field('eligibility_scope').value;return summary||source||verified||complete||enabled||scope||paths.length?{summary,source,verified,complete,enabled,scope,pathways:paths}:null}
 };
 document.getElementById('eligibility-preview').onclick=()=>{const out=document.getElementById('eligibility-studio-preview');out.replaceChildren();try{const cfg=validateEligibility(editor.capture());if(!cfg){out.textContent='No eligibility configuration yet.';return}out.append(el('h3',cfg.enabled&&cfg.verified&&cfg.complete?'Public questionnaire preview':'Preview only — questionnaire currently hidden'));for(const p of cfg.pathways){const group=el('fieldset');group.append(el('legend',p.label));if(['listed','allied'].includes(p.subjectMode)){const s=el('select');s.add(new Option('Choose exact subject',''));for(const name of p.subjects)s.add(new Option(name,name));s.add(new Option('Others — enter manually','__other__'));group.append(s)}for(const r of p.criteria){const l=el('label',r.label);const input=el(['choice','custom','confirm'].includes(r.type)?'select':'input');if(input.tagName==='SELECT'){input.add(new Option('Choose answer',''));for(const v of r.type==='choice'?r.options:r.type==='custom'?r.answers.map(a=>a.name):['Yes','No','Not sure'])input.add(new Option(v,v))}else{input.type='number';input.placeholder=r.unit||''}l.append(input);group.append(l)}out.append(group)}}catch(e){out.textContent=e.message}};
 return editor;
}
