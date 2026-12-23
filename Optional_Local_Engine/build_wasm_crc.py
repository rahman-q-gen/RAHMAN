"""Build tiny deterministic WebAssembly CRC-32 module without external compiler.
CRC32 table at memory[0:1024]; caller writes chunks at memory[1024:].
Module exposes crc_update(ptr,len,previous_unfinalized_crc) and memory.
"""
from pathlib import Path
import struct,base64
def u(n):
    b=bytearray()
    while n>127:b.append((n&127)|128);n>>=7
    b.append(n);return bytes(b)
def s(n):
    b=bytearray()
    while True:
        x=n&127;n>>=7
        stop=(n==0 and not x&64) or (n==-1 and x&64)
        b.append(x if stop else x|128)
        if stop:return bytes(b)
def v(b):return u(len(b))+b
def sec(i,b):return bytes([i])+v(b)
def get(x):return b'\x20'+u(x)
def set_(x):return b'\x21'+u(x)
def const(x):return b'\x41'+s(x)
def exp(name,kind,index):return v(name.encode())+bytes([kind])+u(index)
table=[]
for i in range(256):
 c=i
 for _ in range(8):c=(c>>1)^(0xedb88320 if c&1 else 0)
 table.append(c)
data=struct.pack('<256I',*table)
code=(b'\x01\x01\x7f'+get(0)+get(1)+b'\x6a'+set_(3)+b'\x02\x40\x03\x40'+get(0)+get(3)+b'\x4f\x0d\x01'
      +get(2)+const(8)+b'\x76'+get(2)+get(0)+b'\x2d\x00\x00\x73'+const(255)+b'\x71'+const(2)+b'\x74\x28\x02\x00\x73'+set_(2)
      +get(0)+const(1)+b'\x6a'+set_(0)+b'\x0c\x00\x0b\x0b'+get(2)+b'\x0b')
module=b'\x00asm\x01\x00\x00\x00'+sec(1,b'\x01\x60\x03\x7f\x7f\x7f\x01\x7f')+sec(3,b'\x01\x00')+sec(5,b'\x01\x00'+u(17))+sec(7,b'\x02'+exp('memory',2,0)+exp('crc_update',0,0))+sec(10,b'\x01'+v(code))+sec(11,b'\x01\x00'+const(0)+b'\x0b'+v(data))
p=Path(__file__).resolve().parent
(p/'crc32.wasm').write_bytes(module)
(p/'crc32.b64').write_text(base64.b64encode(module).decode())
print('WASM CRC module',len(module),'bytes')
