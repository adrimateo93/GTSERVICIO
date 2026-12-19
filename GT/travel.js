const API='https://api.preciosgasolina.es/v1/';
export const fuels={gasoline_95:'Gasolina 95',gasoline_98:'Gasolina 98',diesel:'Gasóleo A'};
export function travelConfig(value={}){
 const num=(v,d,max)=>Number.isFinite(v)&&v>=0&&v<=max?v:d;
 return {km:num(value.km,28,2000),consumption:num(value.consumption,7.5,100),discount:num(value.discount,0.2,5),
  fuel:Object.hasOwn(fuels,value.fuel)?value.fuel:'gasoline_95',
  station:Number.isSafeInteger(value.station)&&value.station>0?value.station:0,
  municipality:/^\d+$/.test(value.municipality)?String(value.municipality):'',
  label:typeof value.label==='string'?value.label:'',quote:value.quote,logs:Array.isArray(value.logs)?value.logs:[]};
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
 return t==null||typeof t==='object'&&!Array.isArray(t)&&(!t.logs||Array.isArray(t.logs)&&t.logs.every(r=>r&&typeof r.id==='string'&&/^\d{4}-\d\d-\d\d$/.test(r.date)&&Number.isFinite(r.price)&&r.price>0&&r.price<=10&&Number.isFinite(r.litres)&&r.litres>0&&r.litres<=1000&&Number.isFinite(r.discount)&&r.discount>=0&&r.discount<=r.price));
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
