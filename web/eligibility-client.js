import {evaluateEligibility} from '../lib/eligibility.js';
const form=document.getElementById('eligibility-form');
if(form){
 const config=JSON.parse(form.dataset.rules);
 const button=form.querySelector('button[type=submit]');button.disabled=false;
 const get=name=>form.elements.namedItem(name)?.value||'';
 const sync=()=>{const selector=form.elements.namedItem('pathway_choice');const selected=selector?selector.value:'0';for(const block of form.querySelectorAll('[data-pathway-index]'))block.hidden=block.dataset.pathwayIndex!==selected;button.disabled=selected==='';for(const label of form.querySelectorAll('[data-other]'))label.hidden=get('subject_'+label.dataset.other)!=='__other__'};
 form.addEventListener('change',()=>{sync();document.getElementById('eligibility-result').replaceChildren()});sync();
 form.addEventListener('submit',ev=>{
  ev.preventDefault();
  const answers=config.pathways.map((p,i)=>({subject:get('subject_'+i)==='__other__'?get('other_'+i):get('subject_'+i),criteria:p.criteria.map((r,j)=>get('c_'+i+'_'+j))}));
  const chosen=form.elements.namedItem('pathway_choice');if(chosen&&chosen.value==='')return;const result=evaluateEligibility(config,answers,chosen?Number(chosen.value):0),out=document.getElementById('eligibility-result');
  out.replaceChildren();out.dataset.result=result.status;
  const add=(parent,tag,txt)=>{const el=document.createElement(tag);el.textContent=txt;parent.append(el);return el};
  add(out,'h3',result.label);add(out,'p',result.reason);
  for(const p of result.pathways){const detail=document.createElement('details');detail.open=true;add(detail,'summary',p.label+' — '+(p.status==='pass'?'matches':p.status==='fail'?'not matched':'needs review'));const ul=document.createElement('ul');for(const c of p.checks)add(ul,'li',c.label+(c.advisory?' (advisory)':'')+': '+c.reason);detail.append(ul);out.append(detail)}
 });
}
