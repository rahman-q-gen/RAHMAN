/* Local trained Bengali character n-gram classifiers; no network, no API key. */
(() => {
'use strict';
const data=/* __MODEL_DATA__ */;
const models={};
for(const k of ['legacy','validity']){
 const m=data[k], b=Uint8Array.from(atob(m.weights),c=>c.charCodeAt(0));
 const v=new DataView(b.buffer),w=new Float64Array(data.dimension);
 if(b.length!==2*data.dimension)throw new Error('Invalid AI model weights');
 for(let i=0;i<w.length;i++)w[i]=v.getInt16(i*2,true)*m.scale;
 models[k]={w,bias:m.bias,threshold:m.threshold};
}
function score(kind,raw){
 const s=['^',...Array.from(Array.from(String(raw).trim()).slice(0,256).join('').normalize('NFC')),'$'];
 const counts=new Map(),model=models[kind];let norm=0,dot=0;
 for(let n=1;n<=4;n++){
  let prefix=2166136261;prefix=Math.imul(prefix^String(n).charCodeAt(0),16777619)>>>0;prefix=Math.imul(prefix^58,16777619)>>>0;
  for(let i=0;i<=s.length-n;i++){
   let h=prefix;for(let j=0;j<n;j++)h=Math.imul(h^s[i+j].codePointAt(0),16777619)>>>0;
   const key=h&(data.dimension-1);counts.set(key,(counts.get(key)||0)+1);
  }
 }
 for(const [k,v] of counts){norm+=v*v;dot+=model.w[k]*v;}
 const logit=dot/(Math.sqrt(norm)||1)+model.bias;
 return 1/(1+Math.exp(-Math.max(-60,Math.min(60,logit))));
}
const sameChars=(a,b)=>Array.from(a.normalize('NFD')).sort().join('')===Array.from(b.normalize('NFD')).sort().join('');
const bases=s=>s.normalize('NFD').replace(/[\u09BC\u09BE-\u09CD\u09D7]/gu,'');
// Candidates originate only from the existing reversible mapping, not an LLM.
// No insertion, deletion, letter substitution, whitespace or punctuation change.
function repair(source,restored){
 const a=source.normalize('NFC'),b=restored.normalize('NFC');
 if(a===b||a.length>64||!/^\p{Script=Bengali}+$/u.test(a)||!/^\p{Script=Bengali}+$/u.test(b)||!sameChars(a,b)||bases(a)!==bases(b))return null;
 const before=score('validity',a),after=score('validity',b);
 if(after<.8||after-before<.12)return null;
 return {source,candidate:b,before,after};
}
globalThis.LocalBanglaAI=Object.freeze({version:data.version,legacyScore:s=>score('legacy',s),validityScore:s=>score('validity',s),repair,threshold:data.legacy.threshold,metrics:{legacy:data.legacy.eval,validity:data.validity.eval}});
})();
