export const titles={
 week:'Calendario semanal',relay:'Servicio y relevo',status:'Estado del servicio',next:'Mi próxima entrada',
 rest:'Descanso de hoy',news:'Desde mi último turno',
 team:'Personal de hoy',month:'Resumen mensual',fuel:'Combustible y repostajes',backup:'Copia de seguridad'
};
export function preferences(value={}){
 const ids=Object.keys(titles),valid=a=>Array.isArray(a)?a.filter(x=>ids.includes(x)):[];
 const order=[...new Set([...valid(value?.order),...ids])];
 if(!value?.layout92){
  order.splice(order.indexOf('status'),1);
  order.splice(order.indexOf('relay')+1,0,'status');
 }
 const hidden=valid(value?.hidden);
 return {layout92:true,order,hidden:hidden.length&&order.every(k=>hidden.includes(k))?[]:hidden,compact:value?.compact===true};
}
const hour=3600000;
export function span(date,s,add){
 return [+new Date(date+'T'+s.start),+new Date((s.end<=s.start?add(date,1):date)+'T'+s.end)];
}
// Tramos reales, incluidos los cambios de hora y las noches de fin de mes.
export function check72(now,jobs,minimum,day){
 const end=now+72*hour;
 const active=jobs.filter(j=>j.start<end&&j.end>now);
 const midnights=[];
 const cursor=new Date(now);
 cursor.setHours(24,0,0,0);
 while(+cursor<end){midnights.push(+cursor);cursor.setDate(cursor.getDate()+1);}
 const points=[...new Set([now,end,...midnights,...active.flatMap(j=>[Math.max(now,j.start),Math.min(end,j.end)])])].sort((a,b)=>a-b);
 const issues=[];
 for(let i=1;i<points.length;i++){
  const start=points[i-1],stop=points[i],on=active.filter(j=>j.start<=start&&j.end>start);
  const count=new Set(on.map(j=>j.id)).size;
  const labels=[];
  if(count<minimum)labels.push(count?'Cobertura insuficiente':'Servicio descubierto');
  if(on.length>count)labels.push('Turnos solapados de una ficha');
  else if(minimum>0&&count>minimum)labels.push('Coincidencia de personal');
  if(!labels.length)continue;
  const label=labels.join(' · '),urgent=count<minimum||on.length>count;
  const last=issues.at(-1);
  if(last?.label===label&&last.end===start&&day(last.start)===day(start))last.end=stop;
  else issues.push({start,end:stop,label,urgent});
 }
 return issues;
}
export function restInfo(today,add,state){
 let first='',length=0,weekend='',run=0;
 for(let i=0;i<366;i++){
  const date=add(today,i),free=state(date)==='free';
  if(free&&!first)first=date;
  if(free&&date===add(first,length))length++;
  if(free&&!weekend&&new Date(date+'T12:00').getDay()===6&&state(add(date,1))==='free')weekend=date;
  if(weekend&&first&&date>add(first,length))break;
 }
 for(let i=0;i<366&&state(add(today,-i))==='work';i++)run++;
 return {first,length,weekend,run};
}
export function newRecords(tasks,since,now,day){
 return tasks.filter(t=>{
  if(t.createdAt)return Number.isFinite(t.createdAt)&&t.createdAt>since&&t.createdAt<=now;
  const d=t.date||t.due?.slice(0,10);
  return d&&d>=day(since)&&d<=day(now);
 }).sort((a,b)=>(b.createdAt||Date.parse(b.date||b.due))-(a.createdAt||Date.parse(a.date||a.due)));
}

// La cobertura de Indra y los descansos personales usan calendarios distintos.
export function shortBreaks(now,jobs,limit){
 const latest=new Map(),alerts=[];
 for(const job of [...jobs].sort((a,b)=>a.start-b.start)){
  const prev=latest.get(job.id);
  if(!prev||prev.end<job.end)latest.set(job.id,job);
  if(!prev||job.start>=now+72*hour)continue;
  const gap=job.start-prev.end;
  if(gap<0){
   if((job.external||prev.external)&&Math.min(prev.end,job.end)>now)
    alerts.push({...job,overlap:true});
  }else if(job.end>now&&gap<limit*hour){
   alerts.push({...job,minutes:Math.round(gap/60000)});
  }
 }
 return alerts;
}
export function wholeDayOff(code,kind,dayStart,dayEnd,jobs){
 if(kind!=='off'&&code!=='V')return false;
 return !jobs.some(j=>j.start<dayEnd&&j.end>dayStart);
}
