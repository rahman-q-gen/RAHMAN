"""Resize File local disk-based processing engine. No network or cloud services."""
from __future__ import annotations
import argparse, hashlib, io, json, math, os, re, shutil, subprocess, sys, tempfile, time, zipfile
from pathlib import Path
import fitz
from PIL import Image
Image.MAX_IMAGE_PIXELS=50_000_000
BLOCK=4*1024*1024
MAX_BYTES=10_000_000_000
DOCX_EXPANDED_MAX=32_000_000_000
def atomic(path,obj):
    tmp=path.with_suffix('.tmp')
    tmp.write_text(json.dumps(obj,ensure_ascii=False),encoding='utf8')
    os.replace(tmp,path)
def require_int(v,label,minimum,maximum):
    n=int(v)
    if float(v)!=n or not minimum<=n<=maximum:raise ValueError(f'{label}: expected integer {minimum}–{maximum}')
    return n
def require_num(v,label,minimum,maximum):
    n=float(v)
    if not math.isfinite(n) or not minimum<=n<=maximum:raise ValueError(f'{label}: expected {minimum}–{maximum}')
    return n
def input_pdf(p,password=None,signed_ok=False):
    d=fitz.open(str(p))
    if not d.is_pdf:
        d.close();raise ValueError('Expected a PDF.')
    if d.needs_pass:
        if not password or not d.authenticate(password):
            d.close();raise ValueError('Encrypted PDF: correct open password required. Use Unlock PDF.')
    if not signed_ok and d.get_sigflags()>0:
        d.close();raise ValueError('Signed PDF cannot be modified without invalidating the signature.')
    if d.page_count==0:
        d.close();raise ValueError('PDF has no pages.')
    return d
def pdf_fingerprint(d, report=None):
    # Stream one page at a time; do not accumulate page contents in memory.
    h=hashlib.sha256()
    for i in range(d.page_count):
        p=d[i]
        if i%64==0:
            if report:report(i,d.page_count)
            fitz.TOOLS.store_shrink(75)
        # Exact extracted text and geometry baseline (not visual-equivalence proof).
        text=p.get_text('text')
        h.update(len(text.encode('utf8')).to_bytes(8,'big'));h.update(text.encode('utf8'))
        geom=[round(x,5) for x in tuple(p.mediabox)+tuple(p.cropbox)]+[p.rotation]
        h.update(repr(geom).encode())
    return d.page_count,h.hexdigest()
def pdf_compress(source,dir_,options,report):
    target=options.get('target');qual=options.get('quality','balanced')
    # Opening the PDF file by filename uses the engine's file-backed reader.
    with input_pdf(source) as src:
        original_fingerprint=pdf_fingerprint(src,lambda i,n:report(65,f'Validating original PDF page {i+1}/{n}'))
    if target and source.stat().st_size<=target:
        return source,'Already within target; original PDF validated and preserved.'
    if qual not in {'lossless','balanced','strong'}:raise ValueError('Invalid compression setting.')
    best=source;best_note='No smaller verified PDF; original preserved.'
    settings=[None] if qual=='lossless' else ([None,(170,75),(110,56),(72,40)] if qual=='balanced' else [None,(145,65),(90,44),(50,25),(30,15)])
    # For huge files, keep a lossless attempt first but avoid repeated expensive
    # image-rewrite passes when the target is far below the input size.
    if qual!='lossless' and target and source.stat().st_size>500_000_000:
        ratio=target/source.stat().st_size
        if ratio<0.2:settings=[None]+settings[3:]
        elif ratio<0.6:settings=[None]+settings[2:]
    for i,setting in enumerate(settings):
        report(66+int(26*i/len(settings)),f'Optimizing PDF on local disk, pass {i+1}/{len(settings)}')
        candidate=dir_/f'candidate-{i}.pdf'
        try:
            with input_pdf(source) as d:
                if setting:
                    dpi,q=setting
                    d.rewrite_images(dpi_threshold=int(dpi*1.3),dpi_target=dpi,quality=q,lossy=True,lossless=True,bitonal=False,color=True,gray=True)
                # deflate, object-stream compression and garbage collection preserve page geometry;
                # image recompression can lower image quality.
                d.save(str(candidate),garbage=2 if source.stat().st_size>500_000_000 else 4,deflate=True,deflate_images=True,deflate_fonts=True,use_objstms=1)
            with input_pdf(candidate) as v:
                if pdf_fingerprint(v)!=original_fingerprint:raise ValueError('PDF extracted text or page geometry changed during optimization.')
            if candidate.stat().st_size < best.stat().st_size:
                if best!=source:best.unlink(missing_ok=True)
                best=candidate;best_note='All extracted text and page geometry SHA-256 checked; '+('structure optimized' if setting is None else 'embedded images optimized (review quality)')
            else:candidate.unlink(missing_ok=True)
        except Exception as e:
            candidate.unlink(missing_ok=True)
            if isinstance(e, OSError):raise
            # Unsupported decoder or integrity mismatch: retain the last verified file.
            best_note += '; unsupported/mismatched pass skipped'
        if target and best.stat().st_size<=target:break
        if not target:break
    return best,best_note
