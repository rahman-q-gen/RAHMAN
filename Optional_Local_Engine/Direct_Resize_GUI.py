"""Optional native file chooser / progress window for Direct Resize."""
import tkinter as tk
from tkinter import ttk,filedialog,messagebox
import subprocess,threading,queue,sys,re
from pathlib import Path
root=tk.Tk();root.title('Resize File — Direct 10 GB');root.geometry('680x440');root.minsize(560,390)
source=tk.StringVar();target=tk.StringVar(value='100MB');quality=tk.StringVar(value='lossless')
out=tk.StringVar();progress=tk.DoubleVar();q=queue.Queue();proc=None
frm=ttk.Frame(root,padding=18);frm.pack(fill='both',expand=True);frm.columnconfigure(1,weight=1);frm.rowconfigure(6,weight=1)
ttk.Label(frm,text='Direct Resize — PDF & DOCX',font=('Segoe UI',17,'bold')).grid(row=0,columnspan=3,sticky='w',pady=(0,12))
def choose():
    f=filedialog.askopenfilename(filetypes=[('PDF or Word','*.pdf *.docx'),('PDF','*.pdf'),('Word','*.docx')])
    if f:
        source.set(f);p=Path(f);out.set(str(p.with_name(p.stem+'-resized'+p.suffix)))
def choose_out():
    p=Path(source.get());f=filedialog.asksaveasfilename(defaultextension=p.suffix,initialfile=p.stem+'-resized'+p.suffix)
    if f:out.set(f)
ttk.Label(frm,text='Input file').grid(row=1,column=0,sticky='w',pady=5);ttk.Entry(frm,textvariable=source).grid(row=1,column=1,sticky='ew',padx=6);ttk.Button(frm,text='Browse',command=choose).grid(row=1,column=2)
ttk.Label(frm,text='Output file').grid(row=2,column=0,sticky='w',pady=5);ttk.Entry(frm,textvariable=out).grid(row=2,column=1,sticky='ew',padx=6);ttk.Button(frm,text='Save as',command=choose_out).grid(row=2,column=2)
ttk.Label(frm,text='Target maximum').grid(row=3,column=0,sticky='w',pady=5);ttk.Entry(frm,textvariable=target).grid(row=3,column=1,sticky='ew',padx=6)
ttk.Label(frm,text='Quality').grid(row=4,column=0,sticky='w',pady=5);ttk.Combobox(frm,textvariable=quality,values=['lossless','balanced','strong'],state='readonly').grid(row=4,column=1,sticky='ew',padx=6)
ttk.Progressbar(frm,variable=progress,maximum=100).grid(row=5,columnspan=3,sticky='ew',pady=8)
log=tk.Text(frm,wrap='word',height=8,state='disabled');log.grid(row=6,columnspan=3,sticky='nsew')
def append(s):
    log.configure(state='normal');log.insert('end',s+'\n');log.see('end');log.configure(state='disabled')
def launch():
    global proc
    if proc and proc.poll() is None:return
    if not source.get() or not out.get() or not target.get():messagebox.showerror('Missing details','Select input, output, and target.');return
    args=[sys.executable,'-u',str(Path(__file__).with_name('direct_resize.py')),source.get(),'--output',out.get(),'--target',target.get(),'--quality',quality.get()]
    progress.set(0);run.configure(state='disabled');cancel.configure(state='normal')
    try:proc=subprocess.Popen(args,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8',errors='replace')
    except Exception as e:append(str(e));run.configure(state='normal');cancel.configure(state='disabled');return
    current=proc
    def read():
        for line in current.stdout:q.put(('line',line.rstrip()))
        q.put(('done',current.wait()))
    threading.Thread(target=read,daemon=True).start()
def stop():
    if proc and proc.poll() is None:
        # Terminating an in-progress direct command leaves a temporary .resize-work-* directory.
        proc.terminate();append('Stopped; original preserved. Check output folder for hidden .resize-work-* temporary files.')
def tick():
    while True:
        try:kind,v=q.get_nowait()
        except queue.Empty:break
        if kind=='line':
            append(v);m=re.search(r'\]\s+(\d+)%',v)
            if m:progress.set(int(m[1]))
        else:
            run.configure(state='normal');cancel.configure(state='disabled')
            if v==0:progress.set(100)
            else:append('Process exited with code '+str(v))
    root.after(100,tick)
def close():
    if proc and proc.poll() is None:
        if not messagebox.askyesno('Stop processing?','Cancel the active job and close?'):return
        stop()
    root.destroy()
run=ttk.Button(frm,text='Resize File',command=launch);run.grid(row=7,column=1,sticky='e',pady=8)
cancel=ttk.Button(frm,text='Cancel',command=stop,state='disabled');cancel.grid(row=7,column=2,pady=8)
root.protocol('WM_DELETE_WINDOW',close);root.after(100,tick);root.mainloop()
