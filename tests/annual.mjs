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
