"""Rebuild standalone HTML using its already embedded licensed library assets.
No network or npm needed. The prebuilt resize-file.html is the verified asset carrier.
"""
from pathlib import Path
from html.parser import HTMLParser
import re
base=Path(__file__).resolve().parent
class Scripts(HTMLParser):
    def __init__(self):super().__init__(convert_charrefs=False);self.inside=False;self.current=[];self.scripts=[]
    def handle_starttag(self,tag,attrs):
        if tag=='script':self.inside=True;self.current=[]
    def handle_endtag(self,tag):
        if tag=='script' and self.inside:self.scripts.append(''.join(self.current));self.inside=False
    def handle_data(self,data):
        if self.inside:self.current.append(data)
p=Scripts();p.feed((base/'resize-file.html').read_text())
assert len(p.scripts)==5,'Unexpected library script layout; keep original release HTML as asset carrier.'
app=(base/'app.js').read_text().replace('__WASM_CRC__',(base/'crc32.b64').read_text().strip())
app=re.sub(r'</script',lambda m:'<\\/'+m.group(0)[2:],app,flags=re.I)
template=(base/'ui.html').read_text()
for token,source in zip(['__LICENSES__','__JSZIP__','__PDFLIB__','__PDFJS_DATA__','__APP__'],[*p.scripts[:4],app]):
    assert template.count(token)==1
    template=template.replace(token,source,1)
(base/'resize-file.html').write_text(template)
print('Standalone rebuilt:',(base/'resize-file.html').stat().st_size,'bytes')
