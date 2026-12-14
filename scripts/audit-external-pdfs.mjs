// Audit reviewed institutional documents independently of local media.
// Read-only checks of explicitly reviewed official public PDF URLs. No private media or credentials.
const entries=[
  [
    "EPIL current",
    "https://epi.gov.in/admin/image/1796213864_07122026_GRADUATE_APPRENTICE_ADVT_DT_07.12.2026.pdf"
  ],
  [
    "EPIL alternative",
    "https://epi.gov.in/admin/image/1796705042_07122026_GRADUATE_APPRENTICE_ADVT_DT_07.12.2026.pdf"
  ],
  [
    "KSCSTE current (two notices)",
    "https://kscste.kerala.gov.in/storage/2026/12/EIACP_Noti_Dec26.pdf"
  ],
  [
    "KSCSTE alternative",
    "https://kscste.kerala.gov.in/storage/2026/12/EIACP_Advt_Eng_Dec26.pdf"
  ],
  [
    "NIT Puducherry regular",
    "https://www.nitpy.ac.in/assets/pdf/phd/JAN2027/NITPY_PHD_BROCHURE_Jan2027_v1.pdf"
  ],
  [
    "NIT Puducherry Visvesvaraya",
    "https://www.nitpy.ac.in/assets/pdf/phd/JAN2027/NITPY_VisvesvarayaPhDScheme_2026-27%28January_Session%29.pdf"
  ],
  [
    "IIT ISM Dhanbad",
    "https://people.iitism.ac.in/~download/projectOpening/uploads/pdfprj/1739/Technical%20Executive%20-%20Mechanical_2026-12-09_18-33-51.pdf"
  ]
];
const allowed=new Set(entries.map(e=>new URL(e[1]).hostname));
async function check(label,initial,range){
 let u=new URL(initial),response;
 for(let n=0;n<4;n++){
  if(u.protocol!=='https:'||u.username||u.password||!allowed.has(u.hostname))throw Error('Redirect outside reviewed hosts');
  response=await fetch(u,{redirect:'manual',signal:AbortSignal.timeout(15000),headers:{Accept:'application/pdf, */*;q=0.5',...(range?{Range:'bytes=0-1023','Accept-Encoding':'identity'}:{})}});
  if([301,302,303,307,308].includes(response.status)){
   const location=response.headers.get('location');await response.body?.cancel();
   if(!location)throw Error('Missing redirect location');
   u=new URL(location,u);continue;
  }
  let signature=false;
  if(response.ok&&response.body){
   const reader=response.body.getReader();let bytes=Buffer.alloc(0);
   try{while(bytes.length<1024){const part=await reader.read();if(part.done)break;bytes=Buffer.concat([bytes,Buffer.from(part.value.subarray(0,1024-bytes.length))]);}
    signature=bytes.subarray(0,1024).includes(Buffer.from('%PDF-'));
   }finally{await reader.cancel();}
  }else await response.body?.cancel();
  return {label,url:initial,status:response.status,signature,range,contentType:response.headers.get('content-type')};
 }
 throw Error('Redirect budget exceeded');
}
for(const [label,url] of entries){
 let found=false;
 for(const range of [true,false]){
  try{const result=await check(label,url,range);console.log('PDF_AUDIT '+JSON.stringify(result));if(result.signature){found=true;break}}
  catch(e){console.log('PDF_AUDIT '+JSON.stringify({label,url,range,error:e.name}));}
 }
 console.log('PDF_RESULT '+JSON.stringify({label,verified:found}));
}

