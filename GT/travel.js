const API='https://api.preciosgasolina.es/v1/';
export const fuels={gasoline_95:'Gasolina 95',gasoline_98:'Gasolina 98',diesel:'Gasóleo A'};
export function travelConfig(value={}){
 const num=(v,d,max)=>Number.isFinite(v)&&v>=0&&v<=max?v:d;
 return {km:num(value.km,28,2000),consumption:num(value.consumption,7.5,100),discount:num(value.discount,0,5),
  fuel:Object.hasOwn(fuels,value.fuel)?value.fuel:'gasoline_95',
  station:Number.isSafeInteger(value.station)&&value.station>0?value.station:0,
  municipality:/^\d+$/.test(value.municipality)?String(value.municipality):'',
  label:typeof value.label==='string'?value.label:'',quote:value.quote,priceHistory:value.priceHistory??{},logs:Array.isArray(value.logs)?value.logs:[]};
}
export function distance(jobs,now,km){
 let legs=0;
 for(const [start,end] of jobs)legs+=Number(start<=now)+Number(end<=now);
 return {done:legs*km,planned:jobs.length*2*km,pct:jobs.length?Math.floor(100*legs/(2*jobs.length)):0};
}
export function tripCost(km,consumption,price,discount){
 const litres=km*consumption/100,net=Math.max(0,Math.round((price-discount)*1000)/1000);
 return {litres,net,cost:litres*net,normal:litres*price};
}
export function fillTotals(entries){
 return entries.reduce((a,r)=>{
  a.litres+=r.litres;
  a.paid+=Math.round(r.litres*(r.price-r.discount)*100)/100;
  a.saved+=Math.round(r.litres*r.discount*100)/100;
  return a;
 },{litres:0,paid:0,saved:0});
}
export function validTravel(t){
 const record=v=>v&&typeof v==='object'&&!Array.isArray(v);
 if(t==null)return true;
 if(!record(t))return false;
 if(Object.hasOwn(t,'discount')&&(!Number.isFinite(t.discount)||t.discount<0||t.discount>5))return false;
 const logs=t.logs??[],history=t.priceHistory??{};
 return Array.isArray(logs)&&new Set(logs.map(r=>r?.id)).size===logs.length&&
  logs.every(r=>record(r)&&typeof r.id==='string'&&r.id.trim()&&validPoint(r)&&
   Number.isFinite(r.litres)&&r.litres>0&&r.litres<=1000&&Number.isFinite(r.discount)&&r.discount>=0&&r.discount<=r.price)&&
  record(history)&&Object.entries(history).every(([key,v])=>/^\d+-(gasoline_95|gasoline_98|diesel)$/.test(key)&&
   Array.isArray(v?.points)&&v.points.every(validPoint)&&(v.checked==null||Number.isFinite(v.checked)));
}
async function request(path){
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),14000);
 try{
  const response=await fetch(API+path,{signal:ctrl.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'});
  if(!response.ok)throw Error('No se pudo consultar la fuente.');
  return await response.json();
 }finally{clearTimeout(timer);}
}
export async function towns(text){
 const {data}=await request('search?q='+encodeURIComponent(text.trim())+'&limit=20');
 return data.results.filter(x=>x.type==='municipality'&&/^\d+$/.test(x.code));
}
export async function stations(code,fuel){
 const {data}=await request('stations/cheapest?brand=repsol&level=municipality&code='+encodeURIComponent(code)+'&fuel='+fuel+'&limit=50');
 return data.stations.filter(x=>x.brand?.slug==='repsol');
}
export async function priceQuote(id,fuel){
 const {data,meta}=await request('stations/'+id);
 const price=data.fuels.find(x=>x.fuel===fuel)?.price;
 if(data.id!==id||data.brand?.slug!=='repsol'||!Number.isFinite(price)||price<=0)throw Error('Sin precio para ese carburante.');
 return {id,fuel,price,updated:Date.parse(data.prices_updated_at||meta.last_updated)||0,stale:!!meta.stale,checked:Date.now(),attribution:meta.attribution};
}

// El catálogo del ministerio indica la hora local peninsular de publicación.
export function ministryQuote(payload,id,fuel){
 const row=payload.ListaEESSPrecio?.find(s=>+s.IDEESS===id);
 const field={gasoline_95:'Precio Gasolina 95 E5',gasoline_98:'Precio Gasolina 98 E5',diesel:'Precio Gasoleo A'}[fuel];
 const price=Number(String(row?.[field]).replace(',','.'));
 const stamp=String(payload.Fecha).match(/^(\d\d)\/(\d\d)\/(\d{4})[ T](\d\d):(\d\d)/);
 if(!stamp||!(price>0&&price<10)||!/^REPSOL/i.test(row?.['Rótulo']||''))return null;
 const [,d,m,y,h,min]=stamp;
 const local=Date.UTC(+y,+m-1,+d,+h,+min);
 const madrid=new Intl.DateTimeFormat('es-ES',{timeZone:'Europe/Madrid',hour:'2-digit',hourCycle:'h23'});
 const offset=(Number(madrid.format(local))-(+h)+24)%24;
 return {id,fuel,price,updated:local-offset*3600000,checked:Date.now(),official:true,attribution:'MITECO · Geoportal de gasolineras'};
}
export async function refreshQuote(id,fuel,municipality){
 const official=async()=>{
  if(!/^\d+$/.test(municipality))return null;
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),6000);
  try{
   const r=await fetch('https://sedeaplicaciones.minetur.gob.es/ServiciosRESTCarburantes/PreciosCarburantes/EstacionesTerrestres/FiltroMunicipio/'+municipality,
    {signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'});
   return r.ok?ministryQuote(await r.json(),id,fuel):null;
  }finally{clearTimeout(timer);}
 };
 const [a,b]=await Promise.all([official().catch(()=>null),priceQuote(id,fuel).catch(()=>null)]);
 if(!a&&!b)throw Error('Sin precios');
 return a&&(!b||a.updated>=b.updated)?a:b;
}

// Histórico por estación y producto. Cada fecha publicada cuenta una sola vez.
const stamp=d=>d.toISOString().slice(0,10);
const validPoint=p=>p&&typeof p.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(p.date)&&Number.isFinite(Date.parse(p.date))
 &&stamp(new Date(p.date))===p.date&&Number.isFinite(p.price)&&p.price>0&&p.price<=10;
export async function fetchHistory(id,fuel){
 const {data,meta}=await request('stations/'+id+'/history?days=90&fuel='+fuel);
 const points=data?.series?.find(s=>s.fuel===fuel&&s.unit==='L')?.points;
 if(data?.station?.id!==id||data.currency!=='EUR'||!Array.isArray(points)||!points.some(validPoint))throw Error('Sin histórico');
 return {points:points.filter(validPoint),stale:!!meta?.stale};
}
export function mergePrices(old,updates,today){
 const cutoff=shiftDate(today,-399),byDate=new Map();
 for(const p of [...old,...updates]){
  if(validPoint(p)&&p.date>=cutoff&&p.date<=today)byDate.set(p.date,p.price);
 }
 return [...byDate].sort(([a],[b])=>a.localeCompare(b)).map(([date,price])=>({date,price}));
}
function shiftDate(day,n,months=false){
 const d=new Date(day);
 if(months)d.setUTCMonth(d.getUTCMonth()+n,1);
 else d.setUTCDate(d.getUTCDate()+n);
 return stamp(d);
}
export function pricePeriods(points,today,unit,page=0,discount=0){
 const count={day:14,week:12,month:6}[unit],monthly=unit==='month';
 const anchor=monthly?today.slice(0,7)+'-01':unit==='week'?shiftDate(today,-((new Date(today).getUTCDay()+6)%7)):today;
 const start=i=>shiftDate(anchor,(i+1-count*(page+1))*(unit==='week'?7:1),monthly);
 return Array.from({length:count},(_,i)=>{
  const from=start(i),to=shiftDate(start(i+1),-1);
  const rows=points.filter(p=>p.date>=from&&p.date<=to&&p.date<=today);
  const sum=rows.reduce((s,p)=>s+Math.max(0,p.price-discount),0);
  return {from,to,days:rows.length,price:rows.length?Math.round(sum/rows.length*1000)/1000:null};
 });
}

// Compara el surtidor a la precisión mostrada, sin depender de la vista del gráfico.
export function rollingLow(points,today){
 const days=new Map();
 const start=shiftDate(today,-89);
 for(const p of points){
  if(validPoint(p)&&p.date>=start&&p.date<=today)
   days.set(p.date,Math.round(p.price*1000));
 }
 if(!days.has(today))return null;
 const price=days.get(today);
 days.delete(today);
 // Hoy cuenta como un día. Si hay demasiados huecos, probar un periodo más corto.
 for(const period of [90,60,30]){
  const from=shiftDate(today,1-period);
  const values=[...days].filter(([date])=>date>=from).map(([,value])=>value);
  const count=values.length+1;
  if(count<period*0.9)continue;
  const previous=Math.min(...values);
  if(price<=previous)return {period,count,tied:price===previous};
 }
 return null;
}
