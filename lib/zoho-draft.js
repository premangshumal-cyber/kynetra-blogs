import {enquiryReply,sender,validEnquiryId} from './enquiry-reply.js';
import {problem} from './repository.js';

export const zohoInbox='https://mail.zoho.in/zm/';
export function draftConfig(env=process.env){
 const {KYNETRA_ZOHO_DRAFTS:enabled,KYNETRA_ZOHO_CLIENT_ID:client_id,KYNETRA_ZOHO_CLIENT_SECRET:client_secret,
  KYNETRA_ZOHO_REFRESH_TOKEN:refresh_token,KYNETRA_ZOHO_ACCOUNT_ID:account}=env;
 // Opt in separately; existing optional send configuration never activates drafts.
 return enabled==='1'&&client_id&&client_secret&&refresh_token&&/^\d{1,25}$/.test(account||'')?{client_id,client_secret,refresh_token,account}:null;
}
export async function saveZohoDraft(config,mail,request=fetch){
 const failed=()=>problem(502,'Zoho could not confirm the draft. Check Drafts before trying again; no email was sent by Studio.');
 const tokenResponse=await request('https://accounts.zoho.in/oauth/v2/token',{
  method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),headers:{'Content-Type':'application/x-www-form-urlencoded'},
  body:new URLSearchParams({grant_type:'refresh_token',client_id:config.client_id,client_secret:config.client_secret,refresh_token:config.refresh_token})
 }).catch(()=>{throw failed()});
 const token=await tokenResponse.json().catch(()=>null);
 if(!tokenResponse.ok||typeof token?.access_token!=='string')throw failed();
 // Mode is fixed. There is intentionally no code path that sends mail.
 const response=await request('https://mail.zoho.in/api/accounts/'+config.account+'/messages',{
  method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),
  headers:{'Content-Type':'application/json',Accept:'application/json',Authorization:'Zoho-oauthtoken '+token.access_token},
  body:JSON.stringify({mode:'draft',fromAddress:sender,toAddress:mail.to,subject:mail.subject,mailFormat:'html',encoding:'UTF-8',content:mail.html,askReceipt:'no'})
 }).catch(()=>{throw failed()});
 const data=await response.json().catch(()=>null);
 if(!response.ok||String(data?.status?.code)!=='200')throw failed();
 return {created:true,url:zohoInbox};
}
export async function makeEnquiryDraft(b,q,config=draftConfig(),submit=saveZohoDraft){
 if(!config)throw problem(503,'HTML drafts are not connected. Use the Desktop text reply instead.');
 if(!validEnquiryId(b.id))throw problem(400,'Choose an enquiry.');
 const {rows:[enquiry]}=await q('SELECT document FROM enquiries WHERE id=$1',[b.id]);
 if(!enquiry)throw problem(404,'Enquiry not found.');
 let mail;try{mail=enquiryReply(b.id,enquiry.document)}catch{throw problem(400,'Invalid recipient in the original enquiry.')}
 // Prevent accidental bursts. No contact record is modified.
 const {rows:[limit]}=await q("INSERT INTO login_attempts(bucket,began,count) VALUES($1,now(),1) ON CONFLICT(bucket) DO UPDATE SET count=CASE WHEN login_attempts.began<now()-interval '1 hour' THEN 1 ELSE login_attempts.count+1 END,began=CASE WHEN login_attempts.began<now()-interval '1 hour' THEN now() ELSE login_attempts.began END RETURNING count",['zoho-draft-studio']);
 if(!limit||limit.count>20)throw problem(429,'Draft limit reached. Use the Desktop text reply or wait an hour.');
 return submit(config,mail);
}
