"""Portable CI test: no personal fixtures; starts private FastAPI/SQLite server."""
import hashlib,json,os,socket,subprocess,sys,tempfile,time,urllib.request,zipfile
from pathlib import Path
BASE=Path(__file__).resolve().parents[1]
def main():
 with tempfile.TemporaryDirectory(prefix='resize-ci-') as t:
  work=Path(t)/'jobs';source=Path(t)/'sample.docx'
  with zipfile.ZipFile(source,'w',compression=zipfile.ZIP_STORED) as z:
   z.writestr('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>')
   z.writestr('word/document.xml','<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>CI</w:t></w:r></w:p></w:body></w:document>')
   z.writestr('word/media/test.bin',b'A'*2_000_000)
  with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
  url=f'http://127.0.0.1:{port}';p=subprocess.Popen([sys.executable,str(BASE/'fastapi_server.py'),'--port',str(port)],cwd=BASE,env={**os.environ,'RESIZE_TMP':str(work),'RESIZE_WORKERS':'1'},stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
  def req(path,data=None,h=None,method=None):
   headers=dict(h or {})
   if isinstance(data,dict):data=json.dumps(data).encode();headers['Content-Type']='application/json'
   with urllib.request.urlopen(urllib.request.Request(url+path,data=data,headers=headers,method=method),timeout=30) as r:return json.load(r)
  try:
   for _ in range(100):
    try:c=req('/api/capabilities');break
    except Exception:time.sleep(.15)
   else:raise RuntimeError('CI FastAPI startup timeout')
   assert c['maxBytes']==10_000_000_000 and c['queue']
   h={'X-Resize-Token':c['token']};data=source.read_bytes();ids=[]
   for i in range(2):
    j=req('/api/jobs',{'tool':'docxcompress','name':f'ci-{i}.docx','size':len(data),'options':{'target':100000,'quality':'lossless'}},h)['id'];ids.append(j)
    r=req('/api/upload/'+j,data,{**h,'X-Upload-Offset':'0','X-Chunk-SHA256':hashlib.sha256(data).hexdigest()},'PUT');assert r['state']=='queued'
   for _ in range(100):
    states=[req('/api/jobs/'+id,h=h) for id in ids];assert req('/api/queue',h=h)['counts']['processing']<=1
    if all(s['state']=='done' for s in states):break
    if any(s['state']=='error' for s in states):raise AssertionError(states)
    time.sleep(.15)
   assert all(s['state']=='done' and s['size']<100000 for s in states),states
   print('PASS portable FastAPI + SQL queue smoke test: 2 verified DOCX outputs; worker limit respected.')
  finally:p.terminate();p.wait(timeout=15)
if __name__=='__main__':main()
