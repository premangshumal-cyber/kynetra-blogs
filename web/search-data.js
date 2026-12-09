export function csvRows(input){
 const rows=[];let row=[],value='',quoted=false;
   for(let i=0;i<input.length;i++){const ch=input[i];if(quoted){if(ch==='"'&&input[i+1]==='"'){value+='"';i++}else if(ch==='"')quoted=false;else value+=ch}else if(ch==='"')quoted=true;else if(ch===','){row.push(value);value=''}else if(ch==='\r'||ch==='\n'){if(ch==='\r'&&input[i+1]==='\n')i++;row.push(value);if(row.some(Boolean))rows.push(row);row=[];value=''}else value+=ch}if(value||row.length){row.push(value);rows.push(row)}if(quoted)throw Error('CSV contains an unclosed quote.');
 return rows;
}
// Search Console Performance exports stay in the open browser tab.
export function searchData(text){
 const rows=csvRows(text),headers=(rows.shift()||[]).map(x=>x.trim().toLowerCase());
 const key=headers.findIndex(x=>['date','top queries','top pages','query','page','queries','pages'].includes(x));
 const clicks=headers.indexOf('clicks'),impressions=headers.indexOf('impressions'),position=headers.indexOf('position');
 if(Math.min(key,clicks,impressions)<0||!rows.length)throw Error('Choose a non-empty English Search Console Performance CSV for queries, pages or dates.');
 const count=v=>{if(!/^\d+$/.test(String(v).trim()))throw Error('Check the clicks and impressions columns.');return Number(v)};
 let total=0,views=0,rank=0,weight=0;
 const items=rows.map(r=>{
  const c=count(r[clicks]),i=count(r[impressions]),p=Number(r[position]);
  if(!r[key]||c>i)throw Error('A result row is incomplete or inconsistent.');
  total+=c;views+=i;
  if(Number.isFinite(p)&&p>0){rank+=p*i;weight+=i}
  return {label:r[key],clicks:c,impressions:i,position:p>0?p:null};
 });
 return {name:headers[key],total,views,position:weight===views&&weight?(rank/weight).toFixed(1):'—',ctr:views?(100*total/views).toFixed(2)+'%':'—',items:items.sort((a,b)=>b.clicks-a.clicks||b.impressions-a.impressions)};
}
