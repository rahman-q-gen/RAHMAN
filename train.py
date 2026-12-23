import base64,hashlib,json,math,random,re,unicodedata
from pathlib import Path
import numpy as np
from scipy.sparse import csr_matrix
from sklearn.linear_model import SGDClassifier
from sklearn.metrics import accuracy_score,precision_score,recall_score,roc_auc_score,confusion_matrix
P=Path(__file__).parent
R=random.Random(2603)
D=8192
def canonical(s):return unicodedata.normalize('NFC',s)
def features(s):
 s=canonical(s.strip()[:256])
 s='^'+s+'$'
 counts={}
 for n in (1,2,3,4):
  for i in range(len(s)-n+1):
   h=2166136261
   for c in str(n)+':'+s[i:i+n]:
    h=((h^ord(c))*16777619)&0xFFFFFFFF
   key=h&(D-1);counts[key]=counts.get(key,0)+1
 norm=math.sqrt(sum(x*x for x in counts.values())) or 1
 return {k:v/norm for k,v in counts.items()}
def matrix(items):
 indices=[];data=[];indptr=[0]
 for s in items:
  d=features(s)
  for k,v in sorted(d.items()):indices.append(k);data.append(v)
  indptr.append(len(indices))
 return csr_matrix((np.asarray(data,dtype=np.float32),np.asarray(indices,dtype=np.int32),np.asarray(indptr,dtype=np.int32)),shape=(len(items),D))
def corrupt(s):
 choices=[]
 for m in re.finditer(r'[\u0995-\u09B9\u09CE\u09DC-\u09DF]([িীেৈোৌুূৃা])',s):
  k=m.start();base=s[k];mark=s[k+1]
  if mark=='ো':new='ে'+base+'া'
  elif mark=='ৌ':new='ে'+base+'ৗ'
  else:new=mark+base
  choices.append(s[:k]+new+s[k+2:])
 if choices:return R.choice(choices)
 # other malformed clusters (not repair candidates by default)
 marks=[i for i,c in enumerate(s) if c=='্']
 if marks:
  i=R.choice(marks);return s[:i]+'্'+s[i:]
 return None
def hard_neg(n,seed):
 r=random.Random(seed)
 atoms=['NaCl','H2SO4','CaCO3','Fe2O3','CO2','NH3','CH3COOH','ATP','DNA','RNA','pH','Ksp','log','sin','cos','tan','mol','kg','m/s','eV','Ref','MCQ','Ans','HSC','SSC','ICT','Fig','Eq','cm','mL','Hz','Q1','A-1','AB','UV','Kc','Kw','CH4','BOD','COD','STP','g/mol','N2','O2','NO2','HCl']
 items=set()
 while len(items)<n:
  k=r.randint(1,5);s=' '.join(r.choice(atoms) for _ in range(k))
  if r.random()<.4:s+=r.choice([' = ',' + ',' / ',' × ',' - ',' (',' ['])+str(r.randrange(1,201))
  if len(s)>=4:items.add(s)
 return list(items)
def make_set(pos,neg,nmax):
 pos=list(dict.fromkeys(map(canonical,pos)));neg=list(dict.fromkeys(map(canonical,neg)))
 overlap=set(pos)&set(neg);pos=[x for x in pos if x not in overlap];neg=[x for x in neg if x not in overlap]
 R.shuffle(pos);R.shuffle(neg);n=min(len(pos),len(neg),nmax);pairs=[(x,1) for x in pos[:n]]+[(x,0) for x in neg[:n]];R.shuffle(pairs);return [x for x,y in pairs],np.array([y for x,y in pairs])
def train_model(name,train_pos,train_neg,test_pos,test_neg,nmax=20000,threshold=.97):
 x,y=make_set(train_pos,train_neg,nmax)
 seen=set(x);xp=[z for z in test_pos if canonical(z) not in seen];xn=[z for z in test_neg if canonical(z) not in seen]
 tx,ty=make_set(xp,xn,7000)
 print(name,'train',len(x),'test',len(tx),flush=True)
 model=SGDClassifier(loss='log_loss',alpha=1.5e-5,max_iter=65,tol=1e-4,random_state=2603,average=True)
 model.fit(matrix(x),y)
 w=model.coef_[0];scale=float(np.max(np.abs(w))/32760 or 1);q=np.rint(w/scale).astype('<i2');bias=float(model.intercept_[0])
 logits=matrix(tx)@(q.astype(np.float64)*scale)+bias
 score=1/(1+np.exp(-np.clip(logits,-60,60)))
 pred=score>=.5; high=score>=threshold
 print(name,'acc',accuracy_score(ty,pred),'high_precision',precision_score(ty,high,zero_division=0),'high_recall',recall_score(ty,high,zero_division=0),'AUC',roc_auc_score(ty,score),flush=True)
 return {'weights':base64.b64encode(q.tobytes()).decode(),'scale':scale,'bias':bias,'threshold':threshold,'eval':{'train_examples':len(x),'heldout_examples':len(tx),'accuracy_at_0_5':round(float(accuracy_score(ty,pred)),4),'precision_at_threshold':round(float(precision_score(ty,high,zero_division=0)),4),'recall_at_threshold':round(float(recall_score(ty,high,zero_division=0)),4),'auc':round(float(roc_auc_score(ty,score)),4),'confusion_high':confusion_matrix(ty,high).tolist()}}
d=json.loads((P/'training.json').read_text())
for name in ['train','test']:
 d[name]['bad']=[z for s in d[name]['bn'] if (z:=corrupt(s)) is not None and z!=s]
enc=train_model('legacy detector',d['train']['bijoy'],d['train']['en']+hard_neg(4500,701),d['test']['bijoy'],d['test']['en']+hard_neg(1000,702),threshold=.97)
valid=train_model('Bangla integrity scorer',d['train']['bn'],d['train']['bad'],d['test']['bn'],d['test']['bad'],nmax=17000,threshold=.8)
summary={'version':'1.0.0','dimension':D,'feature':'case-sensitive signed-free FNV-1a char ngrams 1-4 / L2','dataset':'Tatoeba per-language CC0 Bengali / English 2026-12-23','source_sentences':{'bn':d['train']['bn_sentences']+d['test']['bn_sentences'],'en_used':d['train']['en_sentences']+d['test']['en_sentences']},'legacy':enc,'validity':valid,'limits':'Synthetic Bijoy encoding and artificial corruption examples; scores are uncalibrated model outputs, not probabilities of real-document correctness.'}
(P/'model.json').write_text(json.dumps(summary,separators=(',',':')))
(P/'metrics.json').write_text(json.dumps({k:({kk:vv for kk,vv in v.items() if kk!='weights'} if isinstance(v,dict) else v) for k,v in summary.items()},indent=2))
print('size',(P/'model.json').stat().st_size)