def inspect_docx(z):
    infos=z.infolist();names=[i.filename for i in infos]
    if len(names)>50000 or len(names)!=len(set(names)):raise ValueError('Unsupported DOCX archive entry count or duplicates.')
    if '[Content_Types].xml' not in names or 'word/document.xml' not in names:raise ValueError('Expected a DOCX Office package.')
    if any(i.flag_bits&1 or i.filename.startswith('/') or '\\' in i.filename or '..' in i.filename.split('/') for i in infos):raise ValueError('Encrypted/unsafe DOCX package.')
    if any(n.lower().startswith('_xmlsignatures/') or n.lower().endswith('vbaproject.bin') for n in names):raise ValueError('Signed/macro Word files are not modified.')
    if sum(i.file_size for i in infos)>DOCX_EXPANDED_MAX:raise ValueError('Expanded DOCX exceeds the 32 GB safety limit.')
    return infos
def digest_stream(fp,other=None,on_bytes=None):
    h=hashlib.sha256()
    while True:
        b=fp.read(BLOCK)
        if not b:break
        h.update(b)
        if other is not None:other.write(b)
        if on_bytes:on_bytes(len(b))
    return h.hexdigest()
def optimize_media(raw,suffix,scale,quality):
    try:
        with Image.open(io.BytesIO(raw)) as im:
            if im.width*im.height>50_000_000 or getattr(im,'n_frames',1)!=1:return None
            if suffix in {'.jpg','.jpeg'} and im.mode not in {'RGB','L'}:return None
            im.load()
            format='JPEG' if suffix in {'.jpg','.jpeg'} else 'PNG'
            if scale!=1:im=im.resize((max(1,round(im.width*scale)),max(1,round(im.height*scale))),Image.Resampling.LANCZOS)
            out=io.BytesIO();args={}
            if im.info.get('icc_profile'):args['icc_profile']=im.info['icc_profile']
            if im.info.get('exif'):args['exif']=im.info['exif']
            if format=='PNG':
                if 'transparency' in im.info:args['transparency']=im.info['transparency']
                im.save(out,format,optimize=True,compress_level=9,**args)
            else:
                im.save(out,format,quality=quality,optimize=True,**args)
            b=out.getvalue()
            return b if len(b)+20<len(raw) else None
    except Exception:return None
