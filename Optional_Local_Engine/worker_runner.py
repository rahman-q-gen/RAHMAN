"""Worker process. A job lock survives API restarts; cancellation marker stops orphaned workers."""
from pathlib import Path
import sys,threading,time,os,json,hashlib
from locking import FileLock
from engine import run_job,atomic
root=Path(sys.argv[1]).resolve()
lock=FileLock(root/'.worker.lock')
if not lock.acquire():sys.exit(3)
def cancel_monitor():
    while True:
        if (root/'.cancel').exists():os._exit(130)
        time.sleep(.25)
threading.Thread(target=cancel_monitor,daemon=True).start()
try:
    cfg=json.loads((root/'config.json').read_text(encoding='utf8'))
    ledger=json.loads((root/'receipts.json').read_text(encoding='utf8'))
    source=root/cfg['input'];pos=0;last=0
    if source.stat().st_size!=cfg['size']:raise ValueError('Disk input size differs from declared upload.')
    with source.open('rb') as f:
        for rec in ledger:
            if rec['byte_offset']!=pos:raise ValueError('Invalid receipt order.')
            h=hashlib.sha256();remaining=rec['byte_length']
            while remaining:
                b=f.read(min(4*1024*1024,remaining))
                if not b:raise ValueError('Disk input truncated.')
                h.update(b);remaining-=len(b);pos+=len(b)
            if h.hexdigest()!=rec['sha256']:raise ValueError('Disk input does not match upload receipt.')
            if time.monotonic()-last>=1:
                atomic(root/'status.json',{'state':'processing','progress':65,'message':f'Verifying uploaded disk bytes {pos:,} / {cfg["size"]:,}'});last=time.monotonic()
    if pos!=cfg['size']:raise ValueError('Incomplete upload receipt ledger.')
    (root/'receipts.json').unlink(missing_ok=True)
    run_job(root)
except Exception as e:atomic(root/'status.json',{'state':'error','progress':0,'message':str(e)[:1000]});sys.exit(1)
finally:lock.close()
