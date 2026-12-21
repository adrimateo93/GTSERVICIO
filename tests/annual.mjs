import assert from 'node:assert/strict';
import {rotate,annualCount,rangeDays} from '../GT/annual.js';
import {distance,tripCost,fillTotals,validTravel} from '../GT/travel.js';
for(const size of [5,6,8]){
 const team=Array.from({length:size},(_,i)=>'id'+i);
 const seed=team.slice(0,4);
 const cycle=team.map((_,i)=>rotate(team,seed,i));
 for(const [i,prev] of cycle.entries()){
  const next=cycle[(i+1)%size];
  assert.equal(next.roles[1],prev.roles[0]);
  assert(next.rest.includes(prev.roles[2]));
  for(const k of [0,2])assert(![next.roles[0],next.roles[2]].includes(prev.roles[k]));
  assert.equal(new Set([...prev.rest,...prev.roles]).size,size);
 }
 for(const id of team){
  for(let i=0;i<4;i++)assert.equal(cycle.filter(s=>s.roles[i]===id).length,1);
 }
}
assert.throws(()=>rotate(['a','b','c','d','e'],['a','b','a','c']));
const stats=annualCount(2026,d=>['2026-12-19','2026-12-20','2026-12-25'].includes(d)?'M':'L',c=>({kind:c==='M'?'work':'off'}),new Set(['2026-12-25']),'2026-12-26');
assert.equal(stats.weekends.length,1);assert.equal(stats.festive.length,1);
assert.equal(rangeDays('2028-02-28','2028-03-01').length,3);
assert.deepEqual(distance([[10,20],[30,40]],35,28),{done:84,planned:112,pct:75});
const c=tripCost(56,7.5,1.6,.2);
assert.equal(c.net,1.4);assert.equal(c.litres,4.2);assert.equal(c.cost.toFixed(2),'5.88');
const logs=[{id:'one',date:'2026-12-01',price:1.6,discount:.2,litres:30}];
assert(validTravel({logs}));assert.deepEqual(fillTotals(logs),{litres:30,paid:42,saved:6});
assert(!validTravel({logs:[{...logs[0],litres:-5}]}));
console.log('Rotación, vacaciones, festivos, viajes y descuentos OK');
import {ministryQuote} from '../GT/travel.js';
const source={Fecha:'19/12/2026 10:15:00',ListaEESSPrecio:[{IDEESS:'5','Rótulo':'REPSOL','Precio Gasolina 95 E5':'1,555'}]};
assert.equal(ministryQuote(source,5,'gasoline_95').price,1.555);
assert.equal(ministryQuote(source,5,'gasoline_95').updated,Date.parse('2026-12-19T09:15:00Z'));
assert.equal(ministryQuote(source,6,'gasoline_95'),null);
import {mergePrices,pricePeriods} from '../GT/travel.js';
const today='2027-01-04';
const points=mergePrices([{date:'2026-12-31',price:1.75}],[
 {date:'2026-12-31',price:1.6},{date:'2027-01-03',price:1.7},
 {date:today,price:1.5},{date:'2027-01-05',price:1.9},
 {date:'2026-02-30',price:1.5},{date:today,price:-3}
],today);
assert.equal(points.length,3);
const periods=(unit,d=0)=>pricePeriods(points,today,unit,0,d);
assert.equal(periods('day').at(-3).price,null);
assert.equal(periods('day').at(-1).price,1.5);
assert.equal(periods('week').at(-2).price,1.65);
assert.equal(periods('week').at(-2).from,'2026-12-28');
assert.equal(periods('week').at(-1).days,1);
assert.equal(periods('month',.2).at(-1).price,1.4);
assert.equal(periods('month').at(-2).days,1);
assert.equal(pricePeriods(points,today,'month',1).at(-1).to,'2026-07-31');
assert.equal(pricePeriods([], '2024-02-29','month').at(-1).to,'2024-02-29');
import {rollingLow} from '../GT/travel.js';
const ago=n=>new Date(Date.parse(today)-n*86400000).toISOString().slice(0,10);
const history=Array.from({length:91},(_,i)=>({date:ago(i),price:i===0?1.5:1.6}));
const compare=(i,price=1.4)=>rollingLow([...history,{date:ago(i),price}],today);
assert.deepEqual(compare(90),{period:90,count:90,tied:false});
assert.deepEqual(compare(89,1.5),{period:90,count:90,tied:true});
assert.equal(compare(89).period,60);
assert.equal(compare(60).period,60);
assert.equal(compare(59).period,30);
assert.equal(compare(30).period,30);
assert.equal(compare(29),null);
assert.equal(rollingLow(history.slice(1),today),null);
assert.equal(rollingLow([...history.slice(0,26),...history.slice(0,26)],today),null);
assert.deepEqual(rollingLow(history.slice(0,81),today),{period:90,count:81,tied:false});
assert.equal(rollingLow(history.slice(0,80),today).period,60);
assert.equal(rollingLow(history.slice(0,30),today).period,30);
assert(!validTravel({logs:[logs[0],logs[0]]}));
assert(!validTravel({logs:[{...logs[0],date:'2026-02-29'}]}));
assert(validTravel({logs:[{...logs[0],date:'2028-02-29'}]}));
assert(!validTravel({priceHistory:{'11-diesel':{points:'bad'}}}));

// Sábado y domingo se atribuyen juntos al mes y al año del sábado.
const countPeriod=(year,month,today='2030-01-01')=>annualCount(year,
 d=>['2023-01-01','2026-03-01','2026-03-14','2026-04-04'].includes(d)?'M':'L',
 code=>({kind:code==='M'?'work':'off'}),new Set(['2023-01-01','2026-03-01']),today,true,month);
assert.deepEqual(countPeriod(2022,12).weekends,['2022-12-31']);
assert.deepEqual(countPeriod(2023,1).weekends,[]);
assert.deepEqual(countPeriod(2023,1).festive,['2023-01-01']);
assert.deepEqual(countPeriod(2026,2,'2026-02-28').weekends,[]);
assert.deepEqual(countPeriod(2026,2).weekends,['2026-02-28']);
assert.deepEqual(countPeriod(2026,3).weekends,['2026-03-14']);
assert.equal(countPeriod(2026,3,'2026-03-13').known,13);
assert.equal(countPeriod(2026,0).weekends.length,3);
