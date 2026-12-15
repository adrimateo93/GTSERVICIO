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
const servicePay=(indraJobs,armedHours=0,byHour=false)=>payroll({cat:'vig',computo:148.5},2027,2,{
  hTot:indraJobs.reduce((n,j)=>n+j.hours,0),indraJobs,byHour,
  outside:[{name:'Evento',hours:6,armedHours,night:0,fin:0,km:0,plus:0}]
});
const shift=(hours,armed)=>({hours,armed});
const full=servicePay([shift(156,true)]);
assert.equal(full.split.regularArmed,148.5);
assert.equal(full.split.extraArmed,7.5);
assert.equal(full.otH,13.5);
assert.equal(full.lines.find(l=>l.armedExtra).amt,8.63);
assert.equal(round(full.lines.filter(l=>l.armedOrd||l.id==='peli').reduce((n,l)=>n+l.amt,0)),186.20);
assert.equal(round(servicePay([shift(156,true)],6).dev-full.dev),6.90);
const mixed=servicePay([shift(100,false),shift(52,true),shift(4,false)]);
assert.equal(mixed.split.regularArmed,48.5);
assert.equal(mixed.split.extraArmed,3.5);
assert.equal(mixed.lines.find(l=>l.armedExtra).amt,4.03);
assert.equal(round(mixed.lines.filter(l=>l.armedOrd||l.id==='peli').reduce((n,l)=>n+l.amt,0)),55.78);
assert.equal(servicePay([shift(8,true)]).lines.some(l=>l.armedOrd),false);
assert.equal(servicePay([shift(156,true)],0,true).monthly,false);
console.log('Mixed service OK');
