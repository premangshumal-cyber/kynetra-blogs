import {searchPlan,subjectMatch} from '../lib/search-vocabulary.js';
const input=document.getElementById('subject-filter'),list=document.getElementById('subject-links'),status=document.getElementById('subject-search-status');
if(input&&list){
 const rows=[...list.querySelectorAll('li')].map((li,index)=>({li,index,name:li.querySelector('.subject-name')?.textContent||'',count:Number(li.querySelector('.subject-count')?.textContent||0),label:li.querySelector('.subject-match-label')}));
 function update(){
  const plan=searchPlan(input.value);
  const matches=rows.map(r=>({...r,match:subjectMatch(r.name,plan)}));
  if(plan.query)matches.sort((a,b)=>b.match.rank-a.match.rank||b.count-a.count||a.index-b.index);
  for(const r of matches){r.li.hidden=!!plan.query&&(!r.match.rank||r.name==='All subjects');if(r.label){r.label.textContent=plan.query?r.match.label:'';r.label.hidden=!r.label.textContent||r.li.hidden;}list.append(r.li);}
  const visible=matches.filter(r=>!r.li.hidden);
  if(status){status.hidden=!plan.query;status.textContent=visible.length?visible.length+' matching subjects · '+visible.filter(r=>r.count>0).length+' with notices. Related subjects are discovery suggestions.':'No matching subjects. Try a broader or different term.';}
 }
 input.addEventListener('input',update);
 const mobile=matchMedia('(max-width:900px)'),panel=input.closest('details');
 const sizePanel=()=>{panel.open=!mobile.matches};
 sizePanel();
 mobile.addEventListener('change',sizePanel);
 update();
}
