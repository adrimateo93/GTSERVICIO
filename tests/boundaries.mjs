import assert from 'node:assert/strict';
import {coverage,checkPlanning,breakdown,daysInMonth,iso,DEFAULT_SHIFTS} from '../GT/engine.js';
import {payroll,splitIndra,taxAmount} from '../GT/payroll.js';

const shifts=[...DEFAULT_SHIFTS,{code:'N20',kind:'work',start:'20:00',end:'08:00'}];
const previous={a:['N20']};
assert.deepEqual(coverage({a:['M']},previous,2027,1,shifts,2)[0].gaps,[[0,1440]]);
assert.deepEqual(coverage({b:['M']},previous,2027,1,shifts,2)[0].gaps,[[0,420],[480,1440]]);
assert.deepEqual(coverage({a:['M']},previous,2027,1,shifts,1)[0].gaps,[[900,1440]]);
assert.equal(checkPlanning(['M'],2027,1,shifts,0,'N20')[0].type,'solapamiento');
assert.deepEqual(checkPlanning(['M'],2027,1,shifts,0,'N'),[]);

let n=0;
for(let year=2026;year<=2030;year++)for(let m=1;m<=12;m++){
  const last=daysInMonth(year,m);
  const next=iso(year+Number(m===12),m%12+1,1);
  const cfg={nightStart:'22:00',nightEnd:'06:00',weekendIsFestive:false,holidays:[next]};
  for(const [code,h,night,fest] of [['N',8,7,7],['N12',12,8,7],['D12',12,0,0],['T',8,1,0]]){
    assert.deepEqual(breakdown(shifts.find(s=>s.code===code),iso(year,m,last),cfg),
      {total:h*60,night:night*60,festive:0,festiveNat:fest*60});
  }
  for(let h=120;h<200;h+=0.5){
    const r=payroll({jornada:75,cat:'vig',computo:148.5},year,m-1,
      {hTot:h,indraJobs:[{hours:h,armed:true}],hFin:h/2});
    const cents=k=>Math.round(r[k]*100);
    assert.equal(cents('irpf'),Math.round(cents('irpfMonth')*15/100));
    assert.equal(cents('liq'),cents('dev')-cents('ded'));
    assert.equal(r.otH,r.split.extra);
    n++;
  }
}
assert.equal(taxAmount(3247.30,15),487.10);
for(const pct of [33.33,50,73.75,80,100]){
  const jobs=Array.from({length:25},(_,j)=>({hours:8+(j%3)/60,armed:j%2===0}));
  const limit=Math.round(148.5*pct)/100, split=splitIndra(jobs,limit);
  assert.equal(split.regular,limit);
  assert.equal(Math.round(split.parts.reduce((n,x)=>n+x.hours,0)*100),Math.round(split.extra*100));
  assert.equal(Math.round(split.parts.reduce((n,x)=>n+(x.job.armed?x.hours:0),0)*100),Math.round(split.extraArmed*100));
}
console.log(n,'nóminas y 240 cierres de turno OK');
