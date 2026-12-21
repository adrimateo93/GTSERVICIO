// Cada puesto avanza un paso. Los huecos intermedios son descansos.
export function rotate(team,base,steps=1){
 const n=team.length;
 if(n<5||new Set(team).size!==n)throw Error('Selecciona al menos cinco fichas diferentes.');
 const ring=Array(n).fill(null),slots=[0,1,2,n-1];
 for(const [i,id] of base.entries()){
  if(!id)continue;
  if(!team.includes(id)||ring.includes(id))throw Error('Cada puesto de partida necesita una ficha distinta.');
  ring[slots[i]]=id;
 }
 const spare=team.filter(id=>!ring.includes(id));
 for(const k of [...slots,...ring.keys()])if(!ring[k])ring[k]=spare.shift();
 const pick=i=>ring[(i+n-steps%n)%n];
 return {roles:slots.map(pick),rest:ring.slice(3,-1).map((_,i)=>pick(i+3))};
}
export function annualCount(year,code,shift,holidays,today,untilToday=false,month=0){
 const weekends=new Set(),festive=[],vacation=[],dates=[],months=new Set();
 let worked=0;
 const last=month?month:12;
 for(let d=new Date(Date.UTC(year,month?month-1:0,1));d.getUTCFullYear()===year&&d.getUTCMonth()<last;d.setUTCDate(d.getUTCDate()+1)){
  const date=d.toISOString().slice(0,10);
  if(untilToday&&date>today)break;
  const c=code(date),s=shift(c);
  // Un fin de semana pertenece al periodo de su sábado, incluso al cambiar de año.
  if(d.getUTCDay()===6){
   const sunday=new Date(+d+86400000).toISOString().slice(0,10);
   if(s?.kind==='work'||((!untilToday||sunday<=today)&&shift(code(sunday))?.kind==='work'))weekends.add(date);
  }
  if(!s)continue;
  months.add(date.slice(0,7));dates.push(date);
  if(c==='V')vacation.push(date);
  if(s.kind!=='work')continue;
  worked++;
  if(holidays.has(date))festive.push(date);
 }
 return {worked,weekends:[...weekends],festive,vacation,known:dates.length,months:months.size};
}
export function rangeDays(from,to){
 const days=[];
 for(let d=Date.parse(from);d<=Date.parse(to)&&days.length<366;d+=86400000)days.push(new Date(d).toISOString().slice(0,10));
 return days;
}
