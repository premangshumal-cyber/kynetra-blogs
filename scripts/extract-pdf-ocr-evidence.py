import json,os,hashlib,subprocess,re,csv,io,concurrent.futures,sys
if len(sys.argv) not in (7,8) or len(sys.argv)==8 and sys.argv[7]!='--continue':raise SystemExit('Usage: extract-pdf-ocr-evidence.py manifest.json pdf-dir selectable-dir ocr-dir offset limit [--continue]')
resume=len(sys.argv)==8
manifest,pdf_dir,selectable_dir,ocr_dir=sys.argv[1:5]
a=json.load(open(manifest))
if not os.path.isdir(ocr_dir):raise SystemExit('Create a private output directory first')
rows=[r for r in a if r['verified'] and not os.path.exists(os.path.join(selectable_dir,r['id']+'.json')) and r.get('kind') in ['phd','project','central','state','exam']]
offset=int(sys.argv[5]);limit=int(sys.argv[6]);assert 0<=offset<=100 and 1<=limit<=12
rows=rows[offset:offset+limit]
def work(r):
 if not re.fullmatch(r'[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}',r['id']): return 'invalid source',0,0,'invalid ID'
 path=os.path.join(pdf_dir,'kynetra-verified-'+r['id']+'.pdf');dest=os.path.join(ocr_dir,r['id']+'.json')
 try:
  data=open(path,'rb').read();assert hashlib.sha256(data).hexdigest()==r['sha']
  info=subprocess.run(['pdfinfo',path],capture_output=True,timeout=8,text=True,check=True).stdout
  total=int(re.search(r'^Pages:\s+(\d+)',info,re.M).group(1))
  if re.search(r'^Encrypted:\s+yes',info,re.M):raise RuntimeError('encrypted source')
  pages=[];fail=[];begin=1
  if resume:
   old=json.load(open(dest));assert old['source_hash']==r['sha'] and old['method']=='ocr-high-confidence' and old['confidence_min']==90 and old['total_pages']==total
   if old['unprocessed']==0:return r['id'],total,len(old['pages']),len(old['unreadable'])
   pages=old['pages'];fail=old['unreadable'];begin=total-old['unprocessed']+1
  end=min(begin+11,total)
  for i in range(begin,end+1):
   try:
    png=subprocess.run(['pdftoppm','-f',str(i),'-l',str(i),'-singlefile','-scale-to','1600','-png','-'],input=data,capture_output=True,timeout=8,check=True).stdout
    if len(png)>10000000 or not png.startswith(b'\x89PNG'):raise RuntimeError('raster limit')
    out=subprocess.run(['tesseract','stdin','stdout','-l','eng','tsv'],input=png,capture_output=True,timeout=12,check=True,env={**os.environ,'OMP_THREAD_LIMIT':'1'}).stdout.decode('utf8','replace')
    segments=[];buf=[];last=None
    for w in csv.DictReader(io.StringIO(out),delimiter='\t'):
     if w.get('level')!='5':continue
     line=tuple(w.get(x) for x in ('block_num','par_num','line_num'));word=w.get('text','').strip()
     good=float(w.get('conf') or -1)>=90 and word and '@' not in word and 'http' not in word.lower()
     if line!=last or not good:
      if buf:segments.append(' '.join(buf));buf=[]
     if good:buf.append(word)
     last=line
    if buf:segments.append(' '.join(buf))
    if sum(map(len,segments))<25:fail.append(i)
    else:pages.append({'page':i,'segments':segments})
   except Exception:fail.append(i)
  result={'source_hash':r['sha'],'method':'ocr-high-confidence','confidence_min':90,'pages':pages,'total_pages':total,'unreadable':fail,'unprocessed':total-end}
  json.dump(result,open(dest,'w'));return r['id'],total,len(pages),len(fail)
 except Exception as e:return r['id'],0,0,str(e)[:80]
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
 for x in pool.map(work,rows):print(*x,flush=True)
