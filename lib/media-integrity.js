import {createHash} from 'node:crypto';
export async function verifyStream(stream,id,max){
 const expected=id.split('.')[0],ext=id.split('.').at(-1),hash=createHash('sha256');
 let size=0,first=Buffer.alloc(0);
 for await(const chunk of stream){
  const bytes=Buffer.from(chunk);size+=bytes.length;if(size>max)throw Error('Unexpected asset size');
  if(first.length<16)first=Buffer.concat([first,bytes.subarray(0,16-first.length)]);
  hash.update(bytes);
 }
 const sig=first.toString('ascii');
 const signature={jpg:first[0]===255&&first[1]===216&&first[2]===255,png:first.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])),webp:sig.startsWith('RIFF')&&sig.slice(8,12)==='WEBP',gif:/^GIF8[79]a/.test(sig),pdf:sig.startsWith('%PDF-'),docx:first[0]===80&&first[1]===75};
 if(!signature[ext]||size<4||hash.digest('hex')!==expected)throw Error('Asset integrity check failed');
 return size;
}

