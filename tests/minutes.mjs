import assert from 'node:assert/strict';
import {breakdown,coverage} from '../GT/engine.js';

// Referencia minuto a minuto, sin usar los intervalos calculados por la app.
const time=n=>[Math.floor(n/60),n%60].map(v=>String(v).padStart(2,'0')).join(':');
const config={weekendIsFestive:false,nightStart:'22:00',nightEnd:'06:00',holidays:['2028-03-01']};
let cases=0;
for(let start=0;start<1440;start++){
  for(const length of [1,239,240,480,720,1439]){
    const shift={kind:'work',start:time(start),end:time((start+length)%1440)};
    const result=breakdown(shift,'2028-02-29',config);
    let night=0,festiveNat=0;
    for(let i=start;i<start+length;i++){
      if(i%1440<360||i%1440>=1320)night++;
      if(i>=1440)festiveNat++;
    }
    assert.deepEqual(result,{total:length,night,festive:0,festiveNat});
    cases++;
  }
}
const times=[[420,900],[900,1380],[1380,1860],[420,1140],[1140,1860],[1200,1920],[0,1],[1439,1441]];
const shifts=times.map(([a,b],i)=>({code:String(i),kind:'work',start:time(a),end:time(b%1440)}));
let seed=123456;
const pick=()=>String((seed=seed*16807%2147483647)%11);
let checked=0;
for(const month of [1,2,4,12]){
  const days=new Date(Date.UTC(2028,month,0)).getUTCDate();
  const current={},prev={},counts=new Uint8Array(days*1440);
  for(let id=0;id<5;id++){
    const schedule=Array.from({length:days+1},pick);
    prev[id]=schedule.slice(0,1);current[id]=schedule.slice(1);
    const present=new Uint8Array(counts.length);
    schedule.forEach((code,d)=>{
      if(!times[code])return;
      const [a,b]=times[code];
      for(let t=a;t<b;t++){
        const pos=(d-1)*1440+t;
        if(pos>=0&&pos<present.length)present[pos]=1;
      }
    });
    present.forEach((on,i)=>{counts[i]+=on;});
  }
  for(const staff of [1,2,3]){
    const gaps=new Uint8Array(counts.length);
    for(const {day,gaps:list} of coverage(current,prev,2028,month,shifts,staff)){
      for(const [a,b] of list)gaps.fill(1,(day-1)*1440+a,(day-1)*1440+b);
    }
    counts.forEach((count,i)=>assert.equal(gaps[i],Number(count<staff)));
    checked+=counts.length;
  }
}
console.log(cases,'horarios y',checked,'comprobaciones de cobertura OK');
