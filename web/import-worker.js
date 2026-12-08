import {convertDocx} from '../lib/docx.js';
import {setLocal} from './local.js';
self.onmessage=async({data:file})=>{
 try{
  const result=await convertDocx(file,async(id,asset)=>{
   await setLocal('media',id,asset);
   return '/api/media?id='+id;
  },progress=>self.postMessage({progress}));
  self.postMessage({result});
 }catch(e){self.postMessage({error:e.message})}
};

