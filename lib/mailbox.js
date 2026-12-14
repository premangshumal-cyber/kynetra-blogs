import {deliveryConfig,sendReply} from './zoho-delivery.js';
import {problem} from './repository.js';
import {address,states,categories} from './mail-format.js';
import {noticePath} from './academic.js';
import {topics} from './editorial.js';
const bad=()=>{throw problem(400,'Check the selected enquiries and values.')};
const conflict=()=>{throw problem(409,'Another session changed this item. Refresh before trying again.')};
const uuid=id=>typeof id==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id);
const ref=r=>'KYN-'+new Date(new Date(r.created_at).getTime()+19800000).getUTCFullYear()+'-'+r.id.replaceAll('-','').toUpperCase();
const status="CASE WHEN resolved THEN 'Resolved' ELSE coalesce(document->'desk'->>'status','Unread') END";
const topic="coalesce(document->'desk'->>'category',document->>'topic')";
const dates="(created_at AT TIME ZONE 'Asia/Kolkata')::date";
const today="(now() AT TIME ZONE 'Asia/Kolkata')::date";
const checked=s=>typeof s==='string'&&s.length<=20000&&!s.includes('\0');
const draftKey=(user,id)=>'draft/'+(user.id||'admin')+'/'+id;
async function store(b,db,user){
 const prefs=b.action==='mailSettings';
 if(!prefs&&!uuid(b.id))bad();
 const key=prefs?'settings':draftKey(user,b.id);
 if(!Object.hasOwn(b,'value')){
  const r=await db.query('SELECT revision,payload,changed_at FROM studio_mail WHERE key=$1',[key]);
  return r.rows[0]||{revision:0,payload:null};
 }
 const value=b.value;
 if(value===undefined||!Number.isInteger(b.revision)||b.revision<0||JSON.stringify(value).length>(prefs?180000:32000))bad();
 if(prefs){
  if(!value?.suggestions||typeof value.suggestions!=='object'||!Array.isArray(value?.templates)||value.templates.length>100||!value.templates.every(t=>[t.id,t.name,t.body,t.team].every(checked)&&/^[\w-]{1,60}$/.test(t.id))||!checked(value.signature)||!checked(value.footer))bad();
 }else if(value!==null&&(!checked(value?.body)||!checked(value.subject)))bad();
 return db.transaction(async q=>{
  const args=[key,JSON.stringify(value),b.revision];
  const saved=b.revision?await q('UPDATE studio_mail SET revision=revision+1,payload=$2::text::jsonb,changed_at=now() WHERE key=$1 AND revision=$3 RETURNING revision,changed_at',args):
   await q('INSERT INTO studio_mail(key,payload) VALUES($1,$2::text::jsonb) ON CONFLICT DO NOTHING RETURNING revision,changed_at',args.slice(0,2));
  if(!saved.rows.length)conflict();
  if(prefs)await q('INSERT INTO studio_mail(key,payload) VALUES($1,$2::text::jsonb)',[key+'/'+saved.rows[0].revision,JSON.stringify({value,actor:user.username||'Administrator'})]);
  return saved.rows[0];
 });
}
export async function mailbox(b,db,user){
 const actor=user.username||'Administrator';
 if(['mailSettings','mailDraft'].includes(b.action))return store(b,db,user);
 if(b.action==='mailSend'){
  if(!uuid(b.id))bad();
  return sendReply(db,b,user,draftKey(user,b.id),ref);
 }
 if(b.action==='mailThread'){
  if(!uuid(b.id))bad();
  const row=(await db.query('SELECT * FROM enquiries WHERE id=$1',[b.id])).rows[0];
  if(!row)throw problem(404,'Enquiry unavailable.');
  let notice;
  if(row.document.url){
   let link;
   try{link=new URL(row.document.url)}catch{}
   if(link?.origin==='https://kynetra.in'&&/^\/(notice|notification)\//.test(link.pathname)){
    const id=link.pathname.replace(/\/$/,'').slice(-36);
    if(uuid(id)){
     const data=(await db.query("SELECT id,title,source_url FROM opportunities WHERE id=$1 AND state IN ('published','archived') AND publish_at<=now()",[id])).rows[0];
     if(data)notice={title:data.title,url:'https://kynetra.in'+noticePath(data),official:data.source_url};
    }
   }
  }
  return {...row,ref:ref(row),actor,notice};
 }
 if(b.action==='mailChange'){
  if(!Array.isArray(b.items)||!b.items.length||b.items.length>25||!b.items.every(x=>uuid(x.id)&&Number.isInteger(x.version)))bad();
  return db.transaction(async q=>{
   for(const {id,version} of [...b.items].sort((a,c)=>a.id.localeCompare(c.id))){
    const row=(await q('SELECT document,resolved FROM enquiries WHERE id=$1 FOR UPDATE',[id])).rows[0];
    if(!row)bad();
    const d=row.document.desk||{},prev=row.resolved?'Resolved':d.status||'Unread';
    if((d.version||0)!==version)conflict();
    const v=b.value;
    let event={actor,at:new Date().toISOString(),type:b.kind};
    if(d.pendingMail){
     const pending=d.history.find(x=>x.attempt===d.pendingMail);
     if(b.kind!=='reconcile'||b.items.length!==1||!(pending?.state==='unknown'||pending?.state==='sending'&&Date.now()-Date.parse(pending.at)>900000)||v!==d.pendingMail)conflict();
     pending.state='reviewed';delete d.pendingMail;
     event.text='Administrator checked Zoho and cleared the uncertain submission. Delivery unverified.';
    }else if(b.kind==='status'&&states.includes(v)){d.status=v;event.text=prev+' → '+v}
    else if(b.kind==='category'&&[...topics,...categories].includes(v)){d.category=v;event.text='Category · '+v}
    else if(b.kind==='important'&&typeof v==='boolean'){d.important=v;event.text=v?'Marked important':'Removed importance'}
    else if(b.kind==='note'&&checked(v)&&v.trim()&&v.length<=4000&&b.items.length===1)event.text=v.trim();
    else if(b.kind==='manual'&&b.items.length===1&&address(v?.to)&&checked(v.text)&&v.text.trim()&&checked(v.subject)&&!/[\r\n]/.test(v.subject)&&!/[{}]{2}/.test(v.text+v.subject)){
     if(!Number.isSafeInteger(v.draftRevision)||v.draftRevision<1||typeof v.resolve!=='boolean'||(v.resolve&&v.to!==row.document.email))bad();
     // Consume exactly one saved draft in this transaction. Keep a revision tombstone
     // so that a stale tab cannot recreate the reply after it has been recorded.
     const consumed=await q(`UPDATE studio_mail SET payload='null'::jsonb,revision=revision+1,changed_at=now()
      WHERE key=$1 AND revision=$2 AND payload->>'to'=$3 AND payload->>'subject'=$4 RETURNING revision`,
      [draftKey(user,id),v.draftRevision,v.to,v.subject]);
     if(!consumed.rows.length)conflict();
     event.draftRevision=v.draftRevision;
     event.text=v.subject+'\n'+v.text;event.to=v.to;event.reviewed=true;
     if(v.to===row.document.email){d.firstReply??=event.at;d.status=v.resolve?'Resolved':'Replied'}
    }else bad();
    d.status??=prev;d.version=version+1;d.history=[...(d.history||[]),event];
    await q("UPDATE enquiries SET document=jsonb_set(document,'{desk}',$2::text::jsonb),resolved=$3 WHERE id=$1",[id,JSON.stringify(d),d.status==='Resolved']);
   }
   return {ok:true};
  });
 }
 const args=[],parts=[],bind=x=>{args.push(x);return '$'+args.length};
 if(states.includes(b.status))parts.push(status+'='+bind(b.status));
 else if(b.status!=='All')parts.push(status+" NOT IN ('Resolved','Spam','Trash')");
 if(b.category)parts.push(topic+'='+bind(String(b.category).slice(0,100)));
 if(b.important)parts.push("document->'desk'->>'important'='true'");
 if(b.date)parts.push(dates+'='+bind(b.date)+'::date');
 if(b.search){
  const p=bind(String(b.search).toLowerCase().slice(0,200));
  parts.push("strpos(lower(concat_ws(' ',document->>'name',document->>'email',document->>'subject',document->>'message',id::text)),"+p+")>0");
 }
 const order=b.oldest?'ASC':'DESC',offset=Math.min(100000,Math.max(0,parseInt(b.offset)||0));
 const rows=(await db.query(`SELECT id,created_at,document->>'name' AS name,document->>'subject' AS subject,left(document->>'message',110) AS preview,
 ${status} AS status,${topic} AS category,document->'desk'->>'important'='true' AS important,coalesce((document->'desk'->>'version')::int,0) AS version
 FROM enquiries ${parts.length?'WHERE '+parts.join(' AND '):''} ORDER BY created_at ${order},id LIMIT 26 OFFSET ${offset}`,args)).rows;
 const result={rows:rows.slice(0,25),more:rows.length>25};
 if(b.stats){
  result.stats=(await db.query(`SELECT ${topic} AS category,count(*)::int AS total,count(*) FILTER(WHERE ${status}='Unread')::int AS unread,
   count(*) FILTER(WHERE ${status}='Resolved')::int AS resolved,count(*) FILTER(WHERE ${status}='Awaiting reply')::int AS waiting,
   count(*) FILTER(WHERE ${dates}=${today})::int AS today,count(*) FILTER(WHERE ${dates}>=date_trunc('month',${today}))::int AS month,
   count(document->'desk'->>'firstReply')::int AS replies,sum(extract(epoch from ((document->'desk'->>'firstReply')::timestamptz-created_at)))::float AS elapsed
   FROM enquiries GROUP BY 1 ORDER BY 2 DESC`)).rows;
  result.deliveryMode=deliveryConfig()?.mode||null;
  result.senders=(process.env.KYNETRA_VERIFIED_SENDERS||'').split(',').map(s=>s.trim()).filter(s=>address(s)&&/@kynetra\.in$/i.test(s));
 }
 return result;
}
