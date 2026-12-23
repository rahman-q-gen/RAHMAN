"""Resize File V4. Private FastAPI engine, durable SQL jobs and streamed uploads."""
from __future__ import annotations
import argparse,asyncio,contextlib,hashlib,hmac,importlib.util,json,os,re,secrets,shutil,signal,subprocess,sys,tempfile,time,urllib.parse
from pathlib import Path
from fastapi import FastAPI,Request,HTTPException
from fastapi.responses import FileResponse,JSONResponse,StreamingResponse,Response
from starlette.requests import ClientDisconnect
from job_db import JobDB
from redis_queue import RedisQueue
from locking import FileLock,locked
BASE=Path(__file__).resolve().parent
WORK=Path(os.environ.get('RESIZE_TMP',str(Path(tempfile.gettempdir())/'resize-file-v4'))).resolve()
WORK.mkdir(mode=0o700,parents=True,exist_ok=True)
MAX_BYTES=10_000_000_000;CHUNK=32*1024*1024;BLOCK=4*1024*1024
IDLE_TTL=3600;HARD_TTL=24*3600
TOOL_TYPES={'resize':{'.pdf','.docx'},'pdfcompress':{'.pdf'},'docxcompress':{'.docx'},'repair':{'.pdf'},'protect':{'.pdf'},'unlock':{'.pdf'},'redact':{'.pdf'},'ocrpdf':{'.pdf'},'officepdf':{'.doc','.docx','.ppt','.pptx','.xls','.xlsx','.odt','.ods','.odp','.rtf'},'pdfexcel':{'.pdf'},'imgocr':{'.png','.jpg','.jpeg','.webp','.bmp','.gif'}}
COMPRESSION={'resize','pdfcompress','docxcompress'}
db=None;token=None;locks={};procs={};create_lock=None;broker=None
MAX_WORKERS=max(1,min(2,int(os.environ.get('RESIZE_WORKERS','1'))))
MAX_PENDING=12
ACTIVE_STATES={'waiting','uploading','queued','processing'}
def caps():
    tools=set()
    if importlib.util.find_spec('fitz') and importlib.util.find_spec('PIL'):
        tools.update({'resize','pdfcompress','docxcompress','repair','protect','unlock','redact','ocrpdf'})
        if importlib.util.find_spec('openpyxl'):tools.add('pdfexcel')
        if shutil.which('tesseract'):tools.add('imgocr')
        if shutil.which('soffice') or shutil.which('libreoffice'):tools.add('officepdf')
    return sorted(tools)
def root_for(id):return WORK/('job-'+id)
def valid_id(id):return bool(re.fullmatch(r'[A-Za-z0-9_-]{24,64}',id))
def get_job(id):
    if not valid_id(id):raise HTTPException(404,'Job missing.')
    row=db.one(id)
    if not row:raise HTTPException(404,'Job missing or expired.')
    return row
def lock_for(id):return locks.setdefault(id,asyncio.Lock())
def status_file(root):
    try:return json.loads((root/'status.json').read_text(encoding='utf8'))
    except (OSError,ValueError):return None
def config_path(root):return root/'config.json'
def save_config(root,cfg):
    p=config_path(root);p.write_text(json.dumps(cfg,ensure_ascii=False),encoding='utf8')
    if os.name=='posix':os.chmod(p,0o600)
def read_config(root):
    return json.loads(config_path(root).read_text(encoding='utf8'))
def inputpath(root,row):return root/('input'+Path(row['filename']).suffix.lower())
def worker_busy(root):return root.is_dir() and (root/'.worker.lock').exists() and locked(root/'.worker.lock')
def safe_output(root,st):
    name=st.get('output')
    if not isinstance(name,str):return None
    p=(root/name).resolve()
    if p.parent!=root or not p.is_file():return None
    return p
