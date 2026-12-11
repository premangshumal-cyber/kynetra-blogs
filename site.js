const byId=id=>document.getElementById(id);
const root=document.documentElement;
function applyTheme(value){root.dataset.theme=value;const button=byId('theme');if(button){button.title='Colour theme: '+value;if(document.body.hasAttribute('data-portal'))button.textContent=value==='dark'||(value==='system'&&matchMedia('(prefers-color-scheme:dark)').matches)?'Light mode':'Dark mode'}}
applyTheme(localStorage.getItem('kynetra-theme')||'system');
byId('theme')?.addEventListener('click',()=>{const modes=['system','light','dark'];const value=document.body.hasAttribute('data-portal')?(root.dataset.theme==='dark'||(root.dataset.theme==='system'&&matchMedia('(prefers-color-scheme:dark)').matches)?'light':'dark'):modes[(modes.indexOf(root.dataset.theme)+1)%3];localStorage.setItem('kynetra-theme',value);applyTheme(value)});
const notice=s=>{if(byId('notice'))byId('notice').textContent=s};
byId('print')?.addEventListener('click',()=>window.print());
byId('share')?.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(location.href);notice('Link copied')}catch{notice('Copy the link from the address bar.')}});
if(byId('bookmark')){
 const key='kynetra-bookmark:'+location.pathname,btn=byId('bookmark');
 const update=()=>{btn.textContent=localStorage.getItem(key)?'Remove bookmark':'Bookmark';btn.setAttribute('aria-pressed',String(!!localStorage.getItem(key)))};
 btn.onclick=()=>{if(localStorage.getItem(key))localStorage.removeItem(key);else localStorage.setItem(key,document.title);update()};update();
 const milestone=byId('reading-milestone');let announced=0;
 const progress=()=>{const remaining=document.documentElement.scrollHeight-innerHeight,percent=remaining>0?Math.min(100,100*scrollY/remaining):0;byId('reading').value=percent;const crossed=[25,50,75].filter(v=>v<=percent).pop()||0;if(crossed>announced){announced=crossed;if(milestone)milestone.textContent=crossed+'% of the page read'}};
 addEventListener('scroll',progress,{passive:true});addEventListener('resize',progress,{passive:true});progress();
 for(const img of byId('body').querySelectorAll('img')){img.loading='lazy';img.decoding='async';img.tabIndex=0;img.setAttribute('role','button');const show=()=>{const dialog=document.createElement('dialog'),large=img.cloneNode(),close=document.createElement('button');close.textContent='Close image';close.onclick=()=>dialog.close();large.removeAttribute('role');large.removeAttribute('tabindex');large.loading='eager';const dl=document.createElement('a');dl.textContent='Download image';dl.download='';dl.href=img.currentSrc||img.src;dl.className='image-download';dialog.setAttribute('aria-label','Image preview');dialog.append(close,large,dl);document.body.append(dialog);dialog.onclose=()=>{dialog.remove();img.focus({preventScroll:true})};dialog.showModal()};img.onclick=show;img.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();show()}}}
}

if(document.querySelector('meta[name="kynetra-counts"]')&&navigator.doNotTrack!=='1'&&!navigator.globalPrivacyControl){
 const send=(event,id)=>fetch('/api/management',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'count',event,id})}).catch(()=>{});
 const notice=document.querySelector('[data-notification]');if(notice)send('notification',notice.dataset.notification);
 const story=document.querySelector('[data-story]');if(story)send('view',story.dataset.story);
 const visible=new IntersectionObserver(items=>{for(const item of items)if(item.intersectionRatio>=0.5){send('impression',item.target.dataset.campaign);visible.unobserve(item.target)}},{threshold:0.5});
 for(const slot of document.querySelectorAll('[data-campaign]')){visible.observe(slot);slot.querySelector('a')?.addEventListener('click',()=>send('click',slot.dataset.campaign))}
}

