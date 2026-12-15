import {payroll,tablaConvenio,CATS} from '../GT/payroll.js';
import assert from 'node:assert/strict';
const round=n=>Math.round(n*100)/100;
let total=0;
for(let year=2026;year<=2030;year++){
 for(const cat of Object.keys(CATS)){
  for(let m=0;m<12;m++){
   const p={cat,computo:year===2026?162:148.5};
   const a=payroll(p,year,m,{hTot:120}),b=payroll(p,year,m,{hTot:178,hNoct:16,hFin:40,respOn:true,respH:120,outside:[{name:'B',hours:6,night:1,fin:0,km:50,plus:10}]});
   assert.equal(a.otH,0);assert.equal(b.otH,178-p.computo+6);
   for(const r of [a,b]){
    for(const k of ['dev','liq','irpf','hourRate','ssTot','cost','annual'])assert.ok(Number.isFinite(r[k]),cat+k);
    assert.equal(r.liq,round(r.dev-r.ded));assert.equal(r.dev,round(r.lines.reduce((t,l)=>t+l.amt,0)));total++;
   }
   assert.ok(b.liq>a.liq);
   assert.ok(tablaConvenio(cat).every(([,values])=>values.every(Number.isFinite)));
  }
 }
}
console.log(total,'OK');
import {extract} from '../GT/review.js';
assert.deepEqual(extract(['TOTAL DEVENGADO 1.910,22','Líquido a percibir 1.466,55','Horas extraordinarias 4,00 10,00 40,00']),{gross:1910.22,net:1466.55,paid:4,ot:40});
assert.deepEqual(extract(['Nocturnidad 12,00','Nocturnidad 13,00']),{});
assert.equal(payroll({},2027,0,{workYear:2026,hNoct:8}).lines.find(l=>l.label.startsWith('Nocturnidad')).amt,10.08);
assert.equal(payroll({},2027,0,{workYear:2026,special:1}).lines.find(l=>l.label.startsWith('Nochebuena')).amt,83.48);
const games=inputs=>payroll({cat:'vig',computo:162},2026,10,{hTot:172,...inputs});
assert.equal(round(games({pFer:2,pRia:1}).dev-games({}).dev),230);
assert.equal(round(games({pFer:2,pRia:1,rateFer:75.25}).dev-games({}).dev),240.50);
assert.equal(games({pFer:2,pRia:1}).otH,10);
// Las simulaciones antiguas no deben alterar una nómina real.
assert.equal(games({simulatedExtra:50}).otH,10);
for(const [year,computo] of [[2026,162],[2027,148.5]]){
 const run=hTot=>payroll({cat:'vig',computo,simulatedExtra:12},year,0,{hTot});
 assert.equal(run(computo).otH,0);
 assert.equal(run(computo-1).otH,0);
 assert.equal(run(computo+0.25).otH,0.25);
}