def repack_docx(source,destination,setting,report):
    hashes={};changed=set()
    progress_bytes=0;last_update=0;total=1;phase="Repacking";start=time.monotonic()
    def tick(n):
        nonlocal progress_bytes,last_update
        progress_bytes+=n
        now=time.monotonic()
        if now-last_update>=0.7 or progress_bytes>=total:
            last_update=now
            ratio=min(1,progress_bytes/max(1,total))
            report(70+int(12*ratio) if phase=="Repacking" else 83+int(13*ratio),
                   f'{phase} DOCX: {progress_bytes/1e9:.3f} / {total/1e9:.3f} GB')
    with zipfile.ZipFile(source,'r',allowZip64=True) as old,zipfile.ZipFile(destination,'w',zipfile.ZIP_DEFLATED,compresslevel=6,allowZip64=True) as new:
        infos=inspect_docx(old);new.comment=old.comment;total=max(1,sum(i.file_size for i in infos))
        for idx,i in enumerate(infos):
            nm=i.filename
            ni=zipfile.ZipInfo(nm,i.date_time);ni.compress_type=zipfile.ZIP_DEFLATED;ni.comment=i.comment;ni.internal_attr=i.internal_attr;ni.external_attr=i.external_attr;ni.create_system=i.create_system;ni._compresslevel=3 if i.file_size>=256_000_000 else 6
            if i.is_dir():new.writestr(ni,b'');continue
            suffix=Path(nm).suffix.lower();candidate=None
            if setting and nm.startswith('word/media/') and suffix in {'.jpg','.jpeg','.png'} and i.file_size<=32*1024*1024:
                with old.open(i) as src:
                    raw=src.read()
                candidate=optimize_media(raw,suffix,*setting)
                if candidate is not None:
                    new.writestr(ni,candidate);changed.add(nm);tick(i.file_size)
            if candidate is None:
                with old.open(i) as src,new.open(ni,'w',force_zip64=(i.file_size>=2**31-1)) as dst:hashes[nm]=digest_stream(src,dst,tick)

    # Independently reopen. Every unmodified part is verified by streaming SHA-256;
    # reading entries also exercises the ZIP CRC verification.
    with zipfile.ZipFile(destination,'r',allowZip64=True) as v:
        vis=inspect_docx(v);phase='Verifying SHA-256 / CRC';progress_bytes=0;last_update=0;total=max(1,sum(i.file_size for i in vis))
        if [x.filename for x in vis]!=[x.filename for x in infos]:raise ValueError('DOCX package changed its entry list.')
        for n,expected in hashes.items():
            with v.open(n) as fp:
                if digest_stream(fp,on_bytes=tick)!=expected:raise ValueError('DOCX protected entry changed.')
        for n in changed:
            with v.open(n) as fp:digest_stream(fp,on_bytes=tick)
    return len(changed)
def docx_compress(source,dir_,options,report):
    target=options.get('target');quality=options.get('quality','balanced')
    if quality not in {'lossless','balanced','strong'}:raise ValueError('Invalid compression mode.')
    with zipfile.ZipFile(source,'r',allowZip64=True) as src:inspect_docx(src)
    settings=[None] if quality=='lossless' else ([None,(1,88),(.7,72),(.45,52)] if quality=='balanced' else [None,(1,80),(.6,58),(.3,40),(.15,25)])
    best=source;note='No smaller verified DOCX; original preserved.'
    # Even when already under target, perform one verified streaming pass before returning.
    for idx,setting in enumerate(settings):
        report(65+int(18*idx/len(settings)),f'Optimizing Word package on disk (pass {idx+1}/{len(settings)})')
        p=dir_/f'candidate-{idx}.docx';changed=repack_docx(source,p,setting,report)
        if p.stat().st_size<best.stat().st_size:
            if best!=source:best.unlink(missing_ok=True)
            best=p;note=f'Unchanged package parts SHA-256 verified; {changed} supported media entry(s) optimized.'
        else:p.unlink(missing_ok=True)
        if target and best.stat().st_size<=target:break
        if not target:break
    return best,note
def safe_lang(o):
    lang=o.get('language','eng')
    if lang not in {'eng','ben','eng+ben'}:raise ValueError('Unsupported OCR language.')
    return lang
def require_cap(source,limit=500_000_000):
    if source.stat().st_size>limit:raise ValueError(f'This secondary operation is capped at {limit//1_000_000} MB.')
