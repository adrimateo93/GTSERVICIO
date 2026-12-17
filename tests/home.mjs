import assert from 'node:assert/strict';
import {check72,shortBreaks,wholeDayOff,newRecords,preferences,restInfo,span} from '../GT/home.js';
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

const layout=preferences({order:['relay','rest','money','status'],hidden:['money']});
assert.deepEqual(layout.order.slice(0,3),['relay','status','rest']);
assert(!layout.order.includes('money'));
assert.equal(wholeDayOff('V','absence',0,24,[{start:-5,end:0}]),true);
assert.equal(wholeDayOff('L','off',0,24,[{start:-5,end:7}]),false);
assert.equal(wholeDayOff('L','off',0,24,[{start:22,end:30,external:true}]),false);
assert.equal(wholeDayOff(null,null,0,24,[]),false);
const shifts=[{id:'one',start:now-16*hour,end:now-8*hour},{id:'one',start:now,end:now+8*hour}];
assert.equal(shortBreaks(now,shifts,12)[0].minutes,480);
assert.equal(shortBreaks(now,shifts,8).length,0);
assert.equal(shortBreaks(now,[job,{...job,external:true}],12)[0].overlap,true);
assert.equal(check72(now,[job],0,day).length,0);
