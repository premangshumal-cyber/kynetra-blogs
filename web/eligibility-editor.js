// Guided editor; structured data is persisted in metadata and validated on the server.
export function createEligibilityEditor(form){
 const host=document.getElementById('eligibility-pathways'),field=k=>form.elements.namedItem(k);
 const read=(root,key)=>root.querySelector('[data-field="'+key+'"]');
 const el=(tag,txt)=>{const n=document.createElement(tag);if(txt)n.textContent=txt;return n};
 const box=(root,key,label,value,opts)=>{const wrap=el('label',label),input=el(opts?'select':'textarea');input.dataset.field=key;if(opts){for(const [k,n] of opts)input.add(new Option(n,k));input.value=value||opts[0][0]}else{input.rows=2;input.maxLength=2000;input.value=value||''}wrap.append(input);root.append(wrap);return input};
 const action=(root,label,fn)=>{const b=el('button',label);b.type='button';b.onclick=fn;root.append(b)};
 const list=s=>String(s||'').split(/[\n;]+/).map(s=>s.trim()).filter(Boolean);
 function criterion(root,r={}){
  const node=el('fieldset');node.dataset.criterion='1';node.append(el('legend','Mandatory requirement'));
  box(node,'label','Question / criterion (include cutoff date or score scale where relevant)',r.label);
  const type=box(node,'type','Answer type',r.type,[['choice','Accepted choices (degree, category, exam etc.)'],['minimum','Minimum numeric value (marks, experience etc.)'],['maximum','Maximum numeric value (age, attempts etc.)'],['confirm','Yes / No / Not sure']]);
  const choices=box(node,'options','Accepted choices — one per line',r.options?.join('\n'));
  const value=box(node,'value','Threshold',r.value==null?'':String(r.value));
  const unit=box(node,'unit','Units / scale / cutoff date',r.unit);
  box(node,'evidence','Official clause / page and exact condition',r.evidence);
  const sync=()=>{choices.parentNode.hidden=type.value!=='choice';value.parentNode.hidden=unit.parentNode.hidden=!['minimum','maximum'].includes(type.value)};
  type.onchange=sync;sync();action(node,'Remove requirement',()=>{node.remove();form.dispatchEvent(new Event('input'))});root.append(node);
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
  action(node,'Add requirement',()=>criterion(rules));action(node,'Remove pathway',()=>{node.remove();form.dispatchEvent(new Event('input'))});host.append(node);
 }
 document.getElementById('eligibility-add').onclick=()=>pathway();
 return {
  load(config){host.replaceChildren();field('eligibility_summary').value=config?.summary||'';field('eligibility_source').value=config?.source||'';field('eligibility_reviewed').checked=!!config?.verified;field('eligibility_complete').checked=!!config?.complete;for(const p of config?.pathways||[])pathway(p)},
  capture(){const paths=[...host.querySelectorAll('[data-pathway]')].map(p=>({label:read(p,'label').value,subjectMode:read(p,'mode').value,subjects:list(read(p,'subjects').value),subjectEvidence:read(p,'subjectEvidence').value,criteria:[...p.querySelectorAll('[data-criterion]')].map(r=>({label:read(r,'label').value,type:read(r,'type').value,options:list(read(r,'options').value),value:read(r,'value').value,unit:read(r,'unit').value,evidence:read(r,'evidence').value}))}));const summary=field('eligibility_summary').value,source=field('eligibility_source').value,verified=field('eligibility_reviewed').checked,complete=field('eligibility_complete').checked;
  return summary||source||verified||complete||paths.length?{summary,source,verified,complete,pathways:paths}:null}
 };
}