document.getElementById('comment-form')?.addEventListener('submit',async event=>{
 event.preventDefault();const form=event.currentTarget,send=form.querySelector('button'),note=form.querySelector('[role=status]');send.disabled=true;
 try{const data=new FormData(form);const r=await fetch('/api/management',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'comment',id:document.querySelector('[data-story]').dataset.story,name:data.get('name'),message:data.get('message')})});const result=await r.json();if(!r.ok)throw Error(result.error);form.reset();note.textContent='Received for editorial review.'}catch(e){note.textContent=e.message}finally{send.disabled=false}
});

// Subject discovery is handled by the shared subject-finder module.
const saveNotice=byId('save-notice');if(saveNotice){const key='kynetra-notice:'+location.pathname;const refresh=()=>{const saved=!!localStorage.getItem(key);saveNotice.textContent=saved?'Saved':'Save for later';saveNotice.setAttribute('aria-pressed',String(saved))};saveNotice.onclick=()=>{if(localStorage.getItem(key))localStorage.removeItem(key);else localStorage.setItem(key,document.title);refresh()};refresh()}
const enquiry=byId('enquiry');
if(enquiry){
 const submit=enquiry.querySelector('button'),feedback=byId('response');
 submit.disabled=false;
 enquiry.onsubmit=async event=>{
  event.preventDefault();submit.disabled=true;feedback.textContent='Sending…';
  try{
   const r=await fetch('/api/management',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...Object.fromEntries(new FormData(enquiry)),action:'enquiry'})});
   const data=await r.json();
   if(r.ok&&data.ok){enquiry.reset();feedback.textContent='Thank you. Your enquiry is in the Kynetra inbox.'}
   else feedback.textContent=data.error||'Unable to send. Please try again.';
  }catch{feedback.textContent='Unable to confirm delivery. Please check your connection.'}
  finally{submit.disabled=false}
 };
}

for(const button of document.querySelectorAll('button[data-extra]')){
 const chips=byId(button.getAttribute('aria-controls'));
 function expand(open){
  chips.hidden=!open;
  button.setAttribute('aria-expanded',String(open));
  button.textContent=open?'Show fewer':'+'+button.dataset.extra+' more';
 }
 expand(false);
 button.hidden=false;
 button.addEventListener('click',()=>expand(chips.hidden));
}

document.addEventListener('keydown',event=>{
 if(event.key!=='Escape')return;
 const details=document.activeElement?.closest('.notice-action.missing[open]');
 if(details){details.open=false;details.querySelector('summary').focus()}
});


// Public interaction enhancements. Keep ordinary links and forms as the baseline.
const reduceMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const btt=document.createElement('button');
btt.id='back-to-top';btt.type='button';btt.hidden=true;btt.textContent='↑ Top';
btt.setAttribute('aria-label','Back to top');document.body.append(btt);
const quick=byId('sticky-deadline');
const updateScrollControls=()=>{
 btt.hidden=scrollY<400;
 if(quick){const hero=document.querySelector('.hero.slim'),header=document.querySelector('header.site');
  quick.hidden=!hero||hero.getBoundingClientRect().bottom>(header?.getBoundingClientRect().bottom||0);
  document.body.classList.toggle('has-quick-actions',!quick.hidden);
 }
};
let scrollFrame=0;
const scheduleScrollControls=()=>{if(!scrollFrame)scrollFrame=requestAnimationFrame(()=>{scrollFrame=0;updateScrollControls()})};
addEventListener('scroll',scheduleScrollControls,{passive:true});
addEventListener('resize',scheduleScrollControls,{passive:true});updateScrollControls();
btt.addEventListener('click',()=>{
 const main=byId('main');if(main){main.setAttribute('tabindex','-1');main.focus({preventScroll:true})}
 window.scrollTo({top:0,behavior:reduceMotion()?'instant':'smooth'});
});
document.addEventListener('click',event=>{
 if(event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
 const card=event.target.closest('.notice-entry');
 if(!card||event.target.closest('a,button,input,select,textarea,summary,details,label,[contenteditable],[role=button],.notice-actions')||String(window.getSelection()).trim())return;
 const title=card.querySelector('a.t[href]');if(title)location.assign(title.href);
});
