"""Direct disk mode for user-selected files, no browser upload or source copy."""
from __future__ import annotations
import argparse, os, re, shutil, sys, tempfile, time
from pathlib import Path
from engine import MAX_BYTES,pdf_compress,docx_compress
def parse_target(s):
    m=re.fullmatch(r'\s*(\d+(?:\.\d+)?)\s*(B|KB|MB|GB)\s*',s,re.I)
    if not m:raise ValueError('Target examples: 500KB, 10MB, 1GB.')
    x=round(float(m[1])*{'B':1,'KB':1000,'MB':1000000,'GB':1000000000}[m[2].upper()])
    if not 1<=x<=MAX_BYTES:raise ValueError('Target must be at most 10 GB.')
    return x
def publish(source,dest,allow_link=True):
    # Atomic no-overwrite publication on the same filesystem; copy safely if unavailable.
    try:
        if allow_link:os.link(source,dest);return
    except FileExistsError:raise
    except OSError:pass
    created=False
    try:
        with dest.open('xb') as w:
            created=True
            with source.open('rb') as r:shutil.copyfileobj(r,w,4*1024*1024)
    except BaseException:
        if created:dest.unlink(missing_ok=True)
        raise
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('file',nargs='?');p.add_argument('--target',help='e.g. 200MB');p.add_argument('--quality',choices=['lossless','balanced','strong']);p.add_argument('--output');a=p.parse_args()
    source=Path(a.file or input('PDF / DOCX file path: ').strip().strip('"')).expanduser().resolve(strict=True)
    before=source.stat();size=before.st_size
    if not source.is_file() or source.suffix.lower() not in {'.docx','.pdf'} or not 1<=size<=MAX_BYTES:raise ValueError('Choose a PDF/DOCX of 1 byte to 10 GB.')
    target=parse_target(a.target or input('Target maximum (e.g. 200MB): '))
    quality=a.quality or (input('Quality lossless / balanced / strong [lossless]: ').strip().lower() or 'lossless')
    if quality not in {'lossless','balanced','strong'}:raise ValueError('Invalid quality.')
    dest=Path(a.output).expanduser().resolve() if a.output else source.with_name(source.stem+'-resized'+source.suffix)
    if dest.suffix.lower()!=source.suffix.lower() or dest==source or dest.exists():raise ValueError('Choose a new output filename with the same extension; never overwrite.')
    dest.parent.mkdir(parents=True,exist_ok=True)
    free=shutil.disk_usage(dest.parent).free
    if free<512_000_000:raise ValueError('At least 512 MB free output disk required; more space may be needed.')
    print(f'Input: {size:,} bytes | Free output disk: {free:,} bytes',flush=True)
    if free<2*size+512_000_000:print('WARNING: below recommended scratch space (2x input + 512 MB). Highly compressed results may fit; other inputs may fail without touching original.',flush=True)
    start=time.monotonic()
    def report(p,msg):print(f'[{time.monotonic()-start:6.1f}s] {p}% {msg}',flush=True)
    with tempfile.TemporaryDirectory(prefix='.resize-work-',dir=dest.parent) as td:
        fn=pdf_compress if source.suffix.lower()=='.pdf' else docx_compress
        result,note=fn(source,Path(td),{'target':target,'quality':quality},report)
        after=source.stat()
        if (before.st_size,before.st_mtime_ns,before.st_ino)!=(after.st_size,after.st_mtime_ns,after.st_ino):raise ValueError('Input changed during processing; result discarded.')
        publish(result,dest,allow_link=result!=source)
    final=dest.stat().st_size
    print(f'DONE | Elapsed {time.monotonic()-start:.1f}s | Output: {final:,} bytes | Target {"MET" if final<=target else "NOT MET"} | {note}\n{dest}',flush=True)
if __name__=='__main__':
    try:main()
    except KeyboardInterrupt:print('\nCancelled; original preserved.');sys.exit(130)
    except Exception as e:print('ERROR:',str(e),file=sys.stderr);sys.exit(1)
