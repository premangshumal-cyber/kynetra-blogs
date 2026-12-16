export function searchManagement(request,guard){
 const get=id=>document.getElementById(id);
 const output=get('search-health'),toggle=get('search-toggle');
 let enabled=false;
 for(const button of document.querySelectorAll('[data-index-action]')){
  button.onclick=guard(async()=>{
   const operation=button.dataset.indexAction;
   button.disabled=true;
   try{
    const {status:s,topics,issues}=await request('discovery',{operation,id:get('search-id').value.trim(),enabled:!enabled});
    enabled=s.enabled;toggle.disabled=false;toggle.textContent=enabled?'Disable discovery':'Enable discovery';
    const date=d=>d?new Date(d).toLocaleString():'None recorded';
    const lines=[
     (enabled?'Enabled':'Disabled')+' · '+s.model+' · '+s.topics+' cached topics',
     s.indexed+' of '+s.searchable+' notices indexed · '+s.chunks+' passages',
     s.complete+' of '+s.pdf+' PDF references fully indexed'+(s.pdf?' ('+Math.round(100*s.complete/s.pdf)+'%)':''),
     s.missing+' PDFs without searchable pages · '+s.ready+' successful jobs',
     s.stale?s.stale+' interrupted jobs awaiting recovery':'No expired worker leases',
     s.refresh_due+' PDF refreshes due · '+s.seconds_left+' of 240 worker seconds available today (UTC)',
     s.reserved?'Worker time reserved · refresh status later':s.seconds_left<40?'Daily limit reached · wait for the next UTC day':'Each batch can process up to ten due notices',
     s.pending+' pending · '+s.running+' running · '+s.partial+' incomplete · '+s.failed+' failed jobs',
     'Last attempt '+date(s.attempted)+' · last index update '+date(s.indexed_at),
     'Local model · processing uses hosting and database allowances',
     s.reader?'Topic search permitted · keyword fallback available':'Keyword search only',
     'Top recognised topics over 30 days · searches / zero results',
     ...(topics.length?topics.map(t=>t.topic+' · '+t.searches+' / '+t.empty):['No counts recorded']),
     ...issues.map(i=>i.title+' · '+i.error+' · '+i.id)
    ];
    output.replaceChildren(...lines.map(text=>{const p=document.createElement('p');p.textContent=text;return p}));
   }finally{button.disabled=false}
  });
 }
}
