// Scope optional Cloudflare Access credentials to a specific integration preview.
// Never pass these headers to the Cloudflare management API, Studio or a redirect.
export function stagingRead(origin,env=process.env,request=fetch){
 const target=new URL(origin);
 const id=env.KYNETRA_PAGES_ACCESS_ID,secret=env.KYNETRA_PAGES_ACCESS_SECRET;
 if(Boolean(id)!==Boolean(secret))throw Error('Incomplete preview Access configuration');
 if(target.protocol!=='https:'||target.port||target.username||target.password||target.pathname!=='/'||target.search||target.hash||
    !/^(?:integration-infra-experience|[a-f0-9]{8})\.kynetra-infra-staging\.pages\.dev$/.test(target.hostname))
  throw Error('Unexpected integration preview');
 let checked;
 async function requireAccess(){
  const res=await request(new URL('/_release.json',target),{redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(15000)});
  await res.body?.cancel();
  const location=new URL(res.headers.get('location')||'/',target);
  if(res.status!==302||location.protocol!=='https:'||!location.hostname.endsWith('.cloudflareaccess.com')||
     !location.pathname.startsWith('/cdn-cgi/access/login/'))throw Error('Preview Access login is not enforced');
 }
 return async(input,options={})=>{
  const url=new URL(input);
  if(url.origin!==target.origin||url.username||url.password||!['GET','HEAD'].includes(options.method??'GET')||
     !['manual','error'].includes(options.redirect))throw Error('Unsafe preview read');
  const headers=new Headers(options.headers);
  if(id){
   checked??=requireAccess();
   await checked;
   headers.set('CF-Access-Client-Id',id);
   headers.set('CF-Access-Client-Secret',secret);
  }
  return request(url,{...options,headers});
 };
}

export async function readCurrentReceipt(origin,read){
 const response=await read(new URL('/_release.json',origin),{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});
 // This integration branch already has a verified release. An unavailable prior
 // receipt is not evidence of changed content and must never authorise an upload.
 if(response.status!==200){await response.body?.cancel();throw Error('Staging receipt unavailable')}
 const current=await response.json();
 if(current?.audience!=='staging'||current.sealVersion!==1||
    ![current.revision,current.publicIdSha256].every(value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value))||
    ![current.files,current.notices,current.media].every(value=>Number.isSafeInteger(value)&&value>=0)||
    current.files<current.notices+current.media+1)
  throw Error('Invalid staging receipt');
 return current;
}