def sync_status(row):
    if row['state']!='processing':return row
    id=row['id'];root=root_for(id);st=status_file(root);p=procs.get(id)
    if st and st.get('state') in ('done','error'):
        if st['state']=='done':
            path=safe_output(root,st)
            if not path:db.status(id,'error',0,'Worker output missing.')
            else:db.status(id,'done',100,st.get('message','Completed'),st.get('name',path.name),path.stat().st_size)
        else:db.status(id,'error',0,st.get('message','Worker failed.'))
        return db.one(id)
    if st and st.get('state')=='processing' and (st.get('progress')!=row['progress'] or st.get('message')!=row['message']):
        db.status(id,'processing',st.get('progress',65),st.get('message','Processing'),touch=False)
    if p is not None and p.poll() is not None:
        procs.pop(id,None)
        if not worker_busy(root):
            new_st=status_file(root)
            if new_st and new_st.get('state') in ('done','error'):return sync_status(row)
            db.status(id,'error',0,'Worker terminated before verified output.')
    elif p is None and not worker_busy(root):
        new_st=status_file(root)
        if new_st and new_st.get('state') in ('done','error'):return sync_status(row)
        # Recovered API instance; no worker alive. A valid terminal status was considered above.
        db.status(id,'error',0,'Worker interrupted. Start a new processing job.')
    return db.one(id)
def launch(row):
    id=row['id'];root=root_for(id)
    if row['state']!='queued' or row['received']!=row['input_size']:return False
    if not config_path(root).is_file():db.status(id,'error',0,'Missing processing configuration.');return False
    # Worker rechecks every persisted receipt against the completed disk file.
    rp=root/'receipts.json';rp.write_text(json.dumps(db.chunks(id)),encoding='utf8')
    db.status(id,'processing',65,'Starting verified local worker')
    try:
        procs[id]=subprocess.Popen([sys.executable,str(BASE/'worker_runner.py'),str(root)],cwd=str(BASE),stdin=subprocess.DEVNULL,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,start_new_session=(os.name=='posix'))
    except Exception:
        db.status(id,'error',0,'Could not start worker');return False
    return True
def enqueue(row):
    if row['state'] not in ('waiting','uploading') or row['received']!=row['input_size']:return False
    db.status(row['id'],'queued',65,'Upload verified; waiting for processing slot.')
    if broker:broker.notify(row['id'])
    return True
def schedule():
    # Single API process owns the workspace. A worker lock prevents duplicate work.
    rows=db.all()
    for row in rows:
        if row['state']=='processing':sync_status(row)
    rows=db.all()
    running=sum(row['state']=='processing' for row in rows)
    # Count cancelled-but-still-running worker processes, to avoid competing for RAM.
    running+=sum(row['state']!='processing' and worker_busy(root_for(row['id'])) for row in rows)
    ready=sorted((r for r in rows if r['state']=='queued'),key=lambda r:r['created'])
    # Redis is a best-effort FIFO wake-up/dispatch hint; SQL remains source of truth.
    for _ in range(min(len(ready),max(0,MAX_WORKERS-running))):
        pick=None;hint=broker.next() if broker else None
        if hint:pick=next((r for r in ready if r['id']==hint),None)
        if pick is None:pick=ready[0]
        ready.remove(pick);launch(pick)
def remaining_reserve(row):
    root=root_for(row['id']);used=0
    if root.is_dir():
        for f in root.iterdir():
            try:
                if f.is_file():used+=f.stat().st_size
            except OSError:pass
    return max(0,3*row['input_size']+500_000_000-used)
def safe_remove(root):
    if root.is_dir():shutil.rmtree(root,ignore_errors=True)
def purge_payload(root):
    if not root.is_dir() or worker_busy(root):return
    for p in root.iterdir():
        if p.name in {'.cancel','.worker.lock','status.json'}:continue
        try:
            if p.is_dir():shutil.rmtree(p)
            else:p.unlink(missing_ok=True)
        except OSError:pass
def recover():
    for row in db.all():
        id=row['id'];root=root_for(id);state=row['state']
        if not root.is_dir():db.status(id,'error',0,'Job directory missing.');continue
        if state in ('waiting','uploading'):
            p=inputpath(root,row)
            actual=p.stat().st_size if p.exists() else 0
            confirmed=row['received']
            if actual<confirmed:db.status(id,'error',0,'Saved input shorter than confirmed offset.');continue
            if actual>confirmed:
                with p.open('r+b') as f:f.truncate(confirmed);f.flush();os.fsync(f.fileno())
            if confirmed==row['input_size']:enqueue(row)
        elif state=='processing':sync_status(row)
