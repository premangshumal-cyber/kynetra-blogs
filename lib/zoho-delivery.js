// No browser tokens, implicit enablement, alternate origins or transport retries.
import {address,formatMail,requiresReview} from './mail-format.js';
import {problem} from './repository.js';
import {createHash,randomUUID} from 'node:crypto';

export function deliveryConfig(env=process.env){
 const {KYNETRA_ZOHO_CLIENT_ID:client_id,KYNETRA_ZOHO_CLIENT_SECRET:client_secret,
  KYNETRA_ZOHO_REFRESH_TOKEN:refresh_token,KYNETRA_ZOHO_ACCOUNT_ID:account,
  KYNETRA_VERIFIED_SENDERS:sender,KYNETRA_ZOHO_MODE:mode,VERCEL_ENV:stage}=env;
 if(!((mode==='live'&&stage==='production')||(mode==='self-test'&&stage==='preview')))return null;
 if(!address(sender)||!/@kynetra\.in$/i.test(sender)||!/^\d{5,25}$/.test(account||'')||![client_id,client_secret,refresh_token].every(Boolean))return null;
 return {sender,account,mode,client_id,client_secret,refresh_token};
}

export async function submitZoho(config,mail,request=fetch){
 const {sender,account,client_id,client_secret,refresh_token}=config;
 const post=(url,headers,body)=>request(url,{headers,body,method:'POST',redirect:'error',signal:AbortSignal.timeout(7500)});
 let started=false;
 try{
  const token=await post('https://accounts.zoho.in/oauth/v2/token',{'Content-Type':'application/x-www-form-urlencoded'},
   new URLSearchParams({client_id,client_secret,refresh_token,grant_type:'refresh_token'}));
  if(!token.ok)return {state:'failed'};
  const {access_token}=await token.json();
  if(typeof access_token!=='string'||!access_token)return {state:'failed'};
  started=true;
  const r=await post('https://mail.zoho.in/api/accounts/'+account+'/messages',
   {'Content-Type':'application/json',Authorization:'Zoho-oauthtoken '+access_token},
   JSON.stringify({fromAddress:sender,toAddress:mail.to,subject:mail.subject,mailFormat:'html',encoding:'UTF-8',content:mail.html}));
  if([400,401,403,404,413,422,429].includes(r.status))return {state:'failed'};
  if(!r.ok)return {state:'unknown'};
  const result=await r.json(),providerId=result?.data?.messageId;
  if(result?.status?.code!==200||!(typeof providerId==='string'||Number.isSafeInteger(providerId))||!String(providerId).trim())return {state:'unknown'};
  return {state:'submitted',providerId:String(providerId).slice(0,200)};
 }catch{return {state:started?'unknown':'failed'}}
}

const conflict=()=>{throw problem(409,'Check Sent and refresh this conversation before another attempt.')};
const save=(q,id,desk,resolved)=>q("UPDATE enquiries SET document=jsonb_set(document,'{desk}',$2::text::jsonb),resolved=$3 WHERE id=$1",[id,JSON.stringify(desk),resolved]);
const locked=async(q,id)=>(await q('SELECT id,created_at,document,resolved FROM enquiries WHERE id=$1 FOR UPDATE',[id])).rows[0];
export async function sendReply(db,b,user,key,reference,config=deliveryConfig(),submit=submitZoho){
 if(!config)throw problem(403,'Direct sending is unavailable. Use the manual Zoho handoff.');
 if(!Number.isSafeInteger(b.revision)||b.revision<1||typeof b.resolve!=='boolean')conflict();
 const actor=user.username||'Administrator',attempt=randomUUID();
 // Commit the reservation before any network request. A process crash leaves a
 // visible pending attempt. Never infer success from a timeout or retry it.
 const mail=await db.transaction(async q=>{
  const row=await locked(q,b.id);
  const desk=row?.document.desk||{};
  if(!row||row.resolved||['Spam','Trash'].includes(desk.status)||(desk.version||0)!==b.version||desk.pendingMail)conflict();
  const draft=(await q('SELECT payload FROM studio_mail WHERE key=$1 AND revision=$2 FOR UPDATE',[key,b.revision])).rows[0]?.payload;
  if(!draft||draft.cc||draft.bcc||draft.hasFile||draft.from!==config.sender||draft.to!==row.document.email||!address(draft.to)||
    config.mode==='self-test'&&draft.to!==config.sender||draft.ref!==reference(row)||
    ![draft.subject,draft.body,draft.greeting,draft.signature].every(x=>typeof x==='string'&&x.trim())||
    draft.subject.length>360||/[\x00-\x1f\x7f]/.test(draft.subject)||!draft.subject.startsWith('Re: ')||
    (draft.correction||requiresReview({id:draft.template}))&&b.reviewed!==true)
    throw problem(400,'Check sender, original recipient, subject and response. Use Zoho for attachments or additional recipients.');
  const formatted=formatMail(draft);
  if(/[{}]{2}/.test(formatted.text+draft.subject))throw problem(400,'Replace every placeholder first.');
  const digest=createHash('sha256').update(JSON.stringify([draft.to,draft.subject,formatted.text])).digest('hex');
  if(desk.history?.some(x=>x.digest===digest&&x.state==='submitted'))conflict();
  const limit=await q(`INSERT INTO studio_mail(key,payload) VALUES('send-limit', 'null'::jsonb)
    ON CONFLICT(key) DO UPDATE SET revision=CASE WHEN studio_mail.changed_at<=now()-interval '1 hour' THEN 1 ELSE studio_mail.revision+1 END,
    changed_at=CASE WHEN studio_mail.changed_at<=now()-interval '1 hour' THEN now() ELSE studio_mail.changed_at END
    WHERE studio_mail.revision<10 OR studio_mail.changed_at<=now()-interval '1 hour' RETURNING revision`);
  if(!limit.rows.length)throw problem(429,'Studio sending limit reached. Check Sent before retrying later.');
  desk.version=b.version+1;desk.pendingMail=attempt;
  desk.history=[...(desk.history||[]),{type:'provider',state:'sending',actor,attempt,digest,at:new Date().toISOString(),to:draft.to,text:draft.subject}];
  await save(q,b.id,desk,false);
  return {...formatted,to:draft.to,subject:draft.subject};
 });
 const result=await submit(config,mail);
 return db.transaction(async q=>{
  const row=await locked(q,b.id),desk=row?.document.desk;
  if(desk?.pendingMail!==attempt)conflict();
  const event=desk.history.find(x=>x.attempt===attempt);
  Object.assign(event,result,{updatedAt:new Date().toISOString()});
  if(result.state!=='unknown')delete desk.pendingMail;
  if(result.state==='submitted'){
   event.text+='\n'+mail.text;
   desk.firstReply??=event.updatedAt;
   desk.status=b.resolve?'Resolved':'Awaiting user response';
   await q("UPDATE studio_mail SET payload='null'::jsonb,revision=revision+1,changed_at=now() WHERE key=$1 AND revision=$2",[key,b.revision]);
  }
  desk.version++;
  await save(q,b.id,desk,desk.status==='Resolved');
  return {state:result.state};
 });
}
