const byId=id=>document.getElementById(id);
const root=document.documentElement;
for(const link of document.querySelectorAll('link[data-kynetra-deferred]'))link.media='all';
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

function initializeExtraChips(scope=document){
 for(const button of scope.querySelectorAll('button[data-extra]')){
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
}
initializeExtraChips();

document.addEventListener('keydown',event=>{
 if(event.key!=='Escape')return;
 const details=document.activeElement?.closest('.notice-action.missing[open]');
 if(details){details.open=false;details.querySelector('summary').focus()}
});


// Public interaction enhancements. Keep ordinary links and forms as the baseline.
const reduceMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const quick=byId('sticky-deadline');
if(quick){
 const updateDeadline=()=>{
  const hero=document.querySelector('.hero.slim'),header=document.querySelector('header.site');
  quick.hidden=!hero||hero.getBoundingClientRect().bottom>(header?.getBoundingClientRect().bottom||0);
  document.body.classList.toggle('has-quick-actions',!quick.hidden);
 };
 let scrollFrame=0;
 const scheduleDeadline=()=>{if(!scrollFrame)scrollFrame=requestAnimationFrame(()=>{scrollFrame=0;updateDeadline()})};
 addEventListener('scroll',scheduleDeadline,{passive:true});
 addEventListener('resize',scheduleDeadline,{passive:true});
 updateDeadline();
}
document.addEventListener('click',event=>{
 if(event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
 const card=event.target.closest('.notice-entry');
 if(!card||event.target.closest('a,button,input,select,textarea,summary,details,label,[contenteditable],[role=button],.notice-actions')||String(window.getSelection()).trim())return;
 const title=card.querySelector('a.t[href]');if(title)location.assign(title.href);
});

// Progressive SSR search: replace complete listing content when no new module
// or advertisement observer is required. Complex destinations retain ordinary GET.
const listRoute=path=>path.replace(/\/$/,'');
// Delegate because enhanced navigation replaces the search form.
document.documentElement.classList.add('example-controls');
const queryField='form.search input[name=q]';
function closeExamples(){
 document.querySelectorAll('.discovery-examples[data-open]').forEach(panel=>panel.removeAttribute('data-open'));
}
function openExamples(input){
 const panel=input.closest('.searchbar')?.nextElementSibling;
 if(!panel?.matches('.discovery-examples'))return;
 closeExamples();
 panel.setAttribute('data-open','');
}
document.addEventListener('focusin',({target})=>{
 if(target.matches(queryField))openExamples(target);
 else if(!target.closest('.searchbar,.discovery-examples'))closeExamples();
});
document.addEventListener('click',({target})=>{
 if(target.matches(queryField))openExamples(target);
 else if(!target.closest('.discovery-examples'))closeExamples();
});
document.addEventListener('input',({target})=>{
 if(target.matches(queryField))closeExamples();
});
document.addEventListener('keydown',event=>{
 if(event.key!=='Escape')return;
 const panel=document.querySelector('.discovery-examples[data-open]');
 if(!panel)return;
 event.preventDefault();
 if(panel.contains(event.target))panel.previousElementSibling.querySelector(queryField)?.focus();
 closeExamples();
});
document.addEventListener('submit',event=>{
 if(event.target.matches('form.search'))closeExamples();
},true);
// Links still work without JS. Use the live controls if a visitor changed filters.
document.addEventListener('click',event=>{
 const link=event.target.closest?.('a[data-example]');
 if(!link||event.defaultPrevented||event.button||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
 const form=link.closest('.discovery-examples')?.previousElementSibling?.querySelector('form.search');
 if(!form||!form.requestSubmit)return;
 event.preventDefault();
 if(searchPending||form.hasAttribute('aria-busy'))return;
 form.elements.q.value=link.textContent;
 form.requestSubmit();
});
let searchPending=false,enhancedNavigation=false;
document.addEventListener('submit',async event=>{
 const form=event.target;
 if(!(form instanceof HTMLFormElement)||!form.matches('form.search[role="search"]')||event.defaultPrevented)return;
 if(!document.body.hasAttribute('data-portal')||!document.querySelector('main#main .list')||document.querySelector('[data-campaign]'))return;
 const target=new URL(form.action,location.href);
 if(target.origin!==location.origin||!['/notifications','/archive'].includes(listRoute(target.pathname)))return;
 target.search=new URLSearchParams(new FormData(form)).toString();
 if(['phd','project'].includes(target.searchParams.get('kind')))return;
 if(searchPending){event.preventDefault();return}
 event.preventDefault();searchPending=true;
 const button=form.querySelector('button[type="submit"],button:not([type])'),oldLabel=button?.textContent;
 if(button){button.textContent='Searching…';button.disabled=true}
 form.setAttribute('aria-busy','true');
 const abort=new AbortController(),timeout=setTimeout(()=>abort.abort(),10000);
 try{
  const response=await fetch(target,{signal:abort.signal,headers:{Accept:'text/html'},credentials:'same-origin'});
  if(!response.ok||!response.headers.get('content-type')?.includes('text/html'))throw Error('Expected listing HTML');
  const finalUrl=new URL(response.url);
  if(finalUrl.origin!==location.origin||listRoute(finalUrl.pathname)!==listRoute(target.pathname))throw Error('Different destination');
  const doc=new DOMParser().parseFromString(await response.text(),'text/html'),next=doc.querySelector('main#main'),main=byId('main');
  if(!main||!next||!next.querySelector('.list')||doc.querySelector('#subject-filter,[data-campaign]'))throw Error('Requires full page navigation');
  const headSelectors=['link[rel="canonical"]','meta[name="description"]','meta[name="robots"]','meta[name^="twitter:"]','meta[property^="og:"]','script[type="application/ld+json"]'];
  history.pushState({kynetraSearch:true},'',target.href);enhancedNavigation=true;
  for(const selector of headSelectors){for(const node of document.head.querySelectorAll(selector))node.remove();for(const node of doc.head.querySelectorAll(selector))document.head.append(document.importNode(node,true))}
  document.title=doc.title;main.replaceChildren(...Array.from(next.childNodes,node=>document.importNode(node,true)));
  initializeExtraChips(main);
  document.dispatchEvent(new Event('kynetra:listing'));
  const heading=main.querySelector('.sechead h2');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});heading.scrollIntoView({block:'start',behavior:reduceMotion()?'instant':'smooth'})}
 }catch{location.assign(target.href)}
 finally{clearTimeout(timeout);searchPending=false;form.removeAttribute('aria-busy');if(button){button.textContent=oldLabel;button.disabled=false}}
});
addEventListener('popstate',()=>{if(enhancedNavigation)location.reload()});

// Reuse the existing root worker rather than registering a competing one.
if('serviceWorker' in navigator&&(location.protocol==='https:'||['localhost','127.0.0.1'].includes(location.hostname))&&document.body.hasAttribute('data-portal')){
 navigator.serviceWorker.register('/studio-sw.js').catch(()=>{});
}

// Load the phone interface only for a narrow public viewport. Desktop Site
// uses the wider layout viewport, even on devices with a touch screen.
if (document.body.hasAttribute('data-portal') && typeof HTMLDialogElement !== 'undefined') {
 const narrow = matchMedia('screen and (max-width: 767px)');
 let cleanup, revision = 0;
 async function syncMobile() {
  const current = ++revision;
  cleanup?.();
  cleanup = undefined;
  if (!narrow.matches) return;
  document.body.removeAttribute('data-mobile-failed');
  try {
   const {mount} = await import('/mobile-portal.js');
   if (current === revision && narrow.matches) cleanup = mount();
  } catch {
   // The server-rendered layout remains usable offline or after a failed download.
   if (current === revision) document.body.setAttribute("data-mobile-failed","");
  }
 }
 narrow.addEventListener('change', syncMobile);
 document.addEventListener('kynetra:listing', syncMobile);
 syncMobile();
}