def stop_worker(id):
    root=root_for(id)
    if root.is_dir():(root/'.cancel').touch()
    p=procs.get(id)
    if p is not None and p.poll() is None:
        try:
            if os.name=='posix':os.killpg(p.pid,signal.SIGTERM)
            else:p.terminate()
        except OSError:pass
async def housekeeping():
    while True:
        await asyncio.sleep(.5)
        try:
            schedule()
            now=time.time()
            for row in db.all():
                id=row['id'];root=root_for(id);lock=lock_for(id)
                if lock.locked():continue
                async with lock:
                    row=db.one(id)
                    if not row:continue
                    if row['state']=='processing':row=sync_status(row)
                    if row['state']=='cancelled':purge_payload(root)
                    if now-row['created']>HARD_TTL:
                        if row['state'] in ('queued','processing'):stop_worker(id);db.status(id,'cancelled',0,'24-hour job limit reached.');continue
                    if ((row['state'] not in ('queued','processing') and now-row['touched']>IDLE_TTL) or now-row['created']>HARD_TTL) and not worker_busy(root):
                        safe_remove(root);db.delete(id);procs.pop(id,None)
        except asyncio.CancelledError:raise
        except Exception as e:print('Housekeeping warning:',type(e).__name__,file=sys.stderr,flush=True)
@contextlib.asynccontextmanager
async def lifespan(app):
    global db,token,create_lock,broker
    sl=FileLock(WORK/'.server.lock')
    if not sl.acquire():sl.close();raise RuntimeError('A server already owns this jobs directory. Use one Uvicorn worker.')
    try:
        db=JobDB(WORK/'jobs.sqlite3',os.environ.get('RESIZE_DATABASE_URL',''));broker=RedisQueue(WORK)
        # Local token persists across restart; no password or token in SQL records.
        tp=WORK/'.localtoken'
        if tp.exists():token=tp.read_text(encoding='ascii').strip()
        else:
            token=secrets.token_urlsafe(32)
            fd=os.open(tp,os.O_CREAT|os.O_EXCL|os.O_WRONLY,0o600)
            with os.fdopen(fd,'w',encoding='ascii') as f:f.write(token);f.flush();os.fsync(f.fileno())
        if len(token)<32:raise RuntimeError('Invalid local token file.')
        create_lock=asyncio.Lock()
        await asyncio.sleep(.4);recover();schedule()
        task=asyncio.create_task(housekeeping())
        print('Resize File V4 SQL:', 'PostgreSQL' if db.is_pg else 'SQLite',flush=True)
        print('Private job files:',WORK,flush=True)
        yield
    finally:
        if 'task' in locals():
            task.cancel()
            with contextlib.suppress(asyncio.CancelledError):await task
        # Active processing workers may finish independently; restart will adopt via worker lock.
        sl.close()
app=FastAPI(title='Resize File Local API',version='4.0.0',docs_url=None,redoc_url=None,lifespan=lifespan)
@app.middleware('http')
async def local_guard(request:Request,call_next):
    host=request.url.hostname
    origin=request.headers.get('origin')
    # Private localhost deployment only, same-origin; no permissive CORS.
    if host not in ('localhost','127.0.0.1') or (origin and origin!=f'{request.url.scheme}://{request.headers.get("host")}'):
        return JSONResponse({'error':'Private same-origin local access only.'},403)
    response=await call_next(request)
    response.headers['Cache-Control']='no-store';response.headers['X-Content-Type-Options']='nosniff'
    response.headers['Referrer-Policy']='no-referrer'
    return response
@app.exception_handler(HTTPException)
async def http_error(request,e):return JSONResponse({'error':str(e.detail)},status_code=e.status_code)
def require_auth(r):
    if not hmac.compare_digest(r.headers.get('x-resize-token',''),token or '!'):raise HTTPException(403,'Invalid local token.')
