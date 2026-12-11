// Some asset hosts ignore a single-range request. Slice the stream with bounded memory.
function rangeFor(value,size){
 const m=/^bytes=(\d*)-(\d*)$/.exec(value||'');
 if(!m||(!m[1]&&!m[2]))return null;
 const start=m[1]?Number(m[1]):Math.max(0,size-Number(m[2]));
 const end=m[1]&&m[2]?Math.min(size-1,Number(m[2])):size-1;
 if(!Number.isSafeInteger(start)||start<0||start>end||start>=size)return false;
 return {start,end};
}
function sliceStream(body,start,end){
 const reader=body.getReader();let offset=0;
 return new ReadableStream({
  async pull(c){
   while(offset<=end){
    const {value,done}=await reader.read();
    if(done){c.error(new Error('Truncated asset'));return}
    const next=offset+value.length;
    if(next>start){c.enqueue(value.subarray(Math.max(0,start-offset),Math.min(value.length,end+1-offset)));offset=next;break}
    offset=next;
   }
   if(offset>end){c.close();await reader.cancel()}
  },
  cancel(reason){return reader.cancel(reason)}
 });
}
export async function serveMedia(req,assets,url){
 const source=await assets.fetch(new Request(url,req));
 if(source.status!==200)return source;
 const headers=new Headers(source.headers);headers.set('Accept-Ranges','bytes');
 const total=headers.get('Content-Length'),match=req.headers.get('If-Range');
 const allowsRange=!match||match===headers.get('ETag')||match===headers.get('Last-Modified');
 const range=req.method==='GET'&&allowsRange&&total&&/^\d+$/.test(total)&&!headers.has('Content-Encoding')?rangeFor(req.headers.get('Range'),Number(total)):null;
 if(range===false){await source.body?.cancel();headers.set('Content-Range','bytes */'+total);headers.set('Content-Length','0');return new Response(null,{status:416,headers})}
 if(range){headers.set('Content-Range','bytes '+range.start+'-'+range.end+'/'+total);headers.set('Content-Length',String(range.end-range.start+1));return new Response(sliceStream(source.body,range.start,range.end),{status:206,headers})}
 return new Response(source.body,{headers});
}
