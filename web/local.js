let connection;
function open(){
 if(!connection)connection=new Promise((resolve,reject)=>{
  const request=indexedDB.open('kynetra-studio',2);
  request.onupgradeneeded=()=>{for(const name of ['drafts','media','jobs','transfers'])if(!request.result.objectStoreNames.contains(name))request.result.createObjectStore(name)};
  request.onerror=()=>reject(request.error);request.onsuccess=()=>{request.result.onversionchange=()=>{request.result.close();connection=null};resolve(request.result)};
 });
 return connection;
}
async function operation(store,mode,work){
 const db=await open();return new Promise((resolve,reject)=>{
  const tx=db.transaction(store,mode),request=work(tx.objectStore(store));
  const fail=()=>{
   const error=tx.error||request.error;
   if(error?.name==='QuotaExceededError')reject(Error('This device has insufficient space for another local copy. Export your draft and free browser or disk storage before retrying.'));
   else reject(error?.message?error:Error('The device could not save this item. Check free disk space and browser storage permissions.'));
  };
  tx.oncomplete=()=>resolve(request.result);tx.onabort=fail;

 });
}
export const getLocal=(store,key)=>operation(store,'readonly',s=>s.get(key));
export const setLocal=(store,key,value)=>operation(store,'readwrite',s=>s.put(value,key));
export const removeLocal=(store,key)=>operation(store,'readwrite',s=>s.delete(key));
export const localKeys=store=>operation(store,'readonly',s=>s.getAllKeys());