def office_pdf(source,out,report):
    require_cap(source,300_000_000)
    if not shutil.which('soffice') and not shutil.which('libreoffice'):raise ValueError('LibreOffice was not found. Install LibreOffice or use the Docker image.')
    exe=shutil.which('soffice') or shutil.which('libreoffice')
    d=out.parent/'office_result';d.mkdir(exist_ok=True)
    profile=(out.parent/'lo_profile').resolve().as_uri()
    report(78,'Rendering office document with LibreOffice')
    # Do not run untrusted office documents outside a private local/sandboxed environment.
    # Disallow macros and unattended external update through a fresh dedicated profile.
    profile_path=out.parent/'lo_profile'/'user';profile_path.mkdir(parents=True,exist_ok=True)
    (profile_path/'registrymodifications.xcu').write_text('<?xml version="1.0" encoding="UTF-8"?><oor:items xmlns:oor="http://openoffice.org/2001/registry"><item oor:path="/org.openoffice.Office.Common/Security/Scripting"><prop oor:name="MacroSecurityLevel" oor:op="fuse"><value>3</value></prop></item><item oor:path="/org.openoffice.Office.Common/Security/Scripting"><prop oor:name="DisableMacrosExecution" oor:op="fuse"><value>true</value></prop></item></oor:items>')
    p=subprocess.run([exe,'-env:UserInstallation='+profile,'--headless','--nologo','--nodefault','--nolockcheck','--norestore','--convert-to','pdf','--outdir',str(d),str(source)],capture_output=True,timeout=1800)
    generated=d/(source.stem+'.pdf')
    if p.returncode!=0 or not generated.exists():raise ValueError('LibreOffice could not convert this file. Check for corruption/protection or unavailable fonts.')
    with input_pdf(generated):pass
    os.replace(generated,out)
