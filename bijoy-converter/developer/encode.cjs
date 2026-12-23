const fs=require('fs');const B=(()=>{global.window=global;require('../lib/bijoy-engine.js');return global.BijoyEngine;})();
const p=__dirname, d=JSON.parse(fs.readFileSync(p+'/fragments.json','utf8'));
for(const split of ['train','test']){
 const pairs=[];
 for(const bn of d[split].bn){
  const legacy=B.toBijoy(bn,{flavour:'modern'});
  if(legacy.length>=4&&!/[\u0980-\u09ff]/u.test(legacy)&&B.toUnicode(legacy,{keepEnglish:false,nukta:'precomposed'}).normalize('NFC')===bn.normalize('NFC'))pairs.push(legacy);
 }
 d[split].bijoy=[...new Set(pairs)];
 console.log(split,'bijoy distinct reversible fragments',d[split].bijoy.length)
}
fs.writeFileSync(p+'/training.json',JSON.stringify(d))
