// Motor de horas y turnos. Sin dependencias; funciona en navegador y Node.
export const DEFAULT_SHIFTS = [
  { code:'M',   name:'Mañana',     start:'07:00', end:'15:00', color:'#F5A524', kind:'work' },
  { code:'T',   name:'Tarde',      start:'15:00', end:'23:00', color:'#3B82F6', kind:'work' },
  { code:'N',   name:'Noche',      start:'23:00', end:'07:00', color:'#6D28D9', kind:'work' },
  { code:'D12', name:'Diurno 12h', start:'07:00', end:'19:00', color:'#EAB308', kind:'work' },
  { code:'N12', name:'Nocturno 12h',start:'19:00', end:'07:00', color:'#4C1D95', kind:'work' },
  { code:'L',   name:'Libre',      color:'#9CA3AF', kind:'off' },
  { code:'V',   name:'Vacaciones', color:'#10B981', kind:'absence' },
  { code:'F',   name:'Formación',  color:'#06B6D4', kind:'absence' },
  { code:'FO',  name:'Formación',  color:'#06B6D4', kind:'absence' },
  { code:'P',   name:'Permiso',    color:'#EC4899', kind:'absence' },
  { code:'PR',  name:'Permiso retribuido', color:'#EC4899', kind:'absence' },
  { code:'AP',  name:'Asuntos propios', color:'#F472B6', kind:'absence' },
  { code:'B',   name:'Baja',       color:'#EF4444', kind:'absence' },
  { code:'RM',  name:'Reconocimiento médico', color:'#14B8A6', kind:'absence' },
  { code:'TI',  name:'Ejercicio de tiro', color:'#84CC16', kind:'absence' },
];
export const DEFAULT_CONFIG = { nightStart:'22:00', nightEnd:'06:00', weekendIsFestive:true, holidays:[] };
// Festivos 2027 de As Pontes (Galicia + locales 9-feb y 19-jul). Fuente: DOG nº 204 de 26/10/2026 y calendario laboral de Galicia 2027.
export const HOL_2027=['2027-01-01','2027-01-06','2027-02-09','2027-03-19','2027-03-25','2027-03-26','2027-05-01','2027-05-17','2027-07-19','2027-10-12','2027-11-01','2027-12-06','2027-12-08','2027-12-25'];

const pad = n => String(n).padStart(2,'0');
export const iso = (y,m,d) => `${y}-${pad(m)}-${pad(d)}`;           // m: 1..12
export const daysInMonth = (y,m) => new Date(Date.UTC(y,m,0)).getUTCDate(); // bisiestos incluidos
export const dow = (y,m,d) => new Date(Date.UTC(y,m-1,d)).getUTCDay();      // 0=domingo
const toMin = s => { const [h,m]=s.split(':').map(Number); return h*60+m; };

