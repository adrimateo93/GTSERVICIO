import assert from 'node:assert/strict';
import {check72,newRecords,preferences,restInfo,span} from '../GT/home.js';
process.env.TZ='Europe/Madrid';
const day=ms=>new Date(ms).toLocaleDateString('sv-SE');
const add=(date,n)=>{const d=new Date(date+'T12:00');d.setDate(d.getDate()+n);return day(d)};
const hour=3600000, now=+new Date('2026-12-31T23:00');
const job={id:'a',start:now-hour,end:now+72*hour};
assert.deepEqual(check72(now,[job],1,day),[]);
assert.equal(check72(now,[],1,day).length,4);
assert.equal(check72(now,[job,job],1,day)[0].urgent,true);
assert.equal(check72(now,[job,{...job,id:'b'}],1,day)[0].urgent,false);
assert.deepEqual(check72(now,[job,{...job,id:'b'}],2,day),[]);
assert.equal(check72(now,[{...job,end:now+71*hour}],1,day)[0].start,now+71*hour);
for(const [date,h] of [['2027-03-27',7],['2027-10-30',9],['2026-12-31',8]]){
 const [a,b]=span(date,{start:'23:00',end:'07:00'},add);
 assert.equal(b-a,h*hour);
}
assert.deepEqual(restInfo('2026-12-31',add,d=>({'2026-12-31':'work','2027-01-02':'free','2027-01-03':'free'})[d]),{first:'2027-01-02',weekend:'2027-01-02',length:2,run:1});
assert.equal(newRecords([{createdAt:now},{createdAt:now-1},{createdAt:now+1},{date:'2026-12-31'}],now-1,now,day).length,2);
assert.deepEqual(preferences({order:['week','week','xx']}),preferences());
console.log('Inicio, 72 h, descansos, cambio horario y novedades OK');
