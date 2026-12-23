import bz2,json,random,re,unicodedata
from pathlib import Path
r=random.Random(2603)
base=Path(__file__).parent
def text_rows(p,lang):
 seen=set()
 with bz2.open(p,'rt',encoding='utf-8') as f:
  for line in f:
   fields=line.rstrip('\n').split('\t')
   if len(fields)<3 or fields[1]!=lang:continue
   s=unicodedata.normalize('NFC',fields[2]).strip()
   if s and s not in seen:
    seen.add(s);yield s
def chunks(s,pattern):
 words=re.findall(pattern,s)
 if not words:return []
 result=[]
 # whole/partial phrases and individual words, so short fragments are covered.
 if len(words)>1:
  for i in range(min(3,len(words))):
   start=r.randrange(len(words));n=r.randint(2,6)
   x=' '.join(words[start:start+n])
   if len(x)>=5:result.append(x)
 for w in r.sample(words,min(4,len(words))):
  if len(w)>=4:result.append(w)
 if len(' '.join(words))>=5:result.append(' '.join(words[:10]))
 return list(dict.fromkeys(result))
b=list(text_rows(base/'ben_cc0.tsv.bz2','ben'));e=list(text_rows(base/'eng_cc0.tsv.bz2','eng'))
r.shuffle(b);r.shuffle(e)
# Separate held-out source sentences before creating fragments.
b_cut=int(.82*len(b));e_cut=int(.82*len(e))
ds={}
for split,bn,en in [('train',b[:b_cut],e[:e_cut]),('test',b[b_cut:],e[e_cut:])]:
 bfr=[x for s in bn for x in chunks(s,r'[\u0980-\u09FF\u200C\u200D]+') if re.search('[\u0985-\u09B9]',x)]
 efr=[x for s in en[:len(bn)*2] for x in chunks(s,r"[A-Za-z0-9]+(?:['’-][A-Za-z]+)?")]
 r.shuffle(bfr);r.shuffle(efr)
 ds[split]={'bn':list(dict.fromkeys(bfr)),'en':list(dict.fromkeys(efr)),'bn_sentences':len(bn),'en_sentences':len(en[:len(bn)*2])}
print({k:{kk:len(vv) if isinstance(vv,list) else vv for kk,vv in v.items()} for k,v in ds.items()})
(base/'fragments.json').write_text(json.dumps(ds,ensure_ascii=False),encoding='utf-8')
