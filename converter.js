(() => {
'use strict';
const W_TRANS='http://schemas.openxmlformats.org/wordprocessingml/2006/main',
 W_STRICT='http://purl.oclc.org/ooxml/wordprocessingml/main',
 M_TRANS='http://schemas.openxmlformats.org/officeDocument/2006/math',
 M_STRICT='http://purl.oclc.org/ooxml/officeDocument/math',
 A_TRANS='http://schemas.openxmlformats.org/drawingml/2006/main',
 A_STRICT='http://purl.oclc.org/ooxml/drawingml/main',
 XML='http://www.w3.org/XML/1998/namespace';
let W=W_TRANS,M=M_TRANS,A=A_TRANS;
function selectNamespaces(doc){
 const strict=doc.documentElement.namespaceURI===W_STRICT||doc.documentElement.namespaceURI===A_STRICT||doc.documentElement.namespaceURI?.includes('purl.oclc.org/ooxml')||doc.getElementsByTagNameNS(W_STRICT,'r').length>0;
 W=strict?W_STRICT:W_TRANS;M=strict?M_STRICT:M_TRANS;A=doc.getElementsByTagNameNS(A_STRICT,'r').length?A_STRICT:doc.getElementsByTagNameNS(A_TRANS,'r').length?A_TRANS:strict?A_STRICT:A_TRANS;
}
const isW=ns=>ns===W_TRANS||ns===W_STRICT;
const isA=ns=>ns===A_TRANS||ns===A_STRICT;
const isM=ns=>ns===M_TRANS||ns===M_STRICT;
const B=window.BijoyEngine;
const AI=window.LocalBanglaAI;
const $=id=>document.getElementById(id);
const children=(el,ns,name)=>el?Array.from(el.children).filter(x=>x.namespaceURI===ns&&x.localName===name):[];
const child=(el,name)=>children(el,W,name)[0]||null;
const attr=(el,name)=>el?.getAttributeNS(W,name)||'';
const aSet=(el,name,val)=>{if(attr(el,name)!==val){el.setAttributeNS(W,'w:'+name,val);return true;}return false};
const elements=(doc,name)=>Array.from(doc.getElementsByTagNameNS(W,name));
const hasBN=s=>/[\u0980-\u09FF]/u.test(s);
const legacyName=(f,aliases)=>!!f && (B.isBijoyFont(f)||/^(?:li\s|bangla|bengali|bijoy).*\bansi\b/i.test(f)||/^(sutonn?ymj|sutonny|purno(?!\s*bcc)|bijoy|boishakhi|boisakhi|saroda|siyam rupali ansi|sulekha|sonali|rupali mj|li[^,]*ansi)(?:\b|[-_])/i.test(f)||aliases.has(f.trim().toLowerCase()));
const fontSlots=['ascii','hAnsi','cs','eastAsia'];
const norm=s=>s.trim().toLowerCase();
const parser=new DOMParser(), serializer=new XMLSerializer();
function parseXml(s,name){
 if(/<!DOCTYPE/i.test(s))throw new Error('Unsupported XML declaration in '+name);
 const d=parser.parseFromString(s,'application/xml');
 if(d.getElementsByTagName('parsererror').length)throw new Error('Word XML is invalid: '+name);
 return d;
}
// The small WebAssembly module is compiled from integrity.wat and embedded.
// The CRC table and byte comparison have independently self-tested JS fallbacks.
const CRC_TABLE=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xEDB88320^(c>>>1):c>>>1;return c>>>0;});
const jsCrc=data=>{let c=0xFFFFFFFF;for(const v of data)c=CRC_TABLE[(c^v)&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0;};
const jsEqual=(a,b)=>a.length===b.length&&!a.some((v,i)=>v!==b[i]);
let integrityPromise;
function integrityRuntime(){
 if(integrityPromise)return integrityPromise;
 integrityPromise=(async()=>{
  const fallback={name:'JavaScript integrity engine (fallback)',crc:jsCrc,equal:jsEqual};
  if(typeof WebAssembly==='undefined')return fallback;
  try{
   const raw=Uint8Array.from(atob('AGFzbQEAAAABCAFgA39/fwF/AwMCAAAFBAEBIiIHGwMGbWVtb3J5AgAFY3JjMzIAAAZlcXVhbHMAAQqwAQJBAQJ/IAAgAWohAyACIQQCQANAIAAgA08NASAEQQh2IAQgAC0AAHNB/wFxQQJ0KAIAcyEEIABBAWohAAwACwsgBAtsAAJAA0AgAkEISQ0BIAApAAAgASkAAFIEQEEADwsgAEEIaiEAIAFBCGohASACQQhrIQIMAAsLAkADQCACRQ0BIAAtAAAgAS0AAEcEQEEADwsgAEEBaiEAIAFBAWohASACQQFrIQIMAAsLQQEL'),x=>x.charCodeAt(0));
   const {instance}=await WebAssembly.instantiate(raw);
   const mem=new Uint8Array(instance.exports.memory.buffer),view=new DataView(mem.buffer);
   for(let i=0;i<256;i++)view.setUint32(i*4,CRC_TABLE[i],true);
   const chunk=1048576,p=1024,q=p+chunk;
   const crc=data=>{let state=0xFFFFFFFF;for(let i=0;i<data.length;i+=chunk){const part=data.subarray(i,i+chunk);mem.set(part,p);state=instance.exports.crc32(p,part.length,state)>>>0;}return (state^0xFFFFFFFF)>>>0;};
   const equal=(a,b)=>{if(a.length!==b.length)return false;for(let i=0;i<a.length;i+=chunk){const aa=a.subarray(i,i+chunk),bb=b.subarray(i,i+chunk);mem.set(aa,p);mem.set(bb,q);if(!instance.exports.equals(p,q,aa.length))return false;}return true;};
   const check=new TextEncoder().encode('123456789'),different=check.slice();different[8]^=1;
   if(crc(check)!==0xCBF43926||crc(check)!==jsCrc(check)||!equal(check,check.slice())||equal(check,different)||equal(check,check.subarray(1)))return fallback;
   return {name:'WebAssembly integrity engine (self-tested)',crc,equal};
  }catch(e){return fallback;}
 })();
 return integrityPromise;
}
function decodeXmlBytes(bytes,name){
 let enc='utf-8',offset=0;
 if(bytes.length>=4&&((bytes[0]===0&&bytes[1]===0&&bytes[2]===0xFE&&bytes[3]===0xFF)||(bytes[0]===0xFF&&bytes[1]===0xFE&&bytes[2]===0&&bytes[3]===0)))throw new Error('Unsupported UTF-32 XML part: '+name);
 if(bytes[0]===0xFF&&bytes[1]===0xFE){enc='utf-16le';offset=2;}
 else if(bytes[0]===0xFE&&bytes[1]===0xFF){enc='utf-16be';offset=2;}
 else if(bytes[0]===0xEF&&bytes[1]===0xBB&&bytes[2]===0xBF){offset=3;}
 else if(bytes[0]===0x3C&&bytes[1]===0)enc='utf-16le';
 else if(bytes[0]===0&&bytes[1]===0x3C)enc='utf-16be';
 else{
  const prefix=String.fromCharCode(...bytes.subarray(0,Math.min(256,bytes.length)));
  const decl=prefix.match(/^<\?xml[^>]*encoding\s*=\s*["']([^"']+)["']/i);
  if(decl&&!/^utf-?8$/i.test(decl[1]))enc=decl[1];
 }
 try{return new TextDecoder(enc,{fatal:true}).decode(bytes.subarray(offset));}
 catch(e){throw new Error('Unsupported or damaged XML text encoding in '+name+' ('+enc+').');}
}
function readXmlBytes(bytes,name){return parseXml(decodeXmlBytes(bytes,name),name);}
function utf8Xml(doc){return new TextEncoder().encode(serializer.serializeToString(doc).replace(/^<\?xml[^>]*\?>\s*/i,''));}
const statsInit=()=>({converted:0,fonts:0,parts:0,fields:0,fieldInstructions:0,protectedLegacy:0,protectedBangla:0,symbols:0,objects:0,media:0,unknown:new Set(),sourceFonts:new Map(),allFonts:new Map(),warnings:new Set(),boundary:0,boundaryExamples:[],english:0,roundtrip:0,roundtripFailures:0,roundtripExamples:[],unmappedFonts:new Map(),verifiedEntries:0,verifiedParts:0,storyParts:0,drawingRuns:0,trackedRuns:0,legacySymbol:0,unbalancedFields:0,unprocessedObjects:0,partNames:[],protectedExamples:[],integrityEngine:'',fieldKinds:new Map(),fieldSwitches:new Map(),simpleFields:0,nestedFields:0,nativeMath:0,fieldIssues:[],fallbackWords:0,fieldFontUpdates:0,formatChecks:0,classicRescues:0,reusedMappings:0,conversionCache:new Map(),residual:0,residualExamples:[],currentPart:'',forwardChecks:0,forwardFailures:0,forwardExamples:[],aiEnabled:false,aiScanned:0,aiFonts:new Map(),aiFontSuggestions:[],aiRepairs:new Map(),aiAppliedRepairs:new Map(),approvedRepairMap:new Map(),aiScoreCache:new Map()});
function recordFont(stats,font){if(font)stats.sourceFonts.set(font,(stats.sourceFonts.get(font)||0)+1);}
function formatRpr(r){
 let rp=child(r,'rPr');
 if(!rp){rp=r.ownerDocument.createElementNS(W,'w:rPr');r.insertBefore(rp,r.firstChild);}
 return rp;
}
function ensureFonts(rp){
 let rf=child(rp,'rFonts');
 if(!rf){rf=rp.ownerDocument.createElementNS(W,'w:rFonts');const rs=child(rp,'rStyle');rp.insertBefore(rf,rs?rs.nextSibling:rp.firstChild);}
 return rf;
}
function addBold(rp){
 for(const name of ['b','bCs']){
  if(child(rp,name))continue;
  const x=rp.ownerDocument.createElementNS(W,'w:'+name);
  const pre=name==='bCs'?(child(rp,'b')||child(rp,'rFonts')):child(rp,'rFonts');
  rp.insertBefore(x,pre?pre.nextSibling:rp.firstChild);
 }
}
function setRunFont(r,font,source,stats){
 const rp=formatRpr(r),rf=ensureFonts(rp);let modified=false;
 const originalProps=Array.from(rp.children).filter(x=>x!==rf).map(x=>x.outerHTML);
 for(const slot of ['ascii','hAnsi','cs']){modified=aSet(rf,slot,font)||modified;
  const theme=slot==='cs'?'cstheme':slot+'Theme';
  if(rf.hasAttributeNS(W,theme)){rf.removeAttributeNS(W,theme);modified=true;}
  if(slot==='cs'&&rf.hasAttributeNS(W,'csTheme')){rf.removeAttributeNS(W,'csTheme');modified=true;}
 }
 if(legacyName(attr(rf,'eastAsia'),new Set()))modified=aSet(rf,'eastAsia',font)||modified;
 if(/\bbold\b/i.test(source)&&!/\bbold\b/i.test(font)){addBold(rp);}
 const currentProps=Array.from(rp.children).filter(x=>x!==rf).map(x=>x.outerHTML);
 let pos=0;for(const property of currentProps){if(property===originalProps[pos])pos++;}
 if(pos!==originalProps.length)throw new Error('Safety check failed: non-font run formatting changed.');
 stats.formatChecks++;
 if(modified){stats.fonts++;recordFont(stats,source);}
 return modified;
}
function themeResolver(themeDoc){
 const result={};
 if(!themeDoc)return result;
 for(const ns of [A_TRANS,A_STRICT]){
  for(const [tag,key] of [['majorFont','major'],['minorFont','minor']]){
   const group=themeDoc.getElementsByTagNameNS(ns,tag)[0];if(!group)continue;
   const latin=children(group,ns,'latin')[0]?.getAttribute('typeface')||'';
   const ea=children(group,ns,'ea')[0]?.getAttribute('typeface')||'';
   const cs=children(group,ns,'cs')[0]?.getAttribute('typeface')||'';
   const beng=children(group,ns,'font').find(x=>x.getAttribute('script')==='Beng')?.getAttribute('typeface')||'';
   result[key+'Ascii']=latin;result[key+'HAnsi']=latin;result[key+'EastAsia']=ea;result[key+'Bidi']=beng||cs;
   result[key+'-lt']=latin;result[key+'-ea']=ea;result[key+'-cs']=beng||cs;
  }
 }return result;
}
function stylesResolver(styleDoc,themeDoc){
 const theme=themeResolver(themeDoc);
 const map=new Map();let def=null;
 if(styleDoc){
  for(const s of elements(styleDoc,'style'))map.set(attr(s,'styleId'),s);
  const dd=elements(styleDoc,'docDefaults')[0];
  def=child(child(dd,'rPrDefault'),'rPr');
 }
 const cache=new Map();
 function inherited(id,seen=new Set()){
  if(!id||seen.has(id))return {};
  if(cache.has(id))return cache.get(id);
  seen.add(id);const s=map.get(id);
  if(!s)return {};
  const i={...inherited(attr(child(s,'basedOn'),'val'),seen),...fontData(child(s,'rPr'))};cache.set(id,i);return i;
 }
 function fontData(rp){const f=child(rp,'rFonts');const o={};for(const k of fontSlots){const th=attr(f,k==='cs'?'cstheme':k+'Theme')||attr(f,k+'Theme');const v=theme[th]||attr(f,k);if(v)o[k]=v;}return o;}
 const defaultStyle=[...map.values()].find(s=>attr(s,'type')==='paragraph'&&attr(s,'default')==='1');
 const paraCache=new WeakMap(),tableCache=new WeakMap();
 function tableStyle(p){
  const tbl=ancestor(p,W,'tbl');if(!tbl)return {};
  if(tableCache.has(tbl))return tableCache.get(tbl);
  const id=attr(child(child(tbl,'tblPr'),'tblStyle'),'val');const v=inherited(id);
  tableCache.set(tbl,v);return v;
 }
 function para(p){
  if(!p)return {...fontData(def),...inherited(attr(defaultStyle,'styleId'))};
  if(paraCache.has(p))return paraCache.get(p);
  const pp=child(p,'pPr');const id=attr(child(pp,'pStyle'),'val')||attr(defaultStyle,'styleId');
  const v={...fontData(def),...tableStyle(p),...inherited(id)};paraCache.set(p,v);return v;
 }
 function ancestor(e,ns,name){for(let x=e.parentElement;x;x=x.parentElement)if(x.namespaceURI===ns&&x.localName===name)return x;return null;}
 function run(r){
  const rp=child(r,'rPr');const fd={...para(ancestor(r,W,'p')),...inherited(attr(child(rp,'rStyle'),'val')),...fontData(rp)};
  return fd;
 }
 return {run,ancestor,theme};
}
function runTexts(r){return Array.from(r.children).filter(x=>x.namespaceURI===W&&['t','delText'].includes(x.localName));}
function safePlainRun(r){return Array.from(r.children).every(x=>x.namespaceURI===W&&['rPr','t','delText'].includes(x.localName))&&runTexts(r).length===1;}
function sameFormatKey(r){return child(r,'rPr')?Array.from(child(r,'rPr').children).filter(x=>x.localName!=='rFonts').map(x=>x.outerHTML).join(''):'';}
function safelySetText(t,s){
 t.textContent=s;
 if(/^\s|\s$/u.test(s))t.setAttributeNS(XML,'xml:space','preserve');
}
// Word field codes are a markup/instruction grammar, not a programming
// language. A stack-based parser covers split instructions, nested fields,
// cached results, fldSimple and independently scoped text boxes/notes.
const fieldCache=new WeakMap();
function fieldIndex(doc,ns){
 let entry=fieldCache.get(doc);
 if(!entry){entry=new Map();fieldCache.set(doc,entry);}
 if(entry.has(ns))return entry.get(ns);
 const scopeCache=new WeakMap(),stacks=new Map(),protectedSet=new WeakSet(),resultSet=new WeakSet(),fieldRuns=[],kinds=new Map(),switches=new Map(),issues=[];
 const scopes=new Set(['txbxContent','footnote','endnote','comment','docPartBody']);
 let complex=0,simple=0,nested=0,open=0,orphans=0,issueCount=0;
 const bump=(m,k)=>m.set(k,(m.get(k)||0)+1);
 function issue(text){issueCount++;if(issues.length<40)issues.push(text);}
 function context(el){
  if(!el)return {scope:doc.documentElement,simple:false,math:false};
  if(scopeCache.has(el))return scopeCache.get(el);
  const base=context(el.parentElement);
  const ctx={scope:el.namespaceURI===ns&&scopes.has(el.localName)?el:base.scope,simple:base.simple||(el.namespaceURI===ns&&el.localName==='fldSimple'),math:base.math||(isM(el.namespaceURI)&&['oMath','oMathPara'].includes(el.localName))};
  scopeCache.set(el,ctx);return ctx;
 }
 function classify(raw){
  const code=raw.trim(),type=code.startsWith('=')?'FORMULA (=)':(code.match(/^[A-Za-z][A-Za-z0-9_]+/)?.[0].toUpperCase()||'(empty/unknown)');
  bump(kinds,type);
  if(type==='EQ'||type==='FORMULA (=)')for(const m of code.matchAll(/\\([a-z]+)(?=[\s(\d\-\+]|$)/gi))bump(switches,'\\'+m[1].toLowerCase());
 }
 for(const el of doc.getElementsByTagNameNS(ns,'fldSimple')){simple++;classify(el.getAttributeNS(ns,'instr')||'');}
 for(const r of doc.getElementsByTagNameNS(ns,'r')){
  const ctx=context(r.parentElement),stack=stacks.get(ctx.scope)||[];
  let protect=!!(stack.length||ctx.simple||ctx.math);
  if(ctx.simple||stack[stack.length-1]?.result)resultSet.add(r);
  for(const c of r.children){
   if(c.namespaceURI!==ns)continue;
   if(c.localName==='fldChar'){
    protect=true;
    const type=c.getAttributeNS(ns,'fldCharType')||'';
    if(type==='begin'){
     if(stack.length)nested++;complex++;
     stack.push({code:[],result:false});stacks.set(ctx.scope,stack);
    }else if(type==='separate'){
     if(!stack.length){orphans++;issue('Field separator without a matching begin marker.');}
     else if(stack[stack.length-1].result){orphans++;issue('Duplicate field separator.');}
     else stack[stack.length-1].result=true;
    }else if(type==='end'){
     if(!stack.length){orphans++;issue('Field end without a matching begin marker.');}
     else classify(stack.pop().code.join(''));
    }else{orphans++;issue('Unknown field marker: '+type);}
   }else if(['instrText','delInstrText'].includes(c.localName)){
    protect=true;
    if(stack.length)stack[stack.length-1].code.push(c.textContent);
    else if(!ctx.simple){orphans++;issue('Standalone Word field instruction: '+c.textContent.slice(0,80));}
   }
  }
  if(protect){protectedSet.add(r);fieldRuns.push(r);}
 }
 for(const stack of stacks.values())for(const f of stack){open++;classify(f.code.join(''));issue('Unclosed field: '+f.code.join('').slice(0,80));}
 const result={protectedSet,resultSet,fieldRuns,kinds,switches,complex,simple,nested,open,orphans,issues,issueCount};
 entry.set(ns,result);return result;
}
function eligibleUnicodeFieldFont(r,ns,index,opts){
 if(!opts?.fieldFonts||opts.dir!=='b2u'||!index.resultSet.has(r))return null;
 // Only cached Bengali result text with existing run-font metadata is
 // eligible. Instruction text, field markers, symbols, Latin operands,
 // math objects and encoded legacy operand strings are never modified.
 const cc=Array.from(r.children);
 if(cc.some(x=>x.namespaceURI!==ns||!['rPr','t'].includes(x.localName)))return null;
 const txt=cc.filter(x=>x.localName==='t').map(x=>x.textContent).join('');
 if(!hasBN(txt)||!/^[\u0980-\u09FF\u200C\u200D\s]+$/u.test(txt))return null;
 const rp=cc.find(x=>x.localName==='rPr'),rf=rp&&Array.from(rp.children).find(x=>x.namespaceURI===ns&&x.localName==='rFonts');
 return rf||null;
}
function accountFields(doc,stats){
 const index=fieldIndex(doc,W);
 stats.fields+=index.complex;stats.simpleFields+=index.simple;stats.nestedFields+=index.nested;
 stats.nativeMath+=doc.getElementsByTagNameNS(M,'oMath').length;
 stats.unbalancedFields+=index.issueCount;
 for(const [key,count] of index.kinds)stats.fieldKinds.set(key,(stats.fieldKinds.get(key)||0)+count);
 for(const [key,count] of index.switches)stats.fieldSwitches.set(key,(stats.fieldSwitches.get(key)||0)+count);
 for(const issue of index.issues)if(stats.fieldIssues.length<40)stats.fieldIssues.push(stats.currentPart+' · '+issue);
 return index;
}
function splitUnicodeText(s){
 // Only Bengali Unicode characters (plus joiners between Bengali text) are encoded.
 // Latin, Arabic digits, scientific punctuation and symbols keep their old font.
 const re=/[\u0980-\u09FF\u200C\u200D]+(?:[ \t]+[\u0980-\u09FF\u200C\u200D]+)*/gu;
 let i=0,parts=[];
 for(const m of s.matchAll(re)){if(!hasBN(m[0]))continue;if(m.index>i)parts.push({text:s.slice(i,m.index),bn:false});parts.push({text:m[0],bn:true});i=m.index+m[0].length;}
 if(i<s.length)parts.push({text:s.slice(i),bn:false});return parts;
}
function cached(stats,key,make){
 if(key.length<=400&&stats.conversionCache.has(key)){stats.reusedMappings++;return stats.conversionCache.get(key);}
 const value=make();
 if(key.length<=400&&stats.conversionCache.size<12000)stats.conversionCache.set(key,value);
 return value;
}
function convertB2U(s,opts,stats){
 const report=cached(stats,'b2u:'+String(!!opts.keepEnglish)+':'+s,()=>B.convertWithReport(s,'bijoy-to-unicode',{keepEnglish:opts.keepEnglish,nukta:'precomposed'}));
 report.unknown.forEach(x=>stats.unknown.add(x));stats.english+=report.keptEnglish.length;
 // Complement reverse validation: every Bengali span produced by decoding
 // legacy text is checked for a stable Unicode → Bijoy → Unicode cycle.
 // This is a diagnostic, not a proof of source-glyph or linguistic identity.
 for(const part of splitUnicodeText(report.text)){
  if(!part.bn)continue;
  stats.forwardChecks++;
  const check=encodeU2B(part.text,stats,true);
  if(!check.safe){stats.forwardFailures++;if(stats.forwardExamples.length<30)stats.forwardExamples.push(stats.currentPart+': '+s.slice(0,100)+' → '+part.text.slice(0,130)+' → '+check.restored.slice(0,130));}
 }
 return report.text;
}
function canonical(s){return s.normalize('NFC');}
// A second conservative source of review candidates: the n-gram model may
// miss a legitimate reorder. Only identical Bengali character multisets and
// unchanged base-letter order can reach this fallback. Exact reversible
// mapping is checked below, and the user must explicitly approve the change.
function reorderCandidate(source,restored){
 const a=canonical(source),b=canonical(restored);
 if(a===b||a.length>64||!/^\p{Script=Bengali}+$/u.test(a)||!/^\p{Script=Bengali}+$/u.test(b))return null;
 const nfd=x=>x.normalize('NFD'),base=x=>nfd(x).replace(/[\u09BC\u09BE-\u09CD\u09D7]/gu,'');
 if(Array.from(nfd(a)).sort().join('')!==Array.from(nfd(b)).sort().join('')||base(a)!==base(b))return null;
 return {source,candidate:b,before:AI.validityScore(a),after:AI.validityScore(b),reviewType:'manual'};
}
function encodeU2B(s,stats,silent=false){
 let outcome=cached(stats,'u2b:'+s,()=>{
  let fallback=null;
  // Try both compatible Bijoy mapping variants, but accept output only when
  // decoding it restores the exact canonically equivalent source text.
  for(const flavour of ['modern','classic']){
   const report=B.convertWithReport(s,'unicode-to-bijoy',{flavour});
   const restored=B.toUnicode(report.text,{keepEnglish:false,nukta:'precomposed'});
   const safe=report.unknown.length===0&&canonical(restored)===canonical(s);
   const result={text:safe?report.text:s,safe,restored,unknown:report.unknown,flavour};
   if(safe)return result;
   if(!fallback)fallback=result;
  }return fallback;
 });
 // An AI candidate is only a reorder of the original characters, validated by
 // exact reverse mapping. It is never applied without an explicit approval.
 if(!outcome.safe&&stats.aiEnabled&&AI&&!silent){
  const scored=AI.repair(s,outcome.restored);
  const suggestion=scored?{...scored,reviewType:'model'}:reorderCandidate(s,outcome.restored);
  if(suggestion){
   const verified=encodeU2B(suggestion.candidate,stats,true);
   if(verified.safe){
    if(stats.approvedRepairMap.get(s)===suggestion.candidate){
     stats.aiAppliedRepairs.set(s,{...suggestion,count:(stats.aiAppliedRepairs.get(s)?.count||0)+1});
     outcome=verified;
    }else if(stats.aiRepairs.size<50)stats.aiRepairs.set(s,{...suggestion,count:(stats.aiRepairs.get(s)?.count||0)+1});
   }
  }
 }
 if(!silent){
  stats.roundtrip++;
  if(outcome.safe&&outcome.flavour==='classic')stats.classicRescues++;
  if(!outcome.safe){
   outcome.unknown.forEach(x=>stats.unknown.add(x));
   stats.roundtripFailures++;if(stats.roundtripExamples.length<30)stats.roundtripExamples.push(stats.currentPart+': '+s.slice(0,130)+' → '+outcome.restored.slice(0,130));
  }
 }
 return outcome;
}
function encodeChunks(parts,stats){
 const out=[];
 function append(text,safe){if(!text)return;const last=out[out.length-1];if(last&&last.safe===safe)last.text+=text;else out.push({text,safe});}
 for(const part of parts){
  if(!part.bn){append(part.text,false);continue;}
  const whole=encodeU2B(part.text,stats,true);
  if(whole.safe){const enc=encodeU2B(part.text,stats);append(enc.text,true);continue;}
  // Keep only genuinely non-reversible words in Unicode. The rest of a
  // sentence no longer remains unconverted merely because of one bad word.
  const pieces=part.text.match(/\s+|\S+/gu)||[];
  if(pieces.length<2){const enc=encodeU2B(part.text,stats);append(enc.text,enc.safe);continue;}
  for(const token of pieces){
   if(/^\s+$/u.test(token)){append(token,false);continue;}
   const enc=encodeU2B(token,stats);append(enc.text,enc.safe);
   if(enc.safe)stats.fallbackWords++;
  }
 }
 return out;
}
function fontForText(fonts,txt,opts){
 const a=fonts.ascii||fonts.hAnsi||fonts.cs||fonts.eastAsia||'';
 const h=fonts.hAnsi||a;
 // ASCII and high-ANSI are separate OOXML slots. If one is legacy and the
 // other is not, classify according to the dominant encoded code range.
 const ascii=legacyName(a,opts.aliases),high=legacyName(h,opts.aliases);
 if(ascii||high){
  if(ascii&&high)return {source:a,legacy:true};
  if(ascii&&/^[\x00-\x7F\s]*$/u.test(txt))return {source:a,legacy:true};
  if(high&&!ascii&&/[^\x00-\x7F]/u.test(txt)&&!/^[\x00-\x7F]+$/u.test(txt))return {source:h,legacy:true,mixedSlots:/[A-Za-z]/u.test(txt)};
  if(ascii&&!high)return {source:a,legacy:true,mixedSlots:/[^\x00-\x7F\u0980-\u09FF]/u.test(txt)};
 }
 return {source:a,legacy:false};
}
function noteFont(stats,source,txt,legacy,opts){
 if(source)stats.allFonts.set(source,(stats.allFonts.get(source)||0)+1);
 if(opts.dir==='b2u'&&!legacy&&!hasBN(txt)&&/[†‡Š¨Öœ¤š›„¸ÿ÷¶µ]/u.test(txt)&&/[A-Za-z]/u.test(txt)&&txt.length>3){
  const guess=B.detectEncoding(txt);if(guess.kind==='bijoy'&&guess.confidence>=0.75){
   const key=source||'(inherited/unknown)';stats.unmappedFonts.set(key,(stats.unmappedFonts.get(key)||0)+1);
  }
 }
}
// Classifier is used only to suggest additional compatible source-font aliases.
// Never infer a font on a protected or known English/Unicode run.
function scanAI(stats,source,txt,legacy,opts){
 if(!stats.aiEnabled||opts.dir!=='b2u'||legacy||!source||source.length>100||/[,\u0000-\u001F<>]/u.test(source)||hasBN(txt)||txt.trim().length<4||!/[A-Za-z]/u.test(txt))return;
 if(/^(?:bcc|noto|solaiman|kalpurush|nikosh|shonar|nirmala|siyam|times|arial|calibri|cambria|aptos|courier|comic sans|symbol|wingdings|webdings|georgia|verdana|tahoma|helvetica|book antiqua|palatino|garamond|segoe|trebuchet|century|cascadia)/i.test(source))return;
 let item=stats.aiFonts.get(source);
 if(!item){if(stats.aiFonts.size>=300)return;item={font:source,scanned:0,high:0,distinct:new Set(),examples:[],max:0,marked:false};stats.aiFonts.set(source,item);}
 const val=txt.trim().slice(0,256);let score=stats.aiScoreCache.get(val);
 if(score===undefined){score=AI.legacyScore(val);if(stats.aiScoreCache.size<5000)stats.aiScoreCache.set(val,score);}
 stats.aiScanned++;item.scanned++;item.max=Math.max(item.max,score);
 if(score>=AI.threshold){
  item.high++;if(item.distinct.size<5)item.distinct.add(val);
  if(item.examples.length<3&&!item.examples.some(e=>e.text===val))item.examples.push({text:val,score});
  if(/[†‡Š¨Öœ¤š›„¸ÿ÷¶µ]/u.test(val))item.marked=true;
 }
}
function finalizeAI(stats){
 if(!stats.aiEnabled)return;
 stats.aiFontSuggestions=Array.from(stats.aiFonts.values()).filter(x=>x.high/x.scanned>=.6&&(x.distinct.size>=2||(x.marked&&x.max>=.995))).map(({distinct,...x})=>x);
 if(stats.aiFontSuggestions.length)stats.warnings.add(stats.aiFontSuggestions.length+' possible unrecognized Bijoy font(s) flagged by the local AI. Verify the font mapping before approving an alias.');
 if(stats.aiRepairs.size)stats.warnings.add(stats.aiRepairs.size+' possible character-order repair(s) flagged for model-assisted or manual review. Original text is retained until explicitly approved.');
}
async function processStory(doc,opts,stats,resolver){
 const runs=elements(doc,'r'),runInfo=new Map();
 stats.symbols+=elements(doc,'sym').length;stats.objects+=elements(doc,'object').length;
 const fieldIndexForStory=accountFields(doc,stats);
 stats.fieldInstructions+=elements(doc,'instrText').length+elements(doc,'delInstrText').length;
 stats.legacySymbol+=elements(doc,'sym').filter(x=>legacyName(attr(x,'font'),opts.aliases)).length;
 stats.unprocessedObjects+=elements(doc,'altChunk').length+elements(doc,'subDoc').length;
 let fieldFontChanged=false,scanCount=0;
 for(const r of runs){
  if(++scanCount%1200===0)await new Promise(resolve=>setTimeout(resolve,0));
  // WordprocessingML nested text boxes occasionally contain descendant runs.
  // Field depth only changes on the direct fldChar child.
  const instr=children(r,W,'instrText').concat(children(r,W,'delInstrText'));
  const field=fieldIndexForStory.protectedSet.has(r);
  const ts=runTexts(r),txt=ts.map(t=>t.textContent).join('');
  const fonts=resolver.run(r),classification=fontForText(fonts,txt,opts);
  const {source,legacy}=classification;
  if(txt.trim())noteFont(stats,source,txt,legacy,opts);
  if(classification.mixedSlots&&txt.trim()){
   stats.warnings.add('Ambiguous mixed legacy/non-legacy ASCII and high-ANSI font slots retained; inspect these examples.');
   if(stats.protectedExamples.length<20)stats.protectedExamples.push(stats.currentPart+' · mixed font slots · '+source+' · '+txt.slice(0,140));
   continue;
  }
  const sym=children(r,W,'sym');
  const eligibleFont=eligibleUnicodeFieldFont(r,W,fieldIndexForStory,opts);
  if(eligibleFont&&!legacy){
   let modified=aSet(eligibleFont,'cs',opts.target);
   for(const theme of ['cstheme','csTheme'])if(eligibleFont.hasAttributeNS(W,theme)){eligibleFont.removeAttributeNS(W,theme);modified=true;}
   if(modified){fieldFontChanged=true;stats.fieldFontUpdates++;stats.fonts++;recordFont(stats,source);}
  }
  
  // All equation instructions, results, native math and glyph-coded symbols remain byte-for-byte logical content.
  if(field||sym.length||children(r,W,'object').length||children(r,W,'drawing').length||children(r,W,'pict').length){
   if(legacy&&(txt.trim()||instr.length)) {
    stats.protectedLegacy++;recordFont(stats,source);
    if(stats.protectedExamples.length<20)stats.protectedExamples.push(stats.currentPart+' · '+source+' · '+(txt||instr.map(i=>i.textContent).join('')).slice(0,140));
   }
   if(opts.dir==='u2b'&&hasBN(txt)&&field)stats.protectedBangla++;
   // Field results and instructions must remain fully intact. Changing their font
   // can also change rendering of math operands, so report any unconverted text.
   continue;
  }
  if(!ts.length)continue;
  scanAI(stats,source,txt,legacy,opts);
  runInfo.set(r,{r,ts,txt,source,legacy,safe:safePlainRun(r),style:sameFormatKey(r),revision:ts[0].localName});
  if(ts.some(t=>t.localName==='delText'))stats.trackedRuns++;
 }
 let changed=fieldFontChanged;const handled=new Set();
 let processedCount=0;
 for(const r of runs){
  if(++processedCount%1200===0)await new Promise(resolve=>setTimeout(resolve,0));
  if(handled.has(r))continue;
  const inf=runInfo.get(r);if(!inf)continue;
  const {ts,source,legacy}=inf;
  if(opts.dir==='b2u'){
   if(legacy){
    // Decode contiguous legacy text as a single stream where Word has
    // divided a word at different font/run boundaries. Preserve every run;
    // distribute the decoded characters back to the existing text elements.
    const group=[inf];let next=r.nextElementSibling;
    if(inf.safe)while(next){
     if(next.namespaceURI===W&&next.localName==='proofErr'){next=next.nextElementSibling;continue;}
     const v=runInfo.get(next),last=group[group.length-1];
     if(!v||!v.safe||!v.legacy||v.revision!==inf.revision||handled.has(next))break;
     const sameStyle=v.style===last.style&&v.source===last.source;
     if(!sameStyle){
      const tail=last.txt.split(/\s/u).pop()||'',head=v.txt.split(/\s/u)[0]||'';
      if(!tail||!head||B.toUnicode(tail+head,{keepEnglish:opts.keepEnglish,nukta:'precomposed'})===B.toUnicode(tail,{keepEnglish:opts.keepEnglish,nukta:'precomposed'})+B.toUnicode(head,{keepEnglish:opts.keepEnglish,nukta:'precomposed'}))break;
     }
     group.push(v);next=next.nextElementSibling;
    }
    const original=group.map(x=>x.txt).join('');
    if(!original.trim()&&!hasBN(original)){for(const g of group){handled.add(g.r);changed=setRunFont(g.r,opts.target,g.source,stats)||changed;}continue;}
    const result=convertB2U(original,opts,stats);
    let pos=0,prefix='';
    for(let j=0;j<group.length;j++){
     const g=group[j];prefix+=g.txt;
     const following=group[j+1],different=following&&(g.style!==following.style||g.source!==following.source);
     let cut=result.length;
     if(following){
      if(different){
       const pref=B.toUnicode(prefix,{keepEnglish:opts.keepEnglish,nukta:'precomposed'});
       if(result.startsWith(pref))cut=pref.length;
       else{
        const suffix=B.toUnicode(original.slice(prefix.length),{keepEnglish:opts.keepEnglish,nukta:'precomposed'});
        if(result.endsWith(suffix))cut=result.length-suffix.length;
        else{
         // The grapheme spans incompatible formatting. Keep all decoded
         // characters in the document, use the closest safe split, and
         // explicitly report the visual-format ambiguity.
         cut=Math.min(result.length,pref.length);
         while(cut<result.length&&(/[\u09BC\u09BE-\u09CD\u09D7\u200C\u200D]/u.test(result[cut])||result[cut-1]==='্'))cut++;
         stats.boundary++;if(stats.boundaryExamples.length<20)stats.boundaryExamples.push(stats.currentPart+': '+g.txt.slice(-48)+' | '+following.txt.slice(0,48));
        }
       }
      }else{
       const pc=B.toUnicode(g.txt,{keepEnglish:opts.keepEnglish,nukta:'precomposed'});
       cut=Math.min(result.length,pos+pc.length);
       while(cut<result.length&&(/[\u09BC\u09BE-\u09CD\u09D7\u200C\u200D]/u.test(result[cut])||result[cut-1]==='্'||/[\uDC00-\uDFFF]/u.test(result[cut])))cut++;
      }
     }
     cut=Math.max(pos,Math.min(cut,result.length));let rest=result.slice(pos,cut);pos=cut;
     for(let i=0;i<g.ts.length;i++){
      const t=g.ts[i],take=i===g.ts.length-1?rest.length:Math.min(t.textContent.length,rest.length);
      const val=rest.slice(0,take);rest=rest.slice(take);
      if(val!==t.textContent){safelySetText(t,val);changed=true;}
     }
     handled.add(g.r);changed=setRunFont(g.r,opts.target,g.source,stats)||changed;
    }
    if(original!==result)stats.converted+=group.length;
   }else if(hasBN(inf.txt)){
    // Existing Unicode Bengali remains Unicode; only its font changes.
    if(norm(source)!==norm(opts.target)||norm(attr(child(child(r,'rPr'),'rFonts'),'cs'))!==norm(opts.target))changed=setRunFont(r,opts.target,source,stats)||changed;
   }
  }else{
   if(legacy&&!hasBN(inf.txt)){
    // Already Bijoy; normalize the explicit font without re-encoding its bytes.
    changed=setRunFont(r,opts.target,source,stats)||changed;continue;
   }
   if(!hasBN(inf.txt))continue;
   if(inf.safe&&splitUnicodeText(inf.txt).every(p=>p.bn)){
    const g=[inf];let nxt=r.nextElementSibling;
    while(nxt){
     if(nxt.namespaceURI===W&&nxt.localName==='proofErr'){nxt=nxt.nextElementSibling;continue;}
     const v=runInfo.get(nxt),last=g[g.length-1];
     if(!v||!v.safe||!hasBN(v.txt)||v.revision!==inf.revision||handled.has(nxt)||!splitUnicodeText(v.txt).every(p=>p.bn))break;
     const connector=/^[\u09BC\u09BE-\u09CD\u09D7\u200C\u200D]/u.test(v.txt)||/[্\u200C\u200D]$/u.test(last.txt);
     if(!connector&&v.style!==last.style)break;
     g.push(v);nxt=nxt.nextElementSibling;
    }
    if(g.length>1){
     const joined=g.map(a=>a.txt).join(''),trial=encodeU2B(joined,stats,true);
     if(trial.safe){
      const encoded=encodeU2B(joined,stats);
      let pos=0,prefix='';
      for(let i=0;i<g.length;i++){
       const v=g[i];prefix+=v.txt;
       let cut=encoded.text.length;
       if(i<g.length-1){
        const different=v.style!==g[i+1].style;
        const before=B.toBijoy(different?prefix:v.txt,{flavour:encoded.flavour});
        cut=Math.min(encoded.text.length,Math.max(pos,different?before.length:pos+before.length));
        if(different&&!encoded.text.startsWith(before)){
         stats.boundary++;if(stats.boundaryExamples.length<20)stats.boundaryExamples.push(stats.currentPart+': '+v.txt.slice(-48)+' | '+g[i+1].txt.slice(0,48));
        }
       }
       safelySetText(v.ts[0],encoded.text.slice(pos,cut));pos=cut;setRunFont(v.r,opts.target,v.source,stats);handled.add(v.r);
      }
      stats.converted+=g.length;changed=true;continue;
     }
    }
   }
   const parts=ts.flatMap(t=>splitUnicodeText(t.textContent));
   if(!inf.safe){
    // Preserve tabs, line breaks, and other non-text run children exactly. Create
    // new runs only when the Bengali text must use a different font.
    const allowed=['rPr','t','delText','tab','br','cr','noBreakHyphen','softHyphen','lastRenderedPageBreak'];
    if(!Array.from(r.children).every(x=>x.namespaceURI===W&&allowed.includes(x.localName))){
     stats.warnings.add('Some complex mixed-content runs were left intact; inspect them manually.');continue;
    }
    const textPlans=new Map(ts.map(t=>[t,encodeChunks(splitUnicodeText(t.textContent),stats)]));
    if(!Array.from(textPlans.values()).some(chunks=>chunks.some(c=>c.safe)))continue;
    const rp=child(r,'rPr');
    const createRun=()=>{const c=r.cloneNode(false);if(rp)c.append(rp.cloneNode(true));return c;};
    for(const node of Array.from(r.children)){
     if(node===rp)continue;
     if(['t','delText'].includes(node.localName)){
      for(const enc of textPlans.get(node)||[]){
       const c=createRun(),t=node.cloneNode(true);safelySetText(t,enc.text);c.append(t);
       if(enc.safe)setRunFont(c,opts.target,source,stats);
       r.parentNode.insertBefore(c,r);
      }
     }else{const c=createRun();c.append(node.cloneNode(true));r.parentNode.insertBefore(c,r);}
    }
    r.remove();changed=true;stats.converted++;continue;
   }
   const chunks=encodeChunks(parts,stats);
   if(!chunks.some(c=>c.safe))continue;
   if(chunks.length===1&&chunks[0].safe){
    safelySetText(ts[0],chunks[0].text);setRunFont(r,opts.target,source,stats);
   }else{
    // Copy the complete old formatting to each new run. Failed words and
    // English portions retain their original text and font.
    for(const enc of chunks){
     const clone=r.cloneNode(true),t=runTexts(clone)[0];
     safelySetText(t,enc.text);
     if(enc.safe)setRunFont(clone,opts.target,source,stats);
     r.parentNode.insertBefore(clone,r);
    }
    r.remove();
   }
   changed=true;stats.converted++;
  }
 }
 // Paragraph-mark font properties, assigned directly. Don't touch embedded objects
 // or the field/symbol runs that are protected above.
 if(opts.dir==='b2u'){
  for(const p of elements(doc,'p')){
   const rp=child(child(p,'pPr'),'rPr'),rf=child(rp,'rFonts');
   if(!rf)continue;
   for(const slot of fontSlots){const f=attr(rf,slot);if(legacyName(f,opts.aliases)){changed=aSet(rf,slot,opts.target)||changed;stats.fonts++;recordFont(stats,f);}}
  }
 }
 return changed;
}
function processNumbering(doc,opts,stats){
 let changed=false;
 for(const lvl of elements(doc,'lvl')){
  const rp=child(lvl,'rPr'),rf=child(rp,'rFonts'),lt=child(lvl,'lvlText');
  const fmt=attr(child(lvl,'numFmt'),'val'),code=attr(lt,'val');
  if(!rf||!lt)continue;
  if(fmt==='bullet'||/[\uE000-\uF8FF]/u.test(code))continue; // intentionally protect glyph-coded bullets
  const src=attr(rf,'ascii')||attr(rf,'hAnsi');
  const legacy=legacyName(src,opts.aliases);
  if(opts.dir==='b2u'&&legacy){
   // Preserve the %1..%9 placeholders exactly, decode only literal text.
   const result=code.split(/(%[1-9])/u).map(x=>/^%[1-9]$/.test(x)?x:convertB2U(x,opts,stats)).join('');
   changed=aSet(lt,'val',result)||changed;
   for(const slot of fontSlots){if(legacyName(attr(rf,slot),opts.aliases)){changed=aSet(rf,slot,opts.target)||changed;stats.fonts++;}}
   if(/\bbold\b/i.test(src)&&!/\bbold\b/i.test(opts.target))addBold(rp);
  }else if(opts.dir==='b2u'&&hasBN(code)){
   for(const slot of ['ascii','hAnsi','cs'])changed=aSet(rf,slot,opts.target)||changed;
  }else if(opts.dir==='u2b'&&hasBN(code)){
   let safe=true;
   const result=code.split(/(%[1-9])/u).map(x=>{if(/^%[1-9]$/.test(x)||!hasBN(x))return x;const enc=encodeU2B(x,stats);safe&&=enc.safe;return enc.text;}).join('');
   if(!safe)continue;
   changed=aSet(lt,'val',result)||changed;for(const slot of ['ascii','hAnsi','cs'])changed=aSet(rf,slot,opts.target)||changed;
  }
 }
 return changed;
}
// DrawingML rich text in editable text boxes, shapes, charts and SmartArt.
// Image pixels, vector image blobs, chart values and embedded object bytes
// are never edited.
function drawingText(doc,opts,stats,resolver){
 let changed=false;
 const ar=Array.from(doc.getElementsByTagNameNS(A,'r'));
 const da=(e,n)=>children(e,A,n)[0]||null;
 const af=(e,k)=>da(e,k)?.getAttribute('typeface')||'';
 function resolveDrawingFont(r){
  const rp=da(r,'rPr'),para=r.parentElement,def=da(da(para,'pPr'),'defRPr');
  let font=af(rp,'latin')||af(def,'latin')||af(rp,'cs')||af(def,'cs')||'';
  if(/^\+(mj|mn)-/.test(font))font=resolver.theme[font.replace('+mj','major').replace('+mn','minor')]||'';
  return font;
 }
 function setFont(r,source){
  let rp=da(r,'rPr');if(!rp){rp=r.ownerDocument.createElementNS(A,'a:rPr');r.insertBefore(rp,r.firstChild);}
  let did=false;
  // DrawingML font children must precede hyperlink and extLst. Insert fonts
  // according to Latin/EastAsian/complex-script ordering without touching geometry.
  for(const k of ['latin','cs']){
   let e=da(rp,k);
   if(!e){e=r.ownerDocument.createElementNS(A,'a:'+k);
    const after=new Set(k==='latin'?['ea','cs','sym','hlinkClick','hlinkMouseOver','extLst']:['sym','hlinkClick','hlinkMouseOver','extLst']);
    rp.insertBefore(e,Array.from(rp.children).find(x=>after.has(x.localName))||null);
   }
   if(e.getAttribute('typeface')!==opts.target){e.setAttribute('typeface',opts.target);did=true;}
  }
  if(/\bbold\b/i.test(source)&&!/\bbold\b/i.test(opts.target)&&!rp.hasAttribute('b'))rp.setAttribute('b','1');
  if(did){stats.fonts++;recordFont(stats,source);changed=true;}
 }
 for(const r of ar){
  const t=da(r,'t');if(!t)continue;
  // Do not change chart-data fields or formula-based math.
  const txt=t.textContent,source=resolveDrawingFont(r),legacy=legacyName(source,opts.aliases);
  noteFont(stats,source,txt,legacy,opts);
  if(!txt.trim())continue;
  scanAI(stats,source,txt,legacy,opts);
  if(opts.dir==='b2u'&&legacy){
   const value=convertB2U(txt,opts,stats);
   if(txt!==value){safelySetText(t,value);stats.converted++;stats.drawingRuns++;changed=true;}
   setFont(r,source);
  }else if(opts.dir==='b2u'&&hasBN(txt)){
   setFont(r,source);stats.drawingRuns++;
  }else if(opts.dir==='u2b'&&legacy&&!hasBN(txt)){setFont(r,source);}
  else if(opts.dir==='u2b'&&hasBN(txt)){
   const chunks=encodeChunks(splitUnicodeText(txt),stats);
   if(!chunks.some(c=>c.safe))continue;
   if(chunks.length===1&&chunks[0].safe){
    safelySetText(t,chunks[0].text);setFont(r,source);changed=true;stats.converted++;stats.drawingRuns++;
   }else{
    for(const enc of chunks){
     const c=r.cloneNode(true),ct=da(c,'t');
     safelySetText(ct,enc.text);if(enc.safe)setFont(c,source);r.parentNode.insertBefore(c,r);
    }
    r.remove();changed=true;stats.converted++;stats.drawingRuns++;
   }
  }
 }
 return changed;
}
function auditResidual(doc,opts,stats,resolver){
 for(const r of elements(doc,'r')){
  const ts=runTexts(r),txt=ts.map(t=>t.textContent).join('');if(!txt.trim())continue;
  const font=fontForText(resolver.run(r),txt,opts);
  if((opts.dir==='b2u'&&font.legacy&&!hasBN(txt))||(opts.dir==='u2b'&&hasBN(txt))){
   stats.residual++;if(stats.residualExamples.length<25)stats.residualExamples.push(stats.currentPart+' · '+font.source+' · '+txt.slice(0,100));
  }
 }
}
function textPayload(doc){
 const result=[];
 for(const [ns,names] of [[W_TRANS,['t','delText']],[W_STRICT,['t','delText']],[A_TRANS,['t']],[A_STRICT,['t']],[M_TRANS,['t']],[M_STRICT,['t']]]){
  for(const name of names)result.push([ns,name,Array.from(doc.getElementsByTagNameNS(ns,name),e=>e.textContent)]);
 }
 return JSON.stringify(result);
}
// A structural manifest ignores only text payload, permissible font properties,
// and the run wrappers necessary for mixed-script text. All remaining XML
// elements, attributes, field code text, relationship ids, geometry, page/table
// settings, tabs/breaks, symbols and objects must match exactly.
function structuralManifest(doc,numbering=false){
 const out=[];
 function walk(node){
  if(node.nodeType===3||node.nodeType===4){if(node.nodeValue.trim())out.push('T'+JSON.stringify(node.nodeValue));return;}
  if(node.nodeType!==1)return;
  const ns=node.namespaceURI||'',name=node.localName,w=isW(ns),a=isA(ns);
  if((w&&['t','delText','rPr','rFonts'].includes(name))||(a&&['t','rPr'].includes(name)))return;
  if((w||a)&&name==='r'){for(const c of node.childNodes)walk(c);return;}
  out.push('E'+ns+'|'+name);
  const attrs=Array.from(node.attributes).filter(x=>x.namespaceURI!=='http://www.w3.org/2000/xmlns/'&&!(numbering&&w&&name==='lvlText'&&x.localName==='val')).map(x=>[(x.namespaceURI||'')+'|'+x.localName,x.value]).sort((x,y)=>x[0].localeCompare(y[0]));
  if(attrs.length)out.push(JSON.stringify(attrs));
  for(const c of node.childNodes)walk(c);
  out.push('/');
 }
 walk(doc.documentElement);
 return out.join('\x1F');
}
function protectedContent(doc,opts){
 // Include math content and exact field code/symbol and OLE element trees.
 // Canonicalize namespace-qualified names so prefix serialization changes
 // cannot trigger a false violation.
 const all=[],permitted=new WeakSet();
 for(const ns of [W_TRANS,W_STRICT]){
  const index=fieldIndex(doc,ns);
  for(const r of index.fieldRuns){
   const rf=eligibleUnicodeFieldFont(r,ns,index,opts);if(rf)permitted.add(rf);
  }
 }
 function tree(node){
  if(node.nodeType===3||node.nodeType===4)return ['text',node.nodeValue];
  if(node.nodeType!==1)return null;
  return [node.namespaceURI||'',node.localName,Array.from(node.attributes).filter(x=>x.namespaceURI!=='http://www.w3.org/2000/xmlns/'&&!(permitted.has(node)&&isW(x.namespaceURI)&&['cs','cstheme','csTheme'].includes(x.localName))).map(x=>[(x.namespaceURI||'')+'|'+x.localName,x.value]).sort((a,b)=>a[0].localeCompare(b[0])),Array.from(node.childNodes).map(tree).filter(Boolean)];
 }
 for(const ns of [W_TRANS,W_STRICT]){
  for(const name of ['instrText','delInstrText','fldChar','sym','object','fldSimple']){
   all.push([ns,name,Array.from(doc.getElementsByTagNameNS(ns,name),tree)]);
  }
  // Same field parser as the conversion engine, with fresh validation
  // on the serialized XML. The complete protected run content is compared.
  all.push([ns,'fieldRuns',fieldIndex(doc,ns).fieldRuns.map(tree)]);
 }
 for(const ns of [M_TRANS,M_STRICT])for(const name of ['oMath','oMathPara'])all.push([ns,name,Array.from(doc.getElementsByTagNameNS(ns,name),tree)]);
 return JSON.stringify(all);
}
function zipManifest(zip){
 return new Map(Object.keys(zip.files).map(n=>{const f=zip.files[n];return [n,{dir:f.dir,crc:f._data?.crc32,bytes:f._data?.uncompressedSize}];}));
}
function normalizePart(target,base=''){
 if(!target||/[?#]/.test(target))throw new Error('Unsupported package relationship target: '+target);
 let t;try{t=decodeURIComponent(target);}catch(e){throw new Error('Invalid percent encoding in package relationship.');}
 if(t.includes('\\')||/^[a-z]+:/i.test(t))throw new Error('Unsafe package relationship target.');
 const chunks=(t.startsWith('/')?t.slice(1):base+t).split('/'),result=[];
 for(const chunk of chunks){if(!chunk||chunk==='.')continue;if(chunk==='..'){if(!result.length)throw new Error('Relationship target escapes the Word package.');result.pop();}else result.push(chunk);}
 return result.join('/');
}
const parentDir=part=>part.includes('/')?part.slice(0,part.lastIndexOf('/')+1):'';
const relationshipPart=part=>parentDir(part)+'_rels/'+part.slice(parentDir(part).length)+'.rels';
function parseRelationships(doc,part){
 const out=new Map();
 for(const rel of doc.getElementsByTagName('*'))if(rel.localName==='Relationship'&&rel.getAttribute('TargetMode')!=='External'){
  const type=(rel.getAttribute('Type')||'').split('/').pop();
  if(['officeDocument','styles','theme','numbering','glossaryDocument','header','footer','footnotes','endnotes','comments'].includes(type)){
   const target=normalizePart(rel.getAttribute('Target'),parentDir(part));
   if(!out.has(type))out.set(type,target);
  }
 }return out;
}
function discoverParts(zip,ct,mainName){
 const names=Object.keys(zip.files),overrides=new Map();
 for(const e of ct.getElementsByTagName('*'))if(e.localName==='Override')overrides.set(normalizePart(e.getAttribute('PartName')||'/'),e.getAttribute('ContentType')||'');
 const mainType=overrides.get(mainName)||'';
 if(/macroenabled/i.test(mainType)||names.some(n=>/vbaProject\.bin$/i.test(n)))throw new Error('Macro-enabled documents are not supported. Save as .docx first.');
 if(mainType&&!/wordprocessingml\.document\.main\+xml$/i.test(mainType))throw new Error('The package main part is not a Word DOCX document.');
 const stories=names.filter(n=>{
  if(!n.toLowerCase().endsWith('.xml'))return false;
  const type=overrides.get(n)||'';
  return n===mainName||/wordprocessingml\.(?:document(?:\.main|\.glossary)?|header|footer|footnotes|endnotes|comments)\+xml$/i.test(type)
    ||/^word\/(?:document|header[^/]*|footer[^/]*|footnotes|endnotes|comments\d*|glossary\/document)\.xml$/i.test(n);
 });
 const numberings=names.filter(n=>/wordprocessingml\.numbering\+xml$/i.test(overrides.get(n)||'')||/^word\/(?:glossary\/)?numbering\.xml$/i.test(n));
 const drawings=names.filter(n=>/drawingml\.(?:chart|diagramData|diagramDrawing)\+xml$/i.test(overrides.get(n)||'')||(/^(?:word\/(?:charts|diagrams)\/)[^/]+\.xml$/i.test(n)&&!/style|color/i.test(n)));
 return {stories,numberings,drawings,overrides};
}
async function convertDocument(input,opts,onProgress=()=>{}){
 if(!opts.target?.trim())throw new Error('Enter an output font name.');
 if(!['b2u','u2b'].includes(opts.dir))throw new Error('Select a conversion direction.');
 opts={...opts,target:opts.target.trim(),aliases:opts.aliases instanceof Set?opts.aliases:new Set((opts.aliases||'').split(',').map(norm).filter(Boolean))};
 if(opts.target.length>100||/[\u0000-\u001F<>]/u.test(opts.target))throw new Error('Invalid output font name.');
 if(opts.dir==='b2u'&&legacyName(opts.target,opts.aliases))throw new Error('Select a Unicode output font.');
 const stats=statsInit();
 stats.aiEnabled=opts.ai!==false&&!!AI;
 if(stats.aiEnabled&&opts.approvedRepairs instanceof Map)stats.approvedRepairMap=new Map(opts.approvedRepairs);
 if(opts.ai!==false&&!AI)stats.warnings.add('Local AI model unavailable; deterministic converter and integrity checks still run.');
 onProgress(4,'Checking Word package integrity…');
 const zip=await JSZip.loadAsync(input);
 if(!zip.file('[Content_Types].xml')||!zip.file('_rels/.rels'))throw new Error('This is not a supported .docx Word package.');
 if(zip.file('word/vbaProject.bin'))throw new Error('Macro-enabled documents are not supported. Save as .docx first.');
 const names=Object.keys(zip.files);
 if(names.some(n=>n.startsWith('_xmlsignatures/')))throw new Error('Digitally signed documents are not supported; conversion would invalidate the signature.');
 if(names.some(n=>zip.files[n].unsafeOriginalName&&zip.files[n].unsafeOriginalName!==n))throw new Error('Unsafe archive paths detected. Save a clean .docx copy in Word.');
 if(names.length>15000)throw new Error('Word package exceeds the safe entry count.');
 const total=names.reduce((n,k)=>n+(zip.files[k]._data?.uncompressedSize||0),0);
 if(total>250*1024*1024)throw new Error('Uncompressed document exceeds the safe processing limit (250 MB).');
 const before=zipManifest(zip);
 // Reject ambiguous duplicate archive records/split archives. ZIP64 values
 // above the entry cap cannot be safely handled by this converter.
 const raw=input instanceof ArrayBuffer?new Uint8Array(input):new Uint8Array(input.buffer,input.byteOffset||0,input.byteLength);
 const dv=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
 let eocd=-1;
 for(let i=raw.length-22;i>=Math.max(0,raw.length-65557);i--)if(dv.getUint32(i,true)===0x06054b50&&i+22+dv.getUint16(i+20,true)===raw.length){eocd=i;break;}
 if(eocd<0)throw new Error('Invalid ZIP central-directory terminator.');
 if(dv.getUint16(eocd+4,true)||dv.getUint16(eocd+6,true)||dv.getUint16(eocd+8,true)!==dv.getUint16(eocd+10,true))throw new Error('Split ZIP packages are not supported.');
 const archiveCount=dv.getUint16(eocd+10,true);
 if(archiveCount===65535||archiveCount!==before.size)throw new Error('Duplicate or unsupported ZIP entry records detected.');
 // CRC validation is streamed per entry rather than eagerly inflating
 // every ZIP member multiple times. Unchanged parts are still compared
 // byte-for-byte, and all changed parts are reopened and checked.
 onProgress(7,'Starting verified package reader…');
 const integrity=await integrityRuntime();stats.integrityEngine=integrity.name;
 const sourceZip=await JSZip.loadAsync(input),sourceChecked=new Set(),readCache=new Map();
 async function sourceBytes(name){
  const original=before.get(name),entry=sourceZip.file(name);
  if(!entry||!original)throw new Error('Missing package part: '+name);
  const bytes=await entry.async('uint8array');
  if(!sourceChecked.has(name)){
   if(bytes.length!==original.bytes||(integrity.crc(bytes)>>>0)!==(original.crc>>>0))throw new Error('Source ZIP checksum failed: '+name+'. No output released.');
   sourceChecked.add(name);
  }
  return bytes;
 }
 async function sourceXml(name){
  if(!readCache.has(name))readCache.set(name,readXmlBytes(await sourceBytes(name),name));
  return readCache.get(name);
 }
 const ct=await sourceXml('[Content_Types].xml');
 const rootRels=parseRelationships(await sourceXml('_rels/.rels'),'');
 const mainName=rootRels.get('officeDocument');
 if(!mainName||!sourceZip.file(mainName))throw new Error('Word main document relationship is missing or invalid.');
 const {stories,numberings,drawings,overrides}=discoverParts(zip,ct,mainName);
 const parts=[...new Set([...stories,...numberings,...drawings])];
 const owners=new Map();
 async function ownerResources(owner){
  if(owners.has(owner))return owners.get(owner);
  const relationship=relationshipPart(owner),rels=sourceZip.file(relationship)?parseRelationships(await sourceXml(relationship),owner):new Map();
  const base=parentDir(owner);
  const styleName=rels.get('styles')||(sourceZip.file(base+'styles.xml')?base+'styles.xml':null);
  const themeName=rels.get('theme')||(sourceZip.file(base+'theme/theme1.xml')?base+'theme/theme1.xml':sourceZip.file('word/theme/theme1.xml')?'word/theme/theme1.xml':null);
  const resources={style:styleName?await sourceXml(styleName):null,theme:themeName?await sourceXml(themeName):null};
  owners.set(owner,resources);return resources;
 }
 const glossaries=stories.filter(n=>/document\.glossary\+xml$/i.test(overrides.get(n)||'')||/\/glossary\/document\.xml$/i.test(n));
 async function resolverFor(name,doc){
  const owner=glossaries.find(n=>name.startsWith(parentDir(n)))||mainName;
  const resources=await ownerResources(owner);
  selectNamespaces(doc);return stylesResolver(resources.style,resources.theme);
 }
 const changedParts=new Map();
 stats.storyParts=stories.length;
 stats.media=names.filter(n=>/^word\/media\/.+/.test(n)&&!zip.files[n].dir).length;
 for(let i=0;i<parts.length;i++){
  const name=parts[i];stats.currentPart=name;
  onProgress(12+58*i/Math.max(1,parts.length),'Converting '+name.split('/').pop()+'…');
  await new Promise(r=>setTimeout(r,0));
  const doc=readXmlBytes(await sourceBytes(name),name);selectNamespaces(doc);
  const numbering=numberings.includes(name),story=stories.includes(name);
  const structure=structuralManifest(doc,numbering),protectedOriginal=protectedContent(doc,opts);
  let dirty=false;
  if(numbering)dirty=processNumbering(doc,opts,stats);
  else{
   const resolver=await resolverFor(name,doc);
   if(story)dirty=await processStory(doc,opts,stats,resolver);
   dirty=drawingText(doc,opts,stats,resolver)||dirty;
   if(story)auditResidual(doc,opts,stats,resolver);
  }
  if(dirty){
   const payload=textPayload(doc),output=utf8Xml(doc),check=readXmlBytes(output,name);selectNamespaces(check);
   if(structuralManifest(check,numbering)!==structure)throw new Error('Safety check failed: document structure changed in '+name+'. No modified file was released.');
   if(protectedContent(check,opts)!==protectedOriginal)throw new Error('Safety check failed: a field, formula, symbol or embedded object changed in '+name+'. No modified file was released.');
   if(textPayload(check)!==payload)throw new Error('Safety check failed: text payload did not survive serialization in '+name+'.');
   changedParts.set(name,output);
   zip.file(name,output,{binary:true,createFolders:false});stats.parts++;stats.partNames.push(name);
  }
 }
 finalizeAI(stats);
 if(stats.protectedLegacy)stats.warnings.add(stats.protectedLegacy+' legacy-font run(s) inside fields/equations or protected objects retained to preserve formulas and glyphs.');
 if(stats.protectedBangla)stats.warnings.add(stats.protectedBangla+' Unicode Bangla field-result run(s) retained to preserve the field.');
 if(stats.legacySymbol)stats.warnings.add(stats.legacySymbol+' legacy-font glyph-coded symbol(s) retained: converting the font alone could change the glyph.');
 if(stats.unbalancedFields)stats.warnings.add(stats.unbalancedFields+' orphan, malformed or unclosed field marker/instruction issue(s). Affected content was protected.');
 if(stats.unprocessedObjects)stats.warnings.add(stats.unprocessedObjects+' linked/alternate-content object(s) were not converted because the content may exist outside the Word story.');
 if(stats.boundary)stats.warnings.add(stats.boundary+' grapheme(s) crossing different formatting boundaries: decoded in context; visually inspect these boundaries.');
 if(stats.unknown.size)stats.warnings.add('Unmapped characters were retained. Review the character list below.');
 if(stats.forwardFailures)stats.warnings.add(stats.forwardFailures+' decoded Bengali span(s) failed the forward stability check. Inspect the audit before using the result.');
 if(stats.roundtripFailures)stats.warnings.add(stats.roundtripFailures+' Unicode→Bijoy check(s) could not be reversed exactly. Original Unicode text and font were retained for those chunks.');
 if(stats.residual)stats.warnings.add(stats.residual+' visible text run(s) still contain source encoding or protected Unicode; review their locations.');
 if(stats.unmappedFonts.size)stats.warnings.add('Possible additional legacy fonts detected. They were not guessed or converted. Add confirmed SutonnyMJ-compatible names in Advanced font settings.');
 if(!stats.converted&&!stats.fonts)stats.warnings.add('No matching Bengali text/font changes found. Check conversion direction and source font names.');
 onProgress(73,'Packing the converted Word document…');
 const output=await zip.generateAsync({type:'uint8array',compression:'DEFLATE',compressionOptions:{level:3}},m=>onProgress(73+15*m.percent/100,'Packing the converted Word document…'));
 onProgress(89,'Reopening output and checking protected content…');
 const reopened=await JSZip.loadAsync(output);
 const final=zipManifest(reopened);
 if(before.size!==final.size||Array.from(before.keys()).some(n=>!final.has(n)))throw new Error('Safety check failed: ZIP entries were added or removed. No modified file was released.');
 for(const [name,original] of before){
  const after=final.get(name);
  if(original.dir!==after.dir)throw new Error('Safety check failed: archive entry type changed in '+name);
  if(!original.dir){
   const b=await reopened.file(name).async('uint8array');
   if(b.length!==after.bytes||(integrity.crc(b)>>>0)!==(after.crc>>>0))throw new Error('Output ZIP checksum failed: '+name+'. No output released.');
   if(changedParts.has(name)){
    // Serialized bytes were structurally and field-verified immediately
    // after XML parsing. Exact byte identity after reopening proves that
    // the verified XML survived packaging without doing a third DOM parse.
    if(!integrity.equal(changedParts.get(name),b))throw new Error('Safety check failed: verified XML payload changed in '+name);
    stats.verifiedParts++;
   }else{
    if(original.crc!==after.crc||original.bytes!==after.bytes)throw new Error('Safety check failed: protected package entry changed: '+name);
    const a=await sourceBytes(name);
    if(!integrity.equal(a,b))throw new Error('Safety check failed: unchanged package entry is not byte-identical: '+name);
   }
  }
  stats.verifiedEntries++;
 }
 onProgress(100,'Conversion and integrity verification complete');
 return {output,stats};
}
let conversionQueue=Promise.resolve();
function queuedConvert(input,opts,onProgress){const task=conversionQueue.then(()=>convertDocument(input,opts,onProgress));conversionQueue=task.catch(()=>{});return task;}
window.BijoyDocxConverter={convertDocument:queuedConvert,version:'4.1.0',integrityRuntime:async()=>({engine:(await integrityRuntime()).name})};
const fontSets={b2u:['BCC Purno','Noto Sans Bengali','SolaimanLipi','Kalpurush','Nikosh','Shonar Bangla','Nirmala UI','Siyam Rupali'],u2b:['SutonnyMJ','SutonnyMJ Bold','SutonnyOMJ','SulekhaMJ','SushreeMJ','Li Alinur Subas ANSI V2']};
let file=null,busy=false,downloadUrl=null,reportUrl=null,downloadWarnings=0,direction='b2u',fontByDir={b2u:'BCC Purno',u2b:'SutonnyMJ'};
const approvedRepairs=new Map();const approvedAliases=new Set();
function resetApprovals(){approvedRepairs.clear();const aliases=$('aliases').value.split(',').map(s=>s.trim()).filter(s=>s&&!approvedAliases.has(norm(s)));$('aliases').value=aliases.join(', ');approvedAliases.clear();}
function cleanResult(){downloadWarnings=0;if(downloadUrl){URL.revokeObjectURL(downloadUrl);downloadUrl=null;}if(reportUrl){URL.revokeObjectURL(reportUrl);reportUrl=null;}$('download').hidden=true;$('report-download').hidden=true;$('status').hidden=true;$('progress').hidden=true;}
function fontOptions(){const d=$('fonts');d.replaceChildren();for(const f of fontSets[direction]){const o=document.createElement('option');o.value=f;d.append(o);} $('target').value=fontByDir[direction];$('source-label').textContent=direction==='b2u'?'Source: auto-detect recognized Bijoy fonts, including SutonnyMJ.':'Source: Unicode Bangla characters, including BCC Purno.';$('english').disabled=direction!=='b2u';$('field-fonts').disabled=direction!=='b2u';}
fontOptions();
function showError(msg){const s=$('status');s.className='status error';s.hidden=false;s.replaceChildren();s.textContent=msg;}
function setFile(f){
 if(busy)return;resetApprovals();cleanResult();file=null;$('selected').hidden=true;$('convert').disabled=true;
 if(!f)return;if(!/\.docx$/i.test(f.name)){showError('Please select a .docx Word file.');return;}
 if(f.size>20*1024*1024){showError('This file is larger than the 20 MB limit.');return;}
 if(!f.size){showError('This file is empty.');return;}
 file=f;$('filename').textContent=f.name;$('filesize').textContent=(f.size/1024/1024).toFixed(2)+' MB';$('selected').hidden=false;$('convert').disabled=false;
}
$('choose').addEventListener('click',e=>{e.stopPropagation();if(!busy)$('file').click();});
$('drop').addEventListener('click',()=>{if(!busy)$('file').click();});
$('drop').addEventListener('keydown',e=>{if(e.target===$('drop')&&(e.key==='Enter'||e.key===' ')){e.preventDefault();if(!busy)$('file').click();}});
$('file').addEventListener('change',e=>{setFile(e.target.files[0]);e.target.value='';});
for(const ev of ['dragenter','dragover'])$('drop').addEventListener(ev,e=>{e.preventDefault();if(!busy)$('drop').classList.add('over');});
for(const ev of ['dragleave','drop'])$('drop').addEventListener(ev,e=>{e.preventDefault();$('drop').classList.remove('over');});
$('drop').addEventListener('drop',e=>{if(e.dataTransfer.files.length>1){showError('Choose one .docx file at a time.');return;}setFile(e.dataTransfer.files[0]);});
$('remove').addEventListener('click',()=>setFile(null));
document.querySelectorAll('input[name=direction]').forEach(el=>el.addEventListener('change',()=>{fontByDir[direction]=$('target').value;direction=el.value;resetApprovals();fontOptions();cleanResult();}));
for(const id of ['target','aliases','english','strict','field-fonts','ai-review'])$(id).addEventListener('input',()=>cleanResult());
function progress(n,msg){$('progress').hidden=false;$('bar').style.width=Math.max(0,Math.min(100,n))+'%';$('progress-text').textContent=Math.floor(n)+'% · '+msg;$('bar').parentElement.setAttribute('aria-valuenow',Math.floor(n));}
function reportText(stats,seconds){
 const byFont=map=>Array.from(map,([f,n])=>f+': '+n).sort((a,b)=>a.localeCompare(b));
 return [
  'BIJOY DOCX CONVERTER — INTEGRITY AUDIT (v4.1 AI)',
  'Status: '+(stats.warnings.size?'PACKAGE VERIFIED; REVIEW REQUIRED':'PACKAGE VERIFIED; NO ISSUES FLAGGED'),
  'Conversion: '+(direction==='b2u'?'Bijoy to Unicode':'Unicode to Bijoy'),
  'Output font: '+$('target').value,
  'File: '+(file?.name||''),'Time: '+seconds+' seconds','Integrity runtime: '+stats.integrityEngine,
  'ZIP entries integrity-checked (unchanged entries byte-compared): '+stats.verifiedEntries,
  'Changed XML parts reopened and structurally checked: '+stats.verifiedParts,
  'Story parts scanned: '+stats.storyParts,'Field instructions protected: '+stats.fieldInstructions,
  'Verified non-font formatting updates: '+stats.formatChecks,'Unicode field-result font-only updates: '+stats.fieldFontUpdates,'Complex field starts: '+stats.fields,'Simple fields: '+stats.simpleFields,'Nested fields: '+stats.nestedFields,'Native OMML math objects: '+stats.nativeMath,
  '', 'WORD FIELD TYPES',...byFont(stats.fieldKinds), 'EQ / formula switches (inventory only; never edited)',...byFont(stats.fieldSwitches),
  ...(stats.fieldIssues.length?['Field parser review:',...stats.fieldIssues]:[]),
  '', 'Symbol glyphs: '+stats.symbols,
  'Media files: '+stats.media,'Embedded objects: '+stats.objects,'Editable drawing text runs: '+stats.drawingRuns,
  'Tracked deletion text runs scanned: '+stats.trackedRuns,'Text runs converted: '+stats.converted,
  'Font updates: '+stats.fonts,'Bijoy→Unicode stability checks: '+stats.forwardChecks,'Bijoy→Unicode stability failures: '+stats.forwardFailures,'Unicode→Bijoy round-trip checks: '+stats.roundtrip,
  'Round-trip failures retained in Unicode: '+stats.roundtripFailures,'Safe words recovered from failing larger chunks: '+stats.fallbackWords,'Classic mapping recoveries: '+stats.classicRescues,'Cached conversion lookups: '+stats.reusedMappings,'Residual source-encoding text runs: '+stats.residual,
  '', 'LOCAL AI REVIEW',
  'Model enabled: '+stats.aiEnabled,'Unknown-font text fragments scored: '+stats.aiScanned,
  'Possible extra font aliases: '+stats.aiFontSuggestions.length,'Character-order suggestions: '+stats.aiRepairs.size,
  'User-approved repair occurrences: '+Array.from(stats.aiAppliedRepairs.values()).reduce((sum,x)=>sum+x.count,0),
  ...stats.aiFontSuggestions.map(x=>x.font+' · '+x.high+'/'+x.scanned+' high-scoring fragments · max score '+x.max.toFixed(3)+' · '+x.examples.map(e=>e.text).join(' | ')),
  ...Array.from(stats.aiRepairs.values(),x=>x.source+' → '+x.candidate+' · model scores '+x.before.toFixed(3)+' → '+x.after.toFixed(3)+' · '+x.count+' occurrence(s) · '+(x.reviewType==='manual'?'MANUAL REVIEW CANDIDATE':'MODEL-SCORED SUGGESTION')+' · NOT APPLIED'),
  ...Array.from(stats.aiAppliedRepairs.values(),x=>x.source+' → '+x.candidate+' · '+x.count+' occurrence(s) · USER APPROVED'),
  'Scores are model outputs, not probabilities of correctness. No AI suggestion changes text without approval.',
  '', 'REVIEW',...(stats.warnings.size?stats.warnings:['No issues flagged.']),
  ...(stats.protectedExamples.length?['','Protected legacy examples:',...stats.protectedExamples]:[]),
  ...(stats.forwardExamples.length?['','Forward stability failure examples:',...stats.forwardExamples]:[]),
  ...(stats.roundtripExamples.length?['','Round-trip failure examples:',...stats.roundtripExamples]:[]),
  ...(stats.boundaryExamples.length?['','Formatting-boundary examples:',...stats.boundaryExamples]:[]),
  ...(stats.residualExamples.length?['','Residual source-encoding examples:',...stats.residualExamples]:[]),
  ...(stats.unmappedFonts.size?['','Possible extra legacy font names:',...byFont(stats.unmappedFonts)]:[]),
  '', 'FONT INVENTORY (effective fonts)',...byFont(stats.allFonts),
  '', 'SOURCE FONTS CHANGED / PROTECTED',...byFont(stats.sourceFonts),
  '', 'UPDATED XML PARTS',...stats.partNames,
  'Unmapped characters: '+(Array.from(stats.unknown).join(' ')||'None reported'),
  '', 'Note: Integrity checks establish package structure and protected content, not universal linguistic or visual equivalence. Font metrics may change pagination.'
 ].join('\n');
}
function aiReviewUi(stats,container){
 if(!stats.aiEnabled)return;
 const box=document.createElement('div');box.className='ai-results';
 const title=document.createElement('strong');title.textContent='Local AI review';box.append(title);
 const count=document.createElement('small');count.textContent=stats.aiScanned+' unknown-font fragments examined · '+stats.aiFontSuggestions.length+' font suggestions · '+stats.aiRepairs.size+' character-order suggestions';box.append(count);
 const approval=document.createElement('small');approval.textContent='Review before approving. Approved changes apply to all matching occurrences in this document on the next conversion. AI scores are not guarantees.';box.append(approval);
 for(const x of stats.aiFontSuggestions){
  const row=document.createElement('div');row.className='ai-item';
  const h=document.createElement('b');h.textContent=x.font+' · '+x.high+'/'+x.scanned+' high-scoring fragments';row.append(h);
  const desc=document.createElement('small');desc.textContent=x.examples.map(e=>e.text+' → '+B.toUnicode(e.text,{keepEnglish:false,nukta:'precomposed'})).join(' | ');row.append(desc);
  const btn=document.createElement('button');btn.type='button';btn.textContent='Confirm compatible Bijoy font';
  btn.addEventListener('click',()=>{if(!window.confirm('Only approve if this exact font uses SutonnyMJ-compatible Bijoy encoding. All matching runs may be converted. Continue?'))return;
   const names=$('aliases').value.split(',').map(s=>s.trim()).filter(Boolean);if(!names.some(n=>norm(n)===norm(x.font))){names.push(x.font);approvedAliases.add(norm(x.font));}$('aliases').value=names.join(', ');btn.disabled=true;btn.textContent='Approved — click Convert again';$('download').hidden=true;});
  row.append(btn);box.append(row);
 }
 for(const x of stats.aiRepairs.values()){
  const row=document.createElement('div');row.className='ai-item';
  const h=document.createElement('b');h.textContent=x.source+' → '+x.candidate;row.append(h);
  const desc=document.createElement('small');desc.textContent=x.count+' occurrence(s) · score '+x.before.toFixed(3)+' → '+x.after.toFixed(3)+' · '+(x.reviewType==='manual'?'Manual review: model confidence below threshold':'Model-scored')+' · exact character reorder';row.append(desc);
  const btn=document.createElement('button');btn.type='button';btn.textContent='Approve exact reorder';
  btn.addEventListener('click',()=>{if(!window.confirm('Approve this exact character reorder for all identical tokens in the current document?'))return;approvedRepairs.set(x.source,x.candidate);btn.disabled=true;btn.textContent='Approved — click Convert again';$('download').hidden=true;});
  row.append(btn);box.append(row);
 }
 if(stats.aiAppliedRepairs.size){const a=document.createElement('small');a.textContent='Approved repairs applied: '+Array.from(stats.aiAppliedRepairs.values()).reduce((sum,x)=>sum+x.count,0)+' occurrence(s). See audit.';box.append(a);}
 container.append(box);
}
function reportUi(stats,seconds){
 const s=$('status');s.replaceChildren();s.hidden=false;s.className='status'+(stats.warnings.size?' warn':'');
 const h=document.createElement('strong');h.textContent=stats.warnings.size?($('strict').checked?'Package verified — DOCX blocked pending review':'Package verified — review flagged items'):'Conversion complete — integrity verified';s.append(h);
 const grid=document.createElement('div');grid.className='result-grid';
 for(const [label,value] of [['Text runs converted',stats.converted],['Font updates',stats.fonts],['Entries verified',stats.verifiedEntries]]){
  const d=document.createElement('div');d.className='metric';const b=document.createElement('b');b.textContent=value;const t=document.createElement('span');t.textContent=label;d.append(b,t);grid.append(d);
 }s.append(grid);
 const summary=document.createElement('div');summary.textContent=stats.fieldInstructions+' field instructions · '+stats.symbols+' symbols · '+stats.media+' media files · '+stats.objects+' embedded objects protected · '+seconds+' s';
 const fieldSummary=document.createElement('div');fieldSummary.className='field-summary';
 fieldSummary.textContent='Word fields: '+(stats.fields+stats.simpleFields)+' · EQ: '+(stats.fieldKinds.get('EQ')||0)+' · Native math: '+stats.nativeMath+' · '+stats.integrityEngine;
 s.append(fieldSummary);s.append(summary);
 if(stats.warnings.size){const review=document.createElement('p');review.textContent='Review the audit before publishing. '+($('strict').checked?'Disable strict mode and reconvert only if the remaining warnings are acceptable.':'Downloading this flagged document requires confirmation.');s.append(review);}
 aiReviewUi(stats,s);
 const details=document.createElement('details');details.open=stats.warnings.size>0;const title=document.createElement('summary');title.textContent='Conversion report';details.append(title);
 const p=document.createElement('pre');p.textContent=reportText(stats,seconds);details.append(p);s.append(details);
 reportUrl=URL.createObjectURL(new Blob([p.textContent],{type:'text/plain;charset=utf-8'}));
 $('report-download').href=reportUrl;$('report-download').download=file.name.replace(/\.docx$/i,'')+'_Conversion_Audit.txt';$('report-download').hidden=false;
}
$('download').addEventListener('click',e=>{
 if(!downloadUrl||$('download').hidden){e.preventDefault();return;}
 if(downloadWarnings&&!window.confirm('This document has '+downloadWarnings+' review warning(s). Check the conversion report and verify the document in Word. Download for review anyway?'))e.preventDefault();
});
$('convert').addEventListener('click',async()=>{
 if(!file||busy)return;cleanResult();
 const target=$('target').value.trim();if(!target){showError('Please enter an output font name.');return;}
 if(direction==='b2u'&&legacyName(target,new Set())){showError('Choose a Unicode font as the output font.');return;}
 if(direction==='u2b'&&fontSets.b2u.some(f=>norm(f)===norm(target))){showError('Choose a Bijoy-compatible ANSI font as the output font.');return;}
 busy=true;const start=performance.now();$('convert-label').textContent='Converting…';$('convert').disabled=true;
 document.querySelectorAll('button,input').forEach(e=>{e.dataset.prevDisabled=String(e.disabled);e.disabled=true;});
 try{
  const {output,stats}=await queuedConvert(await file.arrayBuffer(),{dir:direction,target,aliases:$('aliases').value,keepEnglish:$('english').checked,fieldFonts:$('field-fonts').checked,ai:$('ai-review').checked,approvedRepairs:new Map(approvedRepairs)},progress);
  downloadUrl=URL.createObjectURL(new Blob([output],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}));
  downloadWarnings=stats.warnings.size;
  $('download').href=downloadUrl;$('download').download=file.name.replace(/\.docx$/i,'')+(direction==='b2u'?'_Unicode':'_Bijoy')+'.docx';$('download').hidden=$('strict').checked&&stats.warnings.size>0;
  reportUi(stats,((performance.now()-start)/1000).toFixed(2));
 }catch(e){showError(e instanceof Error?e.message:String(e));$('progress').hidden=true;}
 finally{busy=false;document.querySelectorAll('button,input').forEach(e=>{e.disabled=e.dataset.prevDisabled==='true';delete e.dataset.prevDisabled;});$('convert').disabled=!file;$('convert-label').textContent='Convert file';}
});
})();