async def small_json(r):
    # Bound even chunked JSON requests, do not read arbitrary body into RAM.
    b=bytearray()
    async for x in r.stream():
        if len(b)+len(x)>32768:raise HTTPException(413,'Settings too large.')
        b.extend(x)
    try:
        x=json.loads(b)
        if not isinstance(x,dict):raise ValueError()
        return x
    except ValueError:raise HTTPException(400,'Invalid JSON settings.')
@app.get('/',include_in_schema=False)
@app.get('/index.html',include_in_schema=False)
@app.get('/resize-file.html',include_in_schema=False)
async def home():return FileResponse(BASE/'resize-file.html',media_type='text/html')
@app.get('/api/health')
async def health():return {'status':'ok','version':'4.0.0','database':'postgresql' if db.is_pg else 'sqlite'}
@app.get('/api/capabilities')
async def capabilities():
    return {'product':'resize-file-local','version':'4.0.0','maxBytes':MAX_BYTES,'chunkBytes':CHUNK,'freeBytes':shutil.disk_usage(WORK).free,'tools':caps(),'token':token,'durableJobs':True,'chunkSHA256':True,'queue':True,'maxWorkers':MAX_WORKERS,'queueBackend':broker.label,'reactDashboard':(BASE/'dashboard-dist'/'index.html').is_file(),'database':'PostgreSQL' if db.is_pg else 'SQLite'}
@app.post('/api/jobs',status_code=201,summary='Create a persistent upload job',openapi_extra={'requestBody':{'required':True,'content':{'application/json':{'schema':{'type':'object','required':['tool','name','size','options'],'properties':{'tool':{'type':'string'},'name':{'type':'string'},'size':{'type':'integer','minimum':1,'maximum':MAX_BYTES},'options':{'type':'object','additionalProperties':True}}}}}}})
async def create(r:Request):
    require_auth(r);cfg=await small_json(r)
    tool=cfg.get('tool');name=cfg.get('name');size=cfg.get('size');options=cfg.get('options',{})
    if not isinstance(name,str) or not re.fullmatch(r'[^/\\\x00-\x1f]{1,250}',name) or not isinstance(tool,str) or Path(name).suffix.lower() not in TOOL_TYPES.get(tool,set()) or tool not in caps():raise HTTPException(400,'Unsupported file or tool.')
    if type(size) is not int or not 0<size<=MAX_BYTES:raise HTTPException(400,'Input limit is exactly 10 GB.')
    if not isinstance(options,dict):raise HTTPException(400,'Invalid options.')
    target=options.get('target')
    if target is not None and (type(target) is not int or not 0<target<=MAX_BYTES):raise HTTPException(400,'Invalid byte target.')
    async with create_lock:
        active=[x for x in db.all() if x['state'] in ACTIVE_STATES]
        if len(active)>=MAX_PENDING:raise HTTPException(409,'Queue full. Maximum 12 active jobs.')
        required=3*size+500_000_000+sum(remaining_reserve(x) for x in active)
        if shutil.disk_usage(WORK).free<required:raise HTTPException(400,'Insufficient unreserved disk. About 3× input plus 500 MB per active job; Direct mode avoids input copy.')
        id=secrets.token_urlsafe(24);root=root_for(id);root.mkdir(mode=0o700)
        try:
            save_config(root,{'tool':tool,'name':name,'size':size,'options':options,'input':'input'+Path(name).suffix.lower()})
            db.create(id,tool,name,size,target)
        except Exception:safe_remove(root);raise
    return {'id':id,'chunkBytes':CHUNK}
def public_row(row):
    return {'id':row['id'],'tool':row['tool'],'filename':row['filename'],'state':row['state'],'progress':row['progress'],'message':row['message'],'received':row['received'],'total':row['input_size'],'name':row['output_name'],'size':row['output_size'],'target':row['target'],'created':row['created']}
@app.get('/api/jobs/{id}')
async def get_status(r:Request,id:str):
    require_auth(r);row=get_job(id)
    if row['state']=='processing':row=sync_status(row)
    db.touch(id)
    return public_row(row)
