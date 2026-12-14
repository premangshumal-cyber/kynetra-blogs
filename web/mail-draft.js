// Local draft only. The selected mail client remains responsible for sending.
import {address} from '../lib/mail-format.js';
function base64(bytes){
 let value='';
 for(let i=0;i<bytes.length;i+=16383)value+=btoa(String.fromCharCode(...bytes.subarray(i,i+16383)));
 return value;
}
const encode=value=>base64(new TextEncoder().encode(value));
const wrap=s=>s.match(/.{1,76}/g)?.join('\r\n')||'';
function header(value){
 if(/[\x00-\x1f\x7f]/.test(value))throw Error('Invalid email header.');
 const words=[];let chunk='';
 for(const c of value){
  if(new TextEncoder().encode(chunk+c).length>42){words.push(chunk);chunk=''}
  chunk+=c;
 }
 return [...words,chunk].map(s=>'=?UTF-8?B?'+encode(s)+'?=').join('\r\n ');
}
export async function validateFile(file){
 const bytes=new Uint8Array(await file.slice(0,5).arrayBuffer());
 const valid=file.type==='application/pdf'&&String.fromCharCode(...bytes)==='%PDF-'||file.type==='image/jpeg'&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255||file.type==='image/png'&&bytes[0]===137&&String.fromCharCode(...bytes.slice(1,4))==='PNG';
 if(!valid||file.size>5*1024*1024)throw Error('Choose a PDF, JPG or PNG up to 5 MB.');
}
export async function eml({d,html,text},file){
 const alt='alt-'+crypto.randomUUID(),mixed='mixed-'+crypto.randomUUID();
 const lines=['X-Unsent: 1','MIME-Version: 1.0'];
 for(const [name,field] of [['From',d.from],['Reply-To',d.from],['To',d.to],['Cc',d.cc]]){
  if(!field&&name!=='To')continue;
  const values=field.split(',').map(s=>s.trim());
  if(!values.every(address))throw Error('Invalid address.');
  lines.push(name+': '+values.join(',\r\n '));
 }
 if(d.bcc)throw Error('Remove Bcc before exporting and add it privately in your mail app.');
 lines.push('Subject: '+header(d.subject));
 if(file){
  await validateFile(file);
  lines.push('Content-Type: multipart/mixed; boundary="'+mixed+'"','','--'+mixed);
 }
 lines.push('Content-Type: multipart/alternative; boundary="'+alt+'"','');
 for(const [subtype,body] of [['plain',text],['html',html]]){
  lines.push('--'+alt,'Content-Type: text/'+subtype+'; charset=UTF-8','Content-Transfer-Encoding: base64','',wrap(encode(body)));
 }
 lines.push('--'+alt+'--');
 if(file){
  const extension={'image/jpeg':'jpg','image/png':'png','application/pdf':'pdf'}[file.type];
  lines.push('--'+mixed,'Content-Type: '+file.type,'Content-Disposition: attachment; filename="attachment.'+extension+'"','Content-Transfer-Encoding: base64','',wrap(base64(new Uint8Array(await file.arrayBuffer()))),'--'+mixed+'--');
 }
 return lines.join('\r\n')+'\r\n';
}
