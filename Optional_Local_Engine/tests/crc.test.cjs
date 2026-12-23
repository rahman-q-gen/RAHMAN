const fs=require('node:fs'),path=require('node:path'),{test}=require('node:test'),assert=require('node:assert/strict');
const base=path.resolve(__dirname,'..');
test('CRC32 WASM matches canonical CRC and JS over chunk boundaries',()=>{
 const ex=new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync(path.join(base,'crc32.wasm')))).exports;
 const mem=new Uint8Array(ex.memory.buffer,1024,1024*1024);
 function wasm(b){let c=-1;for(let i=0;i<b.length;i+=mem.length){let p=b.subarray(i,i+mem.length);mem.set(p);c=ex.crc_update(1024,p.length,c)}return(c^-1)>>>0}
 const table=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0);return c>>>0});
 function js(b){let c=-1;for(let i=0;i<b.length;i++)c=(c>>>8)^table[(c^b[i])&255];return(c^-1)>>>0}
 assert.equal(wasm(Buffer.from('123456789')),0xcbf43926);
 assert.equal(wasm(new Uint8Array(0)),0);
 const data=new Uint8Array(3*1024*1024+17);for(let i=0;i<data.length;i++)data[i]=(i*17+i>>>10)&255;
 assert.equal(wasm(data),js(data));
});
test('self-contained GitHub artifact and portal link',()=>{
 const html=fs.readFileSync(path.join(base,'resize-file.html'),'utf8');
 assert(html.includes("version:'4.0.0'"));assert(html.includes("WebAssembly.Module"));assert(!html.includes('__WASM_CRC__'));assert(!html.includes('__PDFJS_DATA__'));
 assert(fs.readFileSync(path.join(base,'index.html'),'utf8').includes('resize-file.html'));
});