@app.get('/api/history')
async def history(r:Request):
    require_auth(r);result=[]
    for row in db.all()[:100]:
        if row['state']=='processing':row=sync_status(row)
        x=public_row(row)
        if row['tool'] in COMPRESSION and row['state'] in ('waiting','uploading'):
            try:x['quality']=read_config(root_for(row['id']))['options'].get('quality','balanced')
            except Exception:pass
        result.append(x)
    return {'jobs':result}
@app.get('/api/queue')
async def queue_summary(r:Request):
    require_auth(r);rows=db.all()
    counts={state:sum(x['state']==state for x in rows) for state in ('waiting','uploading','queued','processing','done','error','cancelled')}
    return {'counts':counts,'maxWorkers':MAX_WORKERS,'maxPending':MAX_PENDING,'queueBackend':broker.label,'freeBytes':shutil.disk_usage(WORK).free}
@app.get('/dashboard/',include_in_schema=False)
async def developer_dashboard():
    p=BASE/'dashboard-dist'/'index.html'
    if not p.is_file():raise HTTPException(404,'Optional React dashboard not built. Main interface is available at /.')
    return FileResponse(p,media_type='text/html')
@app.get('/dashboard/{filename:path}',include_in_schema=False)
async def dashboard_asset(filename:str):
    root=(BASE/'dashboard-dist').resolve();p=(root/filename).resolve()
    if not p.is_relative_to(root) or not p.is_file():raise HTTPException(404,'Asset not found.')
    return FileResponse(p)
@app.get('/api/jobs/{id}/chunks')
async def receipts(r:Request,id:str):
    require_auth(r);get_job(id);return {'chunks':db.chunks(id)}
@app.put('/api/upload/{id}',summary='Commit a bounded raw binary chunk',openapi_extra={'parameters':[{'name':'X-Upload-Offset','in':'header','required':True,'schema':{'type':'integer','minimum':0}},{'name':'X-Chunk-SHA256','in':'header','required':False,'schema':{'type':'string','pattern':'^[a-fA-F0-9]{64}$'}}],'requestBody':{'required':True,'content':{'application/octet-stream':{'schema':{'type':'string','format':'binary'}}}}})
async def upload(r:Request,id:str):
    require_auth(r);row=get_job(id)
    try:n=int(r.headers.get('content-length','0'));offset=int(r.headers.get('x-upload-offset','0'))
    except ValueError:raise HTTPException(400,'Invalid upload headers.')
    expected=r.headers.get('x-chunk-sha256','').lower()
    if expected and not re.fullmatch(r'[0-9a-f]{64}',expected):raise HTTPException(400,'Invalid SHA-256 header.')
    if not 0<n<=CHUNK or offset<0 or offset+n>row['input_size'] or (offset+n<row['input_size'] and n<1024*1024):raise HTTPException(400,'Invalid chunk or offset (1–32 MiB except final chunk).')
    lock=lock_for(id)
    if lock.locked():raise HTTPException(409,'Another upload chunk is active. Retry.')
    async with lock:
        row=get_job(id);root=root_for(id);dest=inputpath(root,row)
        if offset+n<=row['received']:
            match=next((x for x in db.chunks(id) if x['byte_offset']==offset and x['byte_length']==n),None)
            if match and (not expected or hmac.compare_digest(expected,match['sha256'])):return {'ok':True,'received':row['received']}
            raise HTTPException(409,'Duplicate chunk does not match saved receipt.')
        if row['state'] not in ('waiting','uploading') or offset!=row['received']:raise HTTPException(409,'Unexpected upload offset or job state.')
        hasher=hashlib.sha256();written=0;committed=False
        try:
            with dest.open('r+b' if dest.exists() else 'wb') as f:
                f.seek(offset);f.truncate()
                async with asyncio.timeout(180):
                    async for data in r.stream():
                        if (root/'.cancel').exists():raise HTTPException(409,'Cancelled.')
                        if len(data)+written>n:raise HTTPException(400,'Chunk larger than declared.')
                        if data:f.write(data);hasher.update(data);written+=len(data)
                if written!=n:raise HTTPException(400,'Incomplete chunk.')
                digest=hasher.hexdigest()
                if expected and not hmac.compare_digest(expected,digest):raise HTTPException(422,'Chunk SHA-256 mismatch; retry.')
                f.flush();os.fsync(f.fileno())
            db.record(id,offset,n,digest,row['input_size']);committed=True
            if offset+n==row['input_size']:
                enqueue(db.one(id));return JSONResponse({'ok':True,'received':offset+n,'state':'queued'},202)
            return {'ok':True,'received':offset+n}
        except BaseException as exc:
            if not committed and dest.exists():
                # If SQL commit outcome was ambiguous (e.g. database disconnect), do not
                # truncate confirmed data: re-read durable offset, or defer to recovery.
                try:
                    confirmed=db.one(id)['received']
                    with dest.open('r+b') as f:f.truncate(confirmed);f.flush();os.fsync(f.fileno())
                except Exception:pass
            if isinstance(exc,ClientDisconnect):raise HTTPException(400,'Client disconnected; confirmed chunks preserved.')
            if isinstance(exc,TimeoutError):raise HTTPException(408,'Chunk timed out; confirmed chunks preserved.')
            raise