def run_job(root):
    cfg_path=root/'config.json';cfg=json.loads(cfg_path.read_text(encoding='utf8'));cfg_path.unlink(missing_ok=True);source=root/cfg['input'];t=cfg['tool'];o=cfg['options'];suffix=source.suffix.lower()
    if not 0<source.stat().st_size<=MAX_BYTES:raise ValueError('Input must be positive and at most 10 GB.')
    target=o.get('target')
    if target is not None:target=require_int(target,'Target',1,MAX_BYTES)
    o['target']=target
    def report(p,msg):atomic(root/'status.json',{'state':'processing','progress':p,'message':msg})
    report(65,'Processing file on local disk')
    out=root/'output.pdf';note='Local processing complete.'
    if t in {'resize','pdfcompress','docxcompress'}:
        if suffix=='.pdf':out,note=pdf_compress(source,root,o,report);out_ext='.pdf'
        elif suffix=='.docx':out,note=docx_compress(source,root,o,report);out_ext='.docx'
        else:raise ValueError('Large-file resize supports PDF and DOCX only.')
        name=Path(cfg['name']).stem+'-resized'+out_ext
    elif t=='officepdf':
        if suffix not in {'.doc','.docx','.ppt','.pptx','.xls','.xlsx','.rtf','.odt','.ods','.odp'}:raise ValueError('Invalid Office type.')
        office_pdf(source,out,report);name=Path(cfg['name']).stem+'.pdf';note='Converted via LibreOffice; fonts, equations and page layout require review.'
    elif t=='imgocr':
        require_cap(source,100_000_000)
        if not shutil.which('tesseract'):raise ValueError('Tesseract OCR is not installed.')
        with Image.open(source) as im:im.verify()
        lang=safe_lang(o);r=subprocess.run(['tesseract',str(source),'stdout','-l',lang],capture_output=True,timeout=600)
        if r.returncode:raise ValueError('OCR failed. Install selected Tesseract language data.')
        out=root/'output.txt';out.write_bytes(r.stdout);name=Path(cfg['name']).stem+'-ocr.txt';note='OCR text requires proofreading.'
    elif t=='ocrpdf':
        require_cap(source);lang=safe_lang(o);dst=fitz.open()
        try:
            with input_pdf(source) as d:
                if d.page_count>300:raise ValueError('OCR limit: 300 pages per job.')
                for i in range(d.page_count):
                    report(65+int(28*i/d.page_count),f'OCR page {i+1}/{d.page_count}');p=d[i]
                    pix=p.get_pixmap(dpi=150,alpha=False);ocr=pix.pdfocr_tobytes(language=lang,compress=True)
                    with fitz.open('pdf',ocr) as page:dst.insert_pdf(page)
                dst.save(out,garbage=4,deflate=True)
        finally:dst.close()
        name=Path(cfg['name']).stem+'-searchable.pdf';note='OCR rasterizes pages at 150 DPI, adds searchable text; may lose vector detail/forms. Review OCR.'
    elif t=='pdfexcel':
        require_cap(source);import openpyxl
        book=openpyxl.Workbook();book.remove(book.active);count=0
        with input_pdf(source,signed_ok=True) as d:
            if d.page_count>200:raise ValueError('Table extraction limit: 200 pages.')
            for i in range(d.page_count):
                report(65+int(27*i/d.page_count),f'Detecting tables on page {i+1}')
                for j,tbl in enumerate(d[i].find_tables().tables):
                    sh=book.create_sheet(f'P{i+1} T{j+1}'[:31]);count+=1
                    for row in tbl.extract():
                        sh.append([str(x) if x is not None else '' for x in row])
                        # Prevent extracted cells being interpreted as formulas.
                        for cell in sh[sh.max_row]:
                            if cell.data_type=='f':cell.data_type='s'
        if not count:raise ValueError('No tables detected. OCR or manual extraction may be required.')
        out=root/'output.xlsx';book.save(out);name=Path(cfg['name']).stem+'-tables.xlsx';note=f'{count} detected tables; verify cell structure.'
    elif t in {'protect','unlock','repair','redact'}:
        require_cap(source,1_000_000_000)
        password=o.get('password','')
        if t in {'protect','unlock'} and (not password or len(password.encode('utf8'))>64):raise ValueError('Enter a password of 1–64 UTF-8 bytes.')
        with input_pdf(source,password if t=='unlock' else None) as d:
            if t=='protect':d.save(out,encryption=fitz.PDF_ENCRYPT_AES_256,user_pw=password,owner_pw=password,garbage=4);note='PDF encrypted (AES-256). Keep your password.'
            elif t=='unlock':d.save(out,encryption=fitz.PDF_ENCRYPT_NONE,garbage=4);note='Password removed using the provided open password.'
            elif t=='repair':d.save(out,garbage=4,deflate=True);note='Rebuilt a readable PDF; repair is best-effort.'
            else:
                page=require_int(o.get('page'), 'Page',1,d.page_count)-1;p=d[page]
                x=require_num(o.get('x'),'X',0,p.rect.width);y=require_num(o.get('y'),'Y',0,p.rect.height);w=require_num(o.get('width'),'Width',.1,p.rect.width);h=require_num(o.get('height'),'Height',.1,p.rect.height)
                if x+w>p.rect.width or y+h>p.rect.height:raise ValueError('Redaction rectangle outside page.')
                p.add_redact_annot(fitz.Rect(x,y,x+w,y+h),fill=(0,0,0));p.apply_redactions(images=2,graphics=2,text=0);d.save(out,garbage=4,deflate=True);note='Selected page area redacted; independently verify hidden content, attachments and metadata before sharing.'
        if t=='protect':
            with fitz.open(out) as d:
                if not d.needs_pass or not d.authenticate(password):raise ValueError('Encryption verification failed.')
        else:
            with input_pdf(out):pass
        name=Path(cfg['name']).stem+'-'+t+'.pdf'
    else:raise ValueError('Unsupported local operation.')
    if not out.exists() or out.stat().st_size<1:raise ValueError('No output generated.')
    # No auto destructive change to input. Status explicitly reports actual target.
    size=out.stat().st_size
    if target:note+=' · Target '+('met' if size<=target else 'NOT met; smallest verified candidate returned')+'.'
    atomic(root/'status.json',{'state':'done','progress':100,'message':note,'output':out.name,'name':name,'size':size,'target':target})
if __name__=='__main__':
    root=Path(sys.argv[1]).resolve()
    try:run_job(root)
    except Exception as e:
        atomic(root/'status.json',{'state':'error','progress':0,'message':str(e)[:1500]})
        sys.exit(1)