// Duración en minutos, con cruce de medianoche (23:00-07:00 = 480).
export function shiftMinutes(s){
  if(!s.start||!s.end) return 0;
  let a=toMin(s.start), b=toMin(s.end); if(b<=a) b+=1440; return b-a;
}
// Solapamiento de [a,b) con la ventana nocturna repetida cada día.
function nightOverlap(a,b,cfg){
  const ns=toMin(cfg.nightStart), ne=toMin(cfg.nightEnd);
  let tot=0;
  for(let day=-1; day<=Math.ceil(b/1440); day++){
    const wa=day*1440+ns, wb=day*1440+ne+(ne<ns?1440:0);
    const lo=Math.max(a,wa), hi=Math.min(b,wb); if(hi>lo) tot+=hi-lo;
  }
  return tot;
}
// Desglosa un turno que empieza el día `date` (YYYY-MM-DD) en minutos totales/nocturnos/festivos.
// Criterio festivo configurable (aquí: por fecha de inicio del turno).
export function breakdown(shift, date, cfg=DEFAULT_CONFIG){
  if(!shift || shift.kind!=='work' || !shift.start || !shift.end) return {total:0,night:0,festive:0,festiveNat:0};
  const [y,m,d]=date.split('-').map(Number);
  const a=toMin(shift.start); let b=toMin(shift.end); if(b<=a) b+=1440;
  const total=b-a, night=nightOverlap(a,b,cfg);
  const isFest=(dd)=>{ const t=new Date(Date.UTC(y,m-1,d+dd)); const w=t.getUTCDay();
    const k=iso(t.getUTCFullYear(),t.getUTCMonth()+1,t.getUTCDate());
    return (cfg.weekendIsFestive&&(w===0||w===6))||cfg.holidays.includes(k); };
  // Criterio del cuadrante: el turno completo es festivo si EMPIEZA en sábado, domingo o festivo.
  const festive=isFest(0)?total:0;
  // Criterio alternativo: solo los minutos que caen realmente en sábado, domingo o festivo.
  let festiveNat=0; if(isFest(0)) festiveNat+=Math.min(b,1440)-a; if(b>1440&&isFest(1)) festiveNat+=b-1440;
  return {total,night,festive,festiveNat};
}
// Horas de un mes para un trabajador: cells = array de códigos (índice 0 = día 1).
export function monthHours(cells, y, m, shifts, cfg=DEFAULT_CONFIG){
  const by=Object.fromEntries(shifts.map(s=>[s.code,s]));
  let total=0,night=0,festive=0, counts={};
  cells.forEach((c,i)=>{ if(!c) return; counts[c]=(counts[c]||0)+1;
    const r=breakdown(by[c], iso(y,m,i+1), cfg); total+=r.total; night+=r.night; festive+=r.festive; });
  return {total:total/60, night:night/60, festive:festive/60, counts};
}
// Detección de problemas: descanso insuficiente entre turnos consecutivos (<12h) y códigos desconocidos.
export function checkPlanning(cells, y, m, shifts, minRestH=12, previousCode=null){
  const by=Object.fromEntries(shifts.map(s=>[s.code,s])); const issues=[];
  cells.forEach((c,i)=>{ if(c && !by[c]) issues.push({day:i+1,type:'codigo',msg:`Código desconocido «${c}»`}); });
  for(let i=-1;i<cells.length-1;i++){
    const code=i<0?previousCode:cells[i];
    const s1=by[code], s2=by[cells[i+1]];
    if(s1?.kind==='work' && s2?.kind==='work' && s1.start && s1.end && s2.start){
      let end=toMin(s1.start)+shiftMinutes(s1); const start2=1440+toMin(s2.start);
      const rest=(start2-end)/60;
      if(rest<0)issues.push({day:i+2,type:'solapamiento',msg:`Solapamiento de ${end-start2} min entre ${code} y ${cells[i+1]}`});
      else if(rest<minRestH) issues.push({day:i+2,type:'descanso',msg:`Solo ${Math.round(rest*100)/100} h de descanso entre ${code} y ${cells[i+1]}`});
    }
  }
  return issues;
}

// Cobertura: minutos del mes con menos de `minStaff` personas trabajando. cellsBy: {id: celdas del mes}; prevBy: {id: celdas del mes anterior}
export function coverage(cellsBy, prevBy, y, m, shifts, minStaff=1){
  const by=Object.fromEntries(shifts.map(s=>[s.code,s])), n=daysInMonth(y,m), cnt=new Uint8Array(n*1440);
  // Una misma ficha solo puede cubrir un puesto por minuto, incluso al cambiar de mes.
  for(const id of new Set([...Object.keys(cellsBy),...Object.keys(prevBy||{})])){
    let coveredUntil=0;
    const put=(code,day)=>{
      const s=by[code];
      if(!s||s.kind!=='work'||!s.start||!s.end)return;
      const start=day*1440+toMin(s.start),end=Math.min(cnt.length,start+shiftMinutes(s));
      for(let t=Math.max(coveredUntil,start);t<end;t++)if(cnt[t]<255)cnt[t]++;
      coveredUntil=Math.max(coveredUntil,end);
    };
    put(prevBy?.[id]?.at(-1),-1);
    cellsBy[id]?.forEach(put);
  }
  const out=[];
  for(let d=0;d<n;d++){const gaps=[];let st=null;
    for(let t=0;t<=1440;t++){const low=t<1440&&cnt[d*1440+t]<minStaff;if(low&&st===null)st=t;if(!low&&st!==null){gaps.push([st,t]);st=null;}}
    if(gaps.length)out.push({day:d+1,gaps});}
  return out;
}