@app.post('/api/cancel/{id}')
async def cancel(r:Request,id:str):
    require_auth(r);row=get_job(id)
    if row['state']=='done':raise HTTPException(409,'Completed job; use Delete in Job History.')
    stop_worker(id);db.status(id,'cancelled',0,'Cancelled by user.')
    async with lock_for(id):purge_payload(root_for(id))
    return {'ok':True}
@app.delete('/api/jobs/{id}')
async def remove(r:Request,id:str):
    require_auth(r);row=get_job(id)
    if row['state'] in ('processing','waiting','uploading','queued') or worker_busy(root_for(id)):raise HTTPException(409,'Cancel active job first.')
    async with lock_for(id):
        safe_remove(root_for(id));db.delete(id)
    return {'ok':True}
@app.get('/api/download/{id}')
async def download(r:Request,id:str):
    if not hmac.compare_digest(r.query_params.get('token',''),token or '!'):raise HTTPException(403,'Invalid download token.')
    row=get_job(id)
    if row['state']=='processing':row=sync_status(row)
    if row['state']!='done':raise HTTPException(409,'Job not completed.')
    root=root_for(id);st=status_file(root) or {};p=safe_output(root,st)
    if not p:raise HTTPException(404,'Output missing.')
    db.touch(id);size=p.stat().st_size;start=0;end=size-1;partial=False
    raw=r.headers.get('range')
    if raw:
        m=re.fullmatch(r'bytes=(\d*)-(\d*)',raw.strip())
        try:
            if not m or not (m[1] or m[2]):raise ValueError()
            if m[1]:start=int(m[1]);end=min(size-1,int(m[2])) if m[2] else size-1
            else:start=max(0,size-int(m[2]))
            if not 0<=start<=end<size:raise ValueError()
            partial=True
        except ValueError:return Response(status_code=416,headers={'Content-Range':f'bytes */{size}'})
    name=st.get('name') or p.name
    headers={'Content-Length':str(end-start+1),'Accept-Ranges':'bytes','Content-Disposition':"attachment; filename*=UTF-8''"+urllib.parse.quote(name,safe='')}
    if partial:headers['Content-Range']=f'bytes {start}-{end}/{size}'
    def stream():
        with p.open('rb') as f:
            f.seek(start);left=end-start+1
            while left:
                b=f.read(min(BLOCK,left))
                if not b:break
                left-=len(b);yield b
    return StreamingResponse(stream(),status_code=206 if partial else 200,media_type='application/octet-stream',headers=headers)
if __name__=='__main__':
    import uvicorn
    a=argparse.ArgumentParser();a.add_argument('--port',type=int,default=8765);a.add_argument('--bind',choices=['127.0.0.1','0.0.0.0'],default='127.0.0.1');args=a.parse_args()
    print('Open http://127.0.0.1:%s/ ; private loopback use only.'%args.port,flush=True)
    uvicorn.run(app,host=args.bind,port=args.port,workers=1,access_log=False)
