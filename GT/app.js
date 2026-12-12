import {coverage,HOL_2027,DEFAULT_SHIFTS,DEFAULT_CONFIG,breakdown,monthHours,checkPlanning,daysInMonth,iso,dow,shiftMinutes} from './engine.js';
import {parseAllPages,fullName,personKey} from './importer.js?v=22';
import {payroll,CATS as PCATS,YEARS as PYEARS,MESES as PMES,fmt as eur,tablaConvenio} from './payroll.js';

const PAYDEF={resp:true,cat:'vig',jornada:100,computo:'auto',venc:true,ingreso:'2024-06-01',contrato:'ind',pgMar:'pro',pgJul:'int',pgNav:'int',irpfFix:15,respMode:'hora',cap:true,festCrit:'inicio',nightStart:'22:00',nightEnd:'06:00'};
const KEY='gs_v1', MES=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'], DS=['D','L','M','X','J','V','S'];
const CATS=['Cuadrantes y turnos','Gestión del personal','Vacaciones y permisos','Formación','Documentación','Incidencias y seguimiento','Gestiones con la empresa','Gestiones con el cliente','Reuniones','Tareas pendientes','Otros'];
const COLORS=['#ef4444','#f97316','#eab308','#22c55e','#14b8a6','#3b82f6','#8b5cf6','#ec4899','#64748b'];
const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const uid=()=>Math.random().toString(36).slice(2,10), pad=n=>String(n).padStart(2,'0');
const norm=s=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase().replace(/\s+/g,' ').trim();

let S=load();S.swaps??=[];S.alarm1??=60;S.alarm2??=0;S.icsTasks??=true;S.zoom??=1;fixPay(S);S.config.nightStart='22:00';S.config.nightEnd='06:00';S.pay.nightStart='22:00';S.pay.nightEnd='06:00';{const sv=S.services.find(s=>s.id===S.service);if(sv&&/^Servicio \d*$/.test(sv.name))sv.name='Indra As Pontes';}
const autoMe=()=>{if(S.me&&S.workers.some(w=>w.id===S.me))return;const n=x=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();const w=S.workers.find(w=>n(w.name)===n('Adrián Mateo Prieto'));if(w)S.me=w.id;};autoMe();if(!S.config.hol27){S.config.holidays=[...new Set([...(S.config.holidays||[]),...HOL_2027])].sort();S.config.hol27=1;}
let tab='inicio'; const V={pt:'eq',taskCategory:null,y:new Date().getFullYear(),m:new Date().getMonth()+1,f:'all',mode:'mes',date:null,sy:new Date().getFullYear(),sw:null};
function fixPay(o){o.pay=Object.assign({...PAYDEF},o.pay||{});if(o.pay.compV!==2){o.pay.computo='auto';o.pay.compV=2;}o.payM??={};o.noResp??={};}
function fresh(){return {v:1,services:[{id:'s1',name:'Indra As Pontes'}],service:'s1',workers:[],shifts:structuredClone(DEFAULT_SHIFTS),config:structuredClone(DEFAULT_CONFIG),plan:{},tasks:[],notes:{},history:[],me:null,pinHash:null,hide:false,cats:[...CATS],pay:{...PAYDEF},payM:{},noResp:{},swaps:[],alarm1:60,alarm2:0,icsTasks:true};}
function load(){try{const s=JSON.parse(localStorage.getItem(KEY));if(s&&s.v===1)return Object.assign(fresh(),s);}catch(e){}return fresh();}
const STORE={ls:null,idb:null};
const _open=()=>new Promise((res,rej)=>{try{const r=indexedDB.open('gs-db',1);r.onupgradeneeded=()=>{r.result.createObjectStore('kv');r.result.createObjectStore('files',{keyPath:'id'});};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);r.onblocked=()=>rej(new Error('blocked'));}catch(e){rej(e);}});
let _db=null;const dbp=()=>_db??=_open().catch(()=>null);
const tx=async(store,mode,fn)=>{const d=await dbp();if(!d)return undefined;return new Promise(res=>{try{const t=d.transaction(store,mode),r=fn(t.objectStore(store));t.oncomplete=()=>res(r&&'result' in r?r.result:true);t.onerror=t.onabort=()=>res(undefined);}catch(e){res(undefined);}});};
const idbPut=(store,val,key)=>tx(store,'readwrite',o=>key===undefined?o.put(val):o.put(val,key));
const idbGet=(store,key)=>tx(store,'readonly',o=>o.get(key));
const idbAll=(store)=>tx(store,'readonly',o=>o.getAll());
const idbDel=(store,key)=>tx(store,'readwrite',o=>o.delete(key));
function save(){S.savedAt=Date.now();
  try{localStorage.setItem(KEY,JSON.stringify(S));STORE.ls=true;}catch(e){STORE.ls=false;}
  idbPut('kv',S,'state').then(ok=>{STORE.idb=!!ok;if(ok)storeSnapshot();});}
async function initPersist(){
  try{localStorage.setItem('gs_probe','1');localStorage.removeItem('gs_probe');STORE.ls=true;}catch(e){STORE.ls=false;}
  const d=await idbGet('kv','state');STORE.idb=d!==undefined?true:!!(await dbp());
  if(d&&d.v===1&&(d.savedAt||0)>(S.savedAt||0)){S=Object.assign(fresh(),d);S.swaps??=[];S.alarm1??=60;S.alarm2??=0;S.icsTasks??=true;S.zoom??=1;fixPay(S);render();}
  else if(S.workers.length||S.tasks.length)idbPut('kv',S,'state');
  storeSnapshot();
  try{if(navigator.storage?.persist)await navigator.storage.persist();}catch(e){}
}
const shiftBy=c=>S.shifts.find(s=>s.code===c);
const workers=(all)=>S.workers.filter(w=>w.service===S.service&&(all||!w.archived));
const mkey=(y,m)=>`${y}-${pad(m)}`;
function cells(y,m,wid){const n=daysInMonth(y,m);const a=(S.plan[mkey(y,m)]||{})[wid];return a?a.slice(0,n).concat(Array(Math.max(0,n-a.length)).fill(null)):Array(n).fill(null);}
function setCell(y,m,wid,d,code){const k=mkey(y,m);S.plan[k]??={};S.plan[k][wid]=cells(y,m,wid);S.plan[k][wid][d-1]=code||null;}
const codeOn=(wid,date)=>{const [y,m,d]=date.split('-').map(Number);return cells(y,m,wid)[d-1];};
const addDays=(date,n)=>{const [y,m,d]=date.split('-').map(Number);const t=new Date(Date.UTC(y,m-1,d+n));return iso(t.getUTCFullYear(),t.getUTCMonth()+1,t.getUTCDate());};
const todayStr=(dt=new Date())=>iso(dt.getFullYear(),dt.getMonth()+1,dt.getDate());
const hm=s=>{const [h,m]=s.split(':').map(Number);return h*60+m;};
// Intervalos de trabajo [inicio,fin) en minutos absolutos desde epoch local (Date.UTC con la hora de pared)
function interval(code,date){const s=shiftBy(code);if(!s||s.kind!=='work')return null;const [y,m,d]=date.split('-').map(Number);const base=Date.UTC(y,m-1,d)/60000+hm(s.start);return [base,base+shiftMinutes(s),s];}
const nowMin=(dt=new Date())=>Date.UTC(dt.getFullYear(),dt.getMonth(),dt.getDate(),dt.getHours(),dt.getMinutes())/60000;
function working(dt=new Date()){const t=nowMin(dt),td=todayStr(dt),out=[];for(const w of workers()){for(const dd of [addDays(td,-1),td]){const iv=interval(codeOn(w.id,dd),dd);if(iv&&t>=iv[0]&&t<iv[1])out.push({w,s:iv[2],end:iv[1],date:dd});}}return out;}
function upcoming(wid,dt=new Date(),limit=3,days=60){const t=nowMin(dt),td=todayStr(dt),r=[];for(let i=-1;i<days&&r.length<limit;i++){const dd=addDays(td,i),iv=interval(codeOn(wid,dd),dd);if(iv&&iv[0]>t)r.push({date:dd,s:iv[2],start:iv[0]});}return r;}
function nextRelevo(dt=new Date()){
  const current=working(dt);
  const end=current.length?Math.min(...current.map(x=>x.end)):null;
  const entries=workers().flatMap(w=>upcoming(w.id,dt,3,366).map(entry=>({...entry,w,at:entry.start})));
  return entries.filter(entry=>!end||entry.at>=end).sort((a,b)=>a.at-b.at)[0];
}
const fmtT=min=>{const d=new Date(min*60000);return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;};
const fmtD=min=>{const d=new Date(min*60000);return `${DS[d.getUTCDay()]} ${d.getUTCDate()}/${d.getUTCMonth()+1}`;};
function shiftInk(color){
  if(!/^#[0-9a-f]{6}$/i.test(color))return '#fff';
  const rgb=color.slice(1).match(/../g).map(hex=>{
    const v=parseInt(hex,16)/255;
    return v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4;
  });
  return 0.2126*rgb[0]+0.7152*rgb[1]+0.0722*rgb[2]>0.18?'#071322':'#fff';
}
const pill=c=>{const s=shiftBy(c);return `<span class="pill" style="color:${shiftInk(s?.color)};background:${s?s.color:'#64748b'}">${esc(c)}</span>`;};
const tcase=s=>s.toLowerCase().replace(/(^|[\s-])([a-záéíóúüñ])/g,(m,p,c)=>p+c.toUpperCase());
const wname=w=>S.hide?w.name.split(' ').map(p=>p[0]).join('.'):tcase(w.name);
const sname=w=>{if(S.hide)return wname(w);if(/^por determinar/i.test(w.name))return 'Por determinar';return tcase(w.name).split(' ')[0];};
const me=()=>S.workers.find(w=>w.id===S.me);

function sheet(html){$('#sheetbox').scrollTop=0;$('#sheetbox').innerHTML='<button class="sx" data-a="close" aria-label="Cerrar">✕</button>'+html;$('#sheet').hidden=false;}
function closeSheet(){$('#sheet').hidden=true;}
$('#sheet').addEventListener('click',e=>{if(e.target.id==='sheet')closeSheet();});

// ---------- vistas ----------
function render(){
  document.documentElement.dataset.theme=S.appearance||'auto';
  const view=$('#view');
  if(view.dataset.page!==tab){
    view.dataset.page=tab;
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)view.animate?.([{opacity:0.65,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:160});
  }
 $('#brand-service').textContent=S.services.find(s=>s.id===S.service)?.name||''; $('#tabs').querySelectorAll('button').forEach(b=>{const active=b.dataset.t===(tab==='nomina'?'ajustes':tab);b.classList.toggle('on',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}); try{$('#view').innerHTML=({inicio:vInicio,cuadrante:vCuadrante,personal:vPersonal,tareas:vTareas,ajustes:vAjustes,nomina:vNomina})[tab]();}catch(e){console.error(e);$('#view').innerHTML=`<div class="card warn"><b>Algo ha fallado en esta pantalla</b><p class="muted">${esc(String(e&&e.message||e))}</p><button class="btn sm" data-a="pgoinicio">Volver al inicio</button></div>`;}$('main').style.maxWidth=tab==='cuadrante'?'none':'';if(tab==='ajustes')loadFiles();if(tab==='cuadrante')scrollToday(); }
function scrollToday(){const g=document.querySelector('.grid'),th=g&&g.querySelector('th.today');if(g&&th){const nw=g.querySelector('th.n')?.offsetWidth||0;g.scrollLeft=Math.max(0,th.offsetLeft-nw-th.offsetWidth*1.5);}}
async function loadFiles(){const el=$('#filelist');if(!el)return;const fs=((await idbAll('files'))||[]).sort((a,b)=>b.ts-a.ts);if(!$('#filelist'))return;$('#filelist').innerHTML=fs.length?fs.map(f=>`<div class="wl" style="flex-wrap:wrap"><div class="sp" style="flex:1 1 100%;overflow-wrap:anywhere;font-size:14px">${esc(f.name.replace(/^[0-9a-f]{8}-/,""))}<div class="muted">${new Date(f.ts).toLocaleDateString('es-ES')} · ${(f.size/1024).toFixed(0)} KB</div></div><button class="btn sec sm" data-a="fopen" data-id="${f.id}">Abrir</button><button class="btn sec sm" data-a="fshare" data-id="${f.id}">Compartir</button><button class="btn sec sm" data-a="freimp" data-id="${f.id}">Reimportar</button><button class="btn bad sm" data-a="fdel" data-id="${f.id}">✕</button></div>`).join(''):'<p class="muted">Aún no hay PDFs guardados. Se guardan al aplicar una importación.</p>';}

function countdown(target, now=Date.now()){
  const seconds=Math.max(0,Math.ceil((target-now)/1000));
  const days=Math.floor(seconds/86400);
  return (days?days+' d · ':'')+[Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60,seconds%60].map(pad).join(':');
}
function clockCard(label,entry){
  if(!entry)return `<div class="card clock-card"><b>${label}</b><p class="muted">Sin entradas próximas en el cuadrante cargado.</p></div>`;
  const {s,date}=entry;
  const target=new Date(date+'T'+s.start).getTime();
  const day=new Date(target).toLocaleDateString('es-ES',{weekday:'short',day:'numeric',month:'short'});
  return `<button class="card clock-card" data-a="showdate" data-date="${date}">
    <b>${uiIcon('clock')}${label}</b><strong data-countdown="${target}">${countdown(target)}</strong>
    <span>${esc(s.name)} · ${esc(s.code)}</span>
    <small>${day} · ${s.start}–${s.end}</small></button>`;
}
function tick(){
  if(tab!=='inicio'||document.hidden||!$('#sheet').hidden)return;
  const now=Date.now();
  for(const node of document.querySelectorAll('[data-countdown]')){
    const target=Number(node.dataset.countdown);
    if(now>=target){render();return;}
    node.textContent=countdown(target,now);
  }
}
function phoneLinks(raw){
  const digits=raw.trim().replace(/[\s().-]/g,'');
  let number=digits.replace(/^(\+|00)/,'');
  if(/^\d{9}$/.test(digits))number='34'+digits;
  if(!/^[1-9]\d{6,14}$/.test(number))return '';
  return `<a class="btn sec sm" href="tel:+${number}">Llamar</a><a class="btn sm" href="https://wa.me/${number}" rel="noopener noreferrer" target="_blank">WhatsApp</a>`;
}
function equityPanel(rows){
  if(rows.length<2)return '<p class="muted">Se necesitan dos personas con turnos registrados para comparar.</p>';
  const metrics=[['total','Horas',' h'],['nights','Noches',''],['festive','Horas festivas',' h'],['free','Fines de semana libres','']];
  const gaps=metrics.map(([key,label,unit])=>{
    const values=rows.map(row=>row[key]);
    const low=Math.min(...values),high=Math.max(...values);
    return `<div><span>${label}</span><strong>${n1(high-low)}${unit}</strong><small>${n1(low)} – ${n1(high)}${unit}</small></div>`;
  });
  const comparable=rows.every(r=>r.periods===rows[0].periods);
  return `<h3>Indicador de equidad</h3>
    <p class="muted">Diferencia entre el máximo y el mínimo. Cero indica igualdad. Se cuenta una noche cuando al menos la mitad del turno es nocturna.</p>
    <div class="equity-grid">${gaps.join('')}</div>
    ${comparable?'':'<p class="warn">Hay meses distintos cargados por persona. Compara los meses comunes.</p>'}
    ${rows.some(r=>r.incomplete)?'<p class="muted">Hay casillas sin identificar. Los resultados son parciales.</p>':''}`;
}
function dateShort(date){
  const [y,m,d]=date.split('-');
  return d+'/'+m+'/'+y;
}
function forecast(wid,today){
  const kind=day=>shiftBy(codeOn(wid,day))?.kind;
  const current=kind(today);
  let streak=0;
  if(current==='work'||current==='off'){
    while(streak<366&&kind(addDays(today,-streak))===current)streak++;
  }
  let first='',weekend='',long='',run=0,workDays=0,unknown=false;
  const holidays=[];
  for(let i=0;i<366;i++){
    const date=addDays(today,i),type=kind(date);
    if(type==='work'&&S.config.holidays.includes(date))holidays.push(date);
    if(!first){
      if(!type)unknown=true;
      if(type==='work')workDays++;
    }
    run=type==='off'?run+1:0;
    if(run&&!first)first=date;
    if(run===3&&!long)long=addDays(date,-2);
    if(!weekend&&run>=2&&new Date(date+'T12:00').getDay()===0)weekend=addDays(date,-1);
  }
  return {current,streak,first,weekend,long,workDays,unknown,holidays};
}
function forecastCard(wid,today){
  const f=forecast(wid,today);
  const title=f.current==='off'?'Días libres seguidos':f.current==='work'?'Días de trabajo seguidos':'Hoy';
  const dateButton=date=>date?`<button data-a="showdate" data-date="${date}">${dateShort(date)} ›</button>`:'Sin confirmar';
  const extra=f.first&&!f.unknown&&f.workDays?` · ${f.workDays} ${f.workDays===1?'turno':'turnos'} desde hoy`:'';
  return `<section class="card forecast"><div class="ct">${uiIcon('calendar')}<b>Previsión de descansos</b></div>
    <div>${title}<strong>${f.streak||esc(shiftBy(codeOn(wid,today))?.name||'Sin datos')}</strong></div>
    <div><span>${f.current==='off'?'Descanso actual':'Primer libre registrado'}${extra}</span>${f.first===today?'Hoy':dateButton(f.first)}</div>
    <div>Fin de semana libre desde ${dateButton(f.weekend)}</div>
    <div>3 o más libres desde ${dateButton(f.long)}</div>
    <div>Festivos con turno <span>${f.holidays.slice(0,3).map(dateShort).join(' · ')||'Sin confirmar'}</span></div>
    <small>Según las fechas de inicio del cuadrante. Solo cuentan los días marcados como libres.</small></section>`;
}
function substituteOptions(owner,date){
  const [y,m]=date.split('-').map(Number);
  const code=codeOn(owner,date),shift=shiftBy(code);
  if(shift?.kind!=='work'||!shift.start||!shift.end)return [];
  const start=new Date(date+'T'+shift.start);
  const end=new Date((shift.end<=shift.start?addDays(date,1):date)+'T'+shift.end);
  return workers().filter(w=>w.id!==owner&&!/^por determinar/i.test(w.name)).map(w=>{
    const at=i=>shiftBy(codeOn(w.id,addDays(date,i)));
    const existing=at(0);
    const total=monthHours(cells(y,m,w.id),y,m,S.shifts,S.config).total;
    const projected=total+shiftMinutes(shift)/60;
    const reasons=[];
    if(!existing)reasons.push('Día sin confirmar');
    else if(existing.kind!=='off')reasons.push(existing.kind==='work'?'Ya trabaja':'Ausencia registrada');
    let consecutive=1;
    const rests=[];
    if(!reasons.length)for(const direction of [-1,1]){
      const adjacent=at(direction);
      if(!adjacent)reasons.push(direction<0?'Falta el día anterior':'Falta el día siguiente');
      if(direction===1&&shift.end<=shift.start&&shift.end!=='00:00'&&adjacent?.kind==='absence')reasons.push('La noche coincide con una ausencia');
      if(adjacent?.kind!=='work')continue;
      if(!adjacent.start||!adjacent.end){reasons.push('Horario incompleto');continue;}
      const before=direction<0;
      const previousEnd=adjacent.end<=adjacent.start?date:addDays(date,-1);
      const gap=before?start-new Date(previousEnd+'T'+adjacent.end):new Date(addDays(date,1)+'T'+adjacent.start)-end;
      const hours=gap/3600000;
      rests.push(n1(hours)+' h '+(before?'antes':'después'));
      if(hours<12)reasons.push(hours<0?'Solapamiento':'Descanso inferior a 12 h');
      for(let i=1;i<=7&&at(i*direction)?.kind==='work';i++)consecutive++;
    }
    if(consecutive>7)reasons.push('Superaría 7 días seguidos');
    return {w,total,projected,rests,reasons,consecutive};
  }).sort((a,b)=>Number(!!a.reasons.length)-Number(!!b.reasons.length)||a.projected-b.projected);
}
function substituteSheet(initialDate,initialOwner){
  const month=planningMonth();
  const today=todayStr();
  const date=initialDate||(['dia','semana'].includes(V.mode)?V.date:today.startsWith(month)?today:month+'-01');
  sheet(`<h2>Buscador de sustitutos</h2>
    <label>Fecha de inicio<input type="date" id="cover-date" value="${date}"></label>
    <label>Turno que se quiere cubrir<select id="cover-owner"></select></label>
    <div id="cover-result" aria-live="polite"></div><button class="btn sec sm" data-a="planning">‹ Planificación</button>`);
  const input=$('#cover-date'),select=$('#cover-owner'),result=$('#cover-result');
  function show(){
    if(!select.value){result.textContent='Sin turnos de trabajo registrados para esta fecha.';return;}
    const options=substituteOptions(select.value,input.value);
    result.innerHTML=`<p class="muted">Por menor carga mensual prevista. Se requiere día libre, 12 h de descanso y un máximo de 7 días seguidos. Confirma la disponibilidad con la persona.</p>
      ${options.some(o=>!o.reasons.length)?'':'<p>Sin candidatos confirmados por el cuadrante.</p>'}
      ${options.map(({w,total,projected,reasons,rests,consecutive})=>`<div class="candidate">
        <strong>${esc(wname(w))}</strong>
        <span>${reasons.length?reasons.join(' · '):n1(total)+' → '+n1(projected)+' h este mes · '+consecutive+' días en la secuencia'}</span>
        <small>${rests.join(' · ')}</small>
        ${reasons.length?'':`<button class="btn sm" data-cover="${esc(w.id)}">Revisar sustitución</button>`}
      </div>`).join('')}`;
    result.querySelectorAll('[data-cover]').forEach(button=>{
      button.onclick=()=>swapSheet(select.value,input.value,button.dataset.cover);
    });
  }
  function populate(){
    const previous=select.value||initialOwner;
    select.innerHTML=input.value?workers().map(w=>{
      const s=shiftBy(codeOn(w.id,input.value));
      return s?.kind==='work'?`<option value="${esc(w.id)}" ${w.id===previous?'selected':''}>${esc(wname(w))} · ${esc(s.code)} · ${s.start}–${s.end}</option>`:'';
    }).join(''):'';
    show();
  }
  input.onchange=populate;select.onchange=show;populate();
}


function compareTeam(year,month){
  const months=month?[month]:Array.from({length:12},(_,i)=>i+1);
  const rows=workers().filter(w=>!/^por determinar/i.test(w.name)).map(w=>{
    const row={w,total:0,extra:0,nights:0,nightHours:0,festive:0,free:0,both:0,split:0,missing:0,vac:0,used:0,known:0,periods:"",incomplete:false};
    for(const m of months){
      const codes=cells(year,m,w.id);
      if(!codes.some(Boolean))continue;
      row.known++;
      row.periods+=m+',';
      if(codes.some(code=>!shiftBy(code)))row.incomplete=true;
      const hours=monthHours(codes,year,m,S.shifts,S.config);
      row.total+=hours.total;
      row.extra+=Math.max(0,hours.total-compFor(year));
      row.nightHours+=hours.night;
      row.festive+=hours.festive;
      codes.forEach((code,i)=>{
        const date=iso(year,m,i+1);
        const shift=shiftBy(code);
        if(code==='V'){
          row.vac++;
          if(date<=todayStr())row.used++;
        }
        if(shift?.kind==='work'&&breakdown(shift,date,S.config).night>=shiftMinutes(shift)/2&&shiftMinutes(shift)>0)row.nights++;
        if(dow(year,m,i+1)!==6)return;
        const sunday=shiftBy(codeOn(w.id,addDays(date,1)));
        if(!shift||!sunday){row.missing++;return;}
        const worked=Number(shift.kind==='work')+Number(sunday.kind==='work');
        if(worked===2)row.both++;
        else if(worked===1)row.split++;
        else if(shift.kind==='off'&&sunday.kind==='off')row.free++;
        else row.missing++;
      });
    }
    return row;
  }).filter(r=>r.known);
  if(!rows.length)return '';
  const avg=rows.reduce((sum,r)=>sum+r.total,0)/rows.length;
  const max=Math.max(1,...rows.map(r=>r.total));
  const days=[[1,1,'Año Nuevo'],[1,6,'Reyes'],[12,24,'Nochebuena'],[12,25,'Navidad'],[12,31,'Nochevieja']].filter(([m])=>!month||month===m);
  const head=['Persona','Ordinarias','Extra','Noches','H noct.','H fest.','Finde libre','Trabajado','Parcial','Sin clasificar','Vac. hasta hoy','Vac. previstas'];
  return `<h2>Equilibrio del equipo</h2><div class="card compare">${equityPanel(rows)}
    <p class="muted">Media de ${n1(avg)} h por persona · ${month?MES[month-1]:'Año '+year}</p>
    ${rows.map(r=>`<div class="balance"><div class="row"><strong class="sp">${esc(wname(r.w))}</strong><span>${n1(r.total)} h</span><small>${r.total>avg?'+':''}${n1(r.total-avg)} h</small></div>
    <div class="bar"><i style="width:${r.total/max*100}%"></i></div></div>`).join('')}
    <div class="scroll-table"><table><thead><tr>${head.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>
    ${rows.map(r=>`<tr><th>${esc(wname(r.w))}</th>${[r.total-r.extra,r.extra,r.nights,r.nightHours,r.festive,r.free,r.both,r.split,r.missing,r.used,r.vac-r.used].map(n=>`<td>${n1(n)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <p class="muted">Según los meses cargados. Extra estimada sobre ${n1(compFor(year))} h al mes. El fin de semana se asigna al sábado, por fecha de inicio. Dos libres cuentan como libre, un turno como parcial. Las ausencias sin trabajo y los datos incompletos quedan sin clasificar.</p>
    ${month?'':`<h2>Vacaciones de ${year}</h2>${rows.map(r=>{
      const allowance=r.w.leave?.[year];
      return `<div class="wl"><span class="sp">${esc(wname(r.w))}</span><span>${r.vac} programados</span><span>${allowance==null?'Sin cupo':n1(allowance-r.vac)+' por asignar'}</span></div>`;
    }).join('')}<small>Configura los días disponibles en cada ficha. Los días V hasta hoy se cuentan según lo planificado.</small>`}
    ${days.length?`<h2>Turnos en fechas especiales</h2>${days.map(([m,d,label])=>{
      const entries=rows.map(({w})=>{
        const s=shiftBy(codeOn(w.id,iso(year,m,d)));
        return s?.kind==='work'?esc(wname(w))+' · '+esc(s.code):'';
      }).filter(Boolean);
      return `<div class="holiday"><b>${label}</b><span>${entries.join(' / ')||'Sin turnos registrados'}</span></div>`;
    }).join('')}`:''}</div>`;
}
function payReview(year,month,R){
  const owner=me().id;
  const records=S.receipts?.[owner]||{};
  const current=records[mkey(year,month)]||{};
  const difference=current.net==null?'Pendiente de registrar':mny(r1(current.net-R.liq));
  const history=Object.keys(records).sort().reverse();
  return `<div class="card"><div class="ct"><b>Comprobar nómina</b></div>
    ${PV.hide?'':`<label>Importe neto cobrado (€)<input type="number" step="0.01" min="0" inputmode="decimal" data-a="receipt" data-k="net" value="${current.net??''}"></label>
    <div class="wl"><span class="sp">Cobrado menos estimado</span><b>${difference}</b></div>`}
    <label>Horas extra abonadas<input type="number" min="0" step="0.01" inputmode="decimal" data-a="receipt" data-k="paid" value="${current.paid??''}"></label>
    <p class="muted">Estimadas ${n1(R.otH)} h · ${current.paid==null?'Pendientes de verificar':n1(Math.max(0,R.otH-current.paid))+' h por abonar'}</p>
    <div class="wl"><span class="sp">Plus de responsable estimado</span><b>${mny(R.lines.filter(l=>/^Responsable/i.test(l.label)).reduce((sum,l)=>sum+l.amt,0))}</b></div>
    ${history.length?`<details><summary>Historial de nóminas</summary>${history.map(key=>{
      const item=records[key];
      return `<button class="receipt" data-a="paymonth" data-date="${esc(key)}"><strong>${esc(key)}</strong><span>${item.net==null?'—':mny(item.net)}</span><small>${item.paid??'—'} h extra abonadas</small></button>`;
    }).join('')}</details>`:''}</div>`;
}


const iconPaths={
  message:'M4 4h16v13H9l-5 4ZM8 9h8M8 13h5',
  calendar:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM7 3v4m10-4v4M3 10h18M8 15h2m4 0h2',
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
  person:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-1a8 6 0 0 1 16 0v1',
  backup:'M7 18H6a4 4 0 0 1-1-8 7 7 0 0 1 14 0 4 4 0 0 1-1 8h-1M12 21V10m-4 4 4-4 4 4',
  check:'M21 12a9 9 0 1 1-9-9h3M8 11l4 4 9-10',
  storage:'M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0',
  upload:'M3 15v4q0 2 2 2h14q2 0 2-2v-4M12 15V3m-5 5 5-5 5 5',
  download:'M3 15v4q0 2 2 2h14q2 0 2-2v-4M12 3v12m-5-5 5 5 5-5',
  folder:'M3 7q0-2 2-2h5l2 3h7q2 0 2 2v8q0 2-2 2H5q-2 0-2-2ZM3 11h18',
  lock:'M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
  bell:'M5 10a7 7 0 0 1 14 0v4l2 3H3l2-3ZM10 21h4',
  warning:'M12 3 2 21h20ZM12 10v4m0 3v.2',
  shifts:'M4 4h6v6H4ZM14 4h6v6h-6ZM4 14h6v6H4ZM14 14h6v6h-6Z',
  pay:'M4 5h16v14H4ZM4 9h16M8 15h4',
  relay:'M3 7h17l-4-4m5 14H4l4 4'
};
function uiIcon(name){
  return `<svg class="ui-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${iconPaths[name]}"/></svg>`;
}
function vInicio(){
  const dt=new Date(),w=working(dt),nr=nextRelevo(dt),m=me(),td=todayStr(dt);
  const mc=m?codeOn(m.id,td):null,ms=mc?shiftBy(mc):null;
  const day=dt.toLocaleDateString('es-ES',{weekday:'long',day:'numeric',month:'long'});
  let h=`<div class="home-layout"><header class="today-strip">
    <div><h1>${day}</h1>
    ${m?`<div class="today-shift">${ms?.kind==='work'?`Hoy · ${esc(ms.name)} · ${ms.start}–${ms.end}`:ms?esc(ms.name||mc):'Hoy sin turno asignado'}</div>`:''}</div>
    <time>${pad(dt.getHours())}:${pad(dt.getMinutes())}</time>
  </header>`;
  if(S.workers.length){
    const end=w.length?Math.min(...w.map(x=>x.end)):null;
    const label=!nr||nr.at===end?'Próximo relevo':'Próxima entrada del equipo';
    const target=nr?new Date(nr.date+'T'+nr.s.start).getTime():null;
    h+=`<section class="card handover" aria-label="Servicio y relevo">
      <h2>${uiIcon('relay')}Ahora en servicio y próximo relevo</h2>
      <div class="handover-track">
        <div class="handover-step">
          <small>En servicio</small>
          ${w.length?w.map(({w:worker,s,end})=>`<div class="handover-row">
            <strong>${esc(wname(worker))}</strong>${pill(s.code)}
            <span>hasta ${fmtT(end)}</span>
          </div>`).join(''):'<span>Sin vigilante en el cuadrante actual</span>'}
        </div>
        <div class="handover-step">
          <small>${label}</small>
          ${nr?`<button class="handover-row" data-a="showdate" data-date="${nr.date}">
            <strong>${esc(wname(nr.w))}</strong>${pill(nr.s.code)}
            <span>${nr.date===td?'':fmtD(nr.at)+' · '}${nr.s.start}–${nr.s.end}</span>
          </button>
          <div class="handover-time">Faltan <strong data-countdown="${target}">${countdown(target)}</strong></div>`:'<span>Sin próximas entradas registradas</span>'}
        </div>
      </div>
    </section>`;
    if(m)h+=clockCard('Mi próxima entrada',upcoming(m.id,dt,1,366)[0]);
  }
  if(m)h+=forecastCard(m.id,td);
  if(S.workers.length&&(!S.lastBackup||Date.now()-S.lastBackup>14*864e5))h+=`<div class="card warn"><div class="ct">${uiIcon('backup')}<b>Copia de seguridad</b></div><p style="margin:4px 0 8px">${S.lastBackup?'Hace más de 2 semanas de tu última copia.':'Todavía no has hecho ninguna copia.'} Guarda el archivo en iCloud Drive para llevarlo a otro dispositivo.</p><button class="btn sm" data-a="bk">Guardar copia ahora</button></div>`;
  if(!S.workers.length){h+=`<div class="card onboarding"><div class="ct">${uiIcon('calendar')}<b>Empieza en 2 pasos</b></div><div class="step"><span>1</span><div><b>Importa el cuadrante</b><div class="muted">Sube el PDF del mes (o el anual). La app detecta personal y turnos.</div><button class="btn sm" style="margin-top:8px" data-a="pgoimp">Importar cuadrante</button></div></div><div class="step"><span>2</span><div><b>Elige quién eres</b><div class="muted">Así verás tus turnos, horas y nómina.</div></div></div></div>`;return h+`</div>`;}
  if(m){const up=upcoming(m.id,dt,4);h+=`<div class="card"><div class="ct">${uiIcon('calendar')}<b>Mis próximos turnos</b></div>`+(up.length?up.map(u=>`<div class="wl">${pill(u.s.code)}<span>${fmtD(u.start)}</span><span class="sp"></span><span class="muted">${u.s.start}–${u.s.end}</span></div>`).join(''):'<p class="muted">Sin turnos próximos.</p>')+`</div>`;
    const hh=monthHours(cells(dt.getFullYear(),dt.getMonth()+1,m.id),dt.getFullYear(),dt.getMonth()+1,S.shifts,S.config);h+=`<div class="card"><div class="ct">${uiIcon('clock')}<b>${MES[dt.getMonth()]}: mis horas</b></div><div class="row"><span class="big" style="font-size:26px">${hh.total}h</span><span class="muted">nocturnas ${hh.night}h · festivas ${hh.festive}h</span></div>${(()=>{const c=compFor(dt.getFullYear()),ex=Math.max(0,hh.total-c);return `<div class="muted" style="margin-top:6px">Cómputo ${String(c).replace('.',',')} h · ${ex>0?`<b style="color:#d97706">${r1(ex)} h extra</b>`:`te quedan ${r1(Math.max(0,c-hh.total))} h para el cómputo`}</div>`;})()}</div>`;
  } else h+=`<div class="card"><div class="ct">${uiIcon('person')}<b>¿Quién eres?</b></div><p class="muted" style="margin:0 0 8px">Elígete para ver tus turnos, horas y nómina.</p><select data-a="me"><option value="">Elige tu nombre…</option>${workers(true).map(w=>`<option value="${w.id}">${esc(wname(w))}</option>`).join('')}</select></div>`;
  const dayList=workers().map(w=>({w,c:codeOn(w.id,td)})).filter(x=>x.c);
  if(dayList.length)h+=`<div class="card"><div class="ct">${uiIcon('calendar')}<b>Turnos de hoy</b></div>`+dayList.map(x=>`<div class="wl"><span class="dot" style="background:${x.w.color}"></span>${esc(wname(x.w))}<span class="sp"></span>${pill(x.c)}</div>`).join('')+`</div>`;
  if(m){const nc=payCalc(dt.getFullYear(),dt.getMonth()+1);if(nc.R)h+=`<div class="card pay-link" data-a="gonomina"><div class="row">${uiIcon('pay')}<b class="sp">Nómina de ${PMES[dt.getMonth()]}</b><span class="muted">Ver ›</span></div><div class="big" style="font-size:26px">${PV.hide?'•••• €':eur(nc.R.liq)}</div><div class="muted">Líquido estimado · IRPF ${nc.R.tipo.toString().replace('.',',')} %</div></div>`;}
  const pend=S.tasks.filter(t=>!t.done).sort((a,b)=>(a.due||'9')<(b.due||'9')?-1:1).slice(0,4);
  h+=`<div class="card"><div class="ct">${uiIcon('check')}<b>Tareas pendientes</b></div>`+(pend.length?pend.map(t=>`<div class="wl"><span class="priority-marker" aria-label="Prioridad ${esc(t.pri)}" data-priority="${esc(t.pri)}"></span> ${esc(t.title)}<span class="sp"></span><span class="muted">${t.due||''}</span></div>`).join(''):'<p class="muted">Nada pendiente.</p>')+`</div>`;
  return h+'</div>';
}
const swapSet=()=>new Set(S.swaps.filter(x=>!x.undone).flatMap(x=>x.changes.map(c=>c.wid+'|'+c.date)));
const mondayOf=d=>{const [y,m,dd]=d.split('-').map(Number);return addDays(d,-((dow(y,m,dd)+6)%7));};
function hoursFor(wid,dates){let t=0,n=0,f=0;for(const d of dates){const r=breakdown(shiftBy(codeOn(wid,d)),d,S.config);t+=r.total;n+=r.night;f+=r.festive;}return {total:t/60,night:n/60,festive:f/60};}

function monthPicker(){
  const {y,m}=V;
  const first=(dow(y,m,1)+6)%7;
  const selected=V.f==='all'?me():workers().find(w=>w.id===V.f);
  const codes=selected?cells(y,m,selected.id):[];
  const days=Array.from({length:daysInMonth(y,m)},(_,i)=>{
    const date=iso(y,m,i+1);
    const shift=shiftBy(codes[i]);
    return `<button data-a="pickday" data-date="${date}" ${date===todayStr()?'aria-current="date"':''}
      style="${i===0?'grid-column:'+(first+1):''}">${i+1}<small>${esc(shift?.code||'')}</small></button>`;
  });
  return `<details class="card month-picker"><summary>Calendario mensual${selected?' · '+esc(wname(selected)):''}</summary>
    <div class="month-days">${['L','M','X','J','V','S','D'].map(d=>'<b>'+d+'</b>').join('')}${days.join('')}</div></details>`;
}

const snapshotKey='daily-snapshots';
async function storeSnapshot(){
  if(!S.workers.length&&!S.tasks.length&&!Object.keys(S.plan).length)return;
  const db=await dbp();
  if(!db)return;
  const transaction=db.transaction('kv','readwrite');
  const kv=transaction.objectStore('kv');
  const request=kv.get(snapshotKey);
  request.onsuccess=()=>{
    const today=todayStr();
    const snapshots=request.result||[];
    if(snapshots[0]?.day===today)return;
    const {history,...data}=S;
    snapshots.unshift({day:today,data});
    kv.put(snapshots.slice(0,7),snapshotKey);
  };
}
async function showSnapshots(){
  const copies=await idbGet('kv',snapshotKey);
  sheet(`<h2>Copias automáticas</h2><p class="muted">Primera versión de cada día de uso, hasta siete días en este dispositivo. Los PDF y el historial se conservan aparte.</p>
    ${copies?.length?copies.map(({day},i)=>`<div class="wl"><b class="sp">${day}</b><button class="btn sec sm" data-snapshot="${i}">Recuperar</button></div>`).join(''):'Todavía no hay copias locales.'}`);
  for(const button of document.querySelectorAll('[data-snapshot]')){
    button.onclick=()=>{
      if(!confirm('¿Sustituir los datos actuales por la copia seleccionada?'))return;
      const snapshot=copies[Number(button.dataset.snapshot)];
      S=Object.assign(fresh(),snapshot.data,{pinHash:S.pinHash,history:S.history});
      fixPay(S);save();closeSheet();render();
    };
  }
}


function sectionHeader(title,actions=''){
  return `<header class="section-head"><h1>${title}</h1>${actions?'<div class="section-actions">'+actions+'</div>':''}</header>`;
}
function planningMonth(){
  if(['dia','semana'].includes(V.mode))return V.date.slice(0,7);
  return mkey(V.y,V.m);
}
function planningSheet(){
  const [year,month]=planningMonth().split('-').map(Number);
  const items=[
    ['substitute','person','Buscador de sustitutos','Disponibilidad, descansos y horas previstas'],
    ['swap','relay','Cambio de turno','Intercambio, cambio cruzado o sustitución'],
    ['review','clock','Revisar el mes','Cobertura y descansos del equipo'],
    ['whatsapp','message','Preparar WhatsApp','Cambios de turno, aviso de cuadrante o texto libre'],
    ['hist','backup','Versiones anteriores','Consultar o recuperar un cuadrante']
  ];
  sheet(`<h2>Planificación</h2><p class="muted">${MES[month-1]} ${year} · Equipo completo</p>
    <div class="plan-menu">${items.map(([action,icon,title,detail])=>`
      <button data-a="${action}">${uiIcon(icon)}<span><strong>${title}</strong><small>${detail}</small></span>›</button>`).join('')}</div>`);
}
function reviewMonth(){
  const [year,month]=planningMonth().split('-').map(Number);
  const team=workers();
  const data=team.some(w=>cells(year,month,w.id).some(Boolean));
  const gaps=data?uncovered(year,month):[];
  const issues=team.flatMap(w=>planningIssues(w.id,year,month).map(i=>({w,...i})));
  const coverageText=(S.config.minStaff??1)===0?'Control desactivado':gaps.length?'':'Sin huecos detectados';
  sheet(`<h2>Revisión · ${MES[month-1]} ${year}</h2>
    ${!data?'<p>Sin turnos cargados este mes.</p>':`
    <h3>Cobertura</h3>${coverageText}
    ${gaps.map(({day,gaps})=>`<div class="chg">Día ${day} · ${gaps.map(([a,b])=>hmm(a)+'–'+hmm(b)).join(', ')}</div>`).join('')}
    <h3>Descansos y códigos</h3>
    ${issues.map(i=>`<div class="chg">${esc(wname(i.w))} · Día ${i.day} · ${esc(i.msg)}</div>`).join('')||'Sin avisos en los turnos registrados.'}`}
    <p><button class="btn sec sm" data-a="planning">‹ Planificación</button></p>`);
}
function recordEdits(changes){
  const edits=changes.filter(c=>c.from!==c.to);
  if(!edits.length)return;
  S.edits??=[];
  S.edits.unshift({ts:Date.now(),changes:edits});
  S.edits=S.edits.slice(0,100);
}
function messageChanges(month){
  const records=[...S.swaps,...(S.edits||[])].filter(r=>!r.undone).sort((a,b)=>b.ts-a.ts);
  const latest=new Map();
  const team=new Map(workers().map(w=>[w.id,w]));
  for(const record of records){
    for(const c of record.changes){
      const key=c.date+'|'+c.wid;
      if(!c.date.startsWith(month+'-')||latest.has(key)||!team.has(c.wid))continue;
      latest.set(key,{...c,name:wname(team.get(c.wid)),ts:record.ts});
    }
  }
  return [...latest.values()].filter(c=>codeOn(c.wid,c.date)===c.to);
}
function publicShift(code){
  if(!code)return 'sin asignar';
  const s=shiftBy(code);
  if(!s||s.kind==='absence')return 'sin turno de servicio';
  if(s.kind==='off')return 'libre';
  return s.name+' ('+s.start+'–'+s.end+')';
}
function messageText(month,kind,changes){
  const [y,m]=month.split('-').map(Number);
  const period=MES[m-1].toLowerCase()+' de '+y;
  if(kind==='free')return 'Buenas, equipo. ';
  if(kind==='notice')return 'Buenas, equipo. Ya tenéis disponible el cuadrante de '+period+'. Echadle un ojo y avisadme si veis algún error. Gracias.';
  if(!changes.length)return '';
  const lines=changes.map(c=>'• '+c.name+' · '+c.date.slice(8)+'/'+pad(m)+' · '+publicShift(c.from)+' → '+publicShift(c.to));
  return 'Buenas, equipo. Os paso los cambios del cuadrante de '+period+':\n\n'+lines.join('\n')+'\n\nRevisadlo cuando podáis. Gracias.';
}
function messageSheet(){
  sheet(`<h2>Preparar WhatsApp</h2>
    <div class="row"><label class="sp">Mes<input id="wa-month" type="month" value="${planningMonth()}"></label>
    <label class="sp">Mensaje<select id="wa-kind"><option value="changes">Cambios</option><option value="notice">Cuadrante disponible</option><option value="free">Texto libre</option></select></label></div>
    <div id="wa-changes"></div>
    <label>Mensaje editable<textarea rows="7" id="wa-text"></textarea></label>
    <div class="row"><button id="wa-open" class="btn">Abrir WhatsApp</button><button id="wa-copy" class="btn sec">Copiar</button>
    <button class="btn sec sm" data-a="planning">‹ Volver</button></div>
    <p id="wa-status" role="status" class="muted"></p>`);
  const month=$('#wa-month'),kind=$('#wa-kind'),box=$('#wa-changes'),draft=$('#wa-text');
  const open=$('#wa-open'),copy=$('#wa-copy'),status=$('#wa-status');
  let rows=[],generated='',previousMonth=month.value,previousKind=kind.value;
  function refresh(){
    open.disabled=copy.disabled=!draft.value.trim();
    status.textContent='Elige el grupo o el contacto y confirma el envío en WhatsApp.';
  }
  function generate(){
    const selected=rows.filter((c,i)=>box.querySelector('[data-index="'+i+'"]')?.checked);
    generated=messageText(month.value,kind.value,selected);
    draft.value=generated;
    refresh();
  }
  function update(event){
    if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month.value))month.value=previousMonth;
    if(draft.value!==generated&&!confirm('¿Reemplazar el texto editado por el mensaje actualizado?')){
      month.value=previousMonth;kind.value=previousKind;
      if(event.target.type==='checkbox')event.target.checked=!event.target.checked;
      return;
    }
    if(event.target.type!=='checkbox'){
      previousMonth=month.value;previousKind=kind.value;
      rows=kind.value==='changes'?messageChanges(month.value):[];
      box.innerHTML=kind.value!=='changes'?'':rows.length?
        '<p class="muted">Marca los cambios que quieras comunicar. Se muestra el último cambio vigente por persona y día.</p><div class="wa-list">'+
        rows.map((c,i)=>`<label class="chg"><input type="checkbox" data-index="${i}" ${c.ts===rows[0].ts?'checked':''}>
        <span><b>${esc(c.name)} · Día ${c.date.slice(8)}</b><small>${esc(publicShift(c.from))} → ${esc(publicShift(c.to))}</small></span></label>`).join('')+'</div>':
        '<p class="muted">Sin cambios registrados este mes. Puedes elegir otro mes, avisar de que el cuadrante está disponible o escribir un mensaje.</p>';
    }
    generate();
  }
  month.onchange=kind.onchange=box.onchange=update;
  draft.oninput=refresh;
  copy.onclick=async()=>{
    try{await navigator.clipboard.writeText(draft.value);status.textContent='Mensaje copiado.';}
    catch{draft.focus();draft.select();status.textContent='Texto seleccionado. Usa la opción Copiar del dispositivo.';}
  };
  open.onclick=()=>{
    const url='https://wa.me/?text='+encodeURIComponent(draft.value.trim());
    if(url.length>7500){status.textContent='Mensaje largo. Usa Copiar y pégalo en WhatsApp.';return;}
    window.open(url,'_blank','noopener,noreferrer');
  };
  update({target:month});
}

function vCuadrante(){
  const SW=swapSet(),NOW=new Set(working().map(x=>x.w.id+'|'+x.date));V.date??=todayStr();const td=todayStr();const mode=V.mode;
  const mdates=()=>[...Array(daysInMonth(V.y,V.m))].map((_,i)=>iso(V.y,V.m,i+1));
  const wk=()=>{const m0=mondayOf(V.date);return [...Array(7)].map((_,i)=>addDays(m0,i));};
  const dates=mode==='mes'?mdates():mode==='semana'?wk():mode==='dia'?[V.date]:[];
  const title=mode==='mes'?`${MES[V.m-1]} ${V.y}`:mode==='semana'?`Semana del ${dates[0].slice(8)}/${dates[0].slice(5,7)}`:mode==='dia'?V.date.split('-').reverse().join('/'):`Año ${V.y}`;
  let ws=workers();if(V.f!=='all')ws=ws.filter(w=>w.id===V.f);
  const fw=V.f!=='all'?S.workers.find(w=>w.id===V.f):null;
  let h=sectionHeader('Cuadrante','<button class="btn sm" data-a="planning">Planificación</button>')+`<div class="qhead period-panel"><div class="row"><button class="btn sec sm" aria-label="Periodo anterior" data-a="mm" data-d="-1">‹</button><b class="sp" style="text-align:center;font-size:17px" data-a="today">${title}</b><button class="btn sec sm" aria-label="Periodo siguiente" data-a="mm" data-d="1">›</button></div>
  <div class="period-controls"><div class="seg segmented">${['dia','semana','mes','año'].map(k=>`<button class="btn ${k===mode?'':'sec'} sm" aria-pressed="${k===mode}" data-a="mode" data-m="${k}">${{dia:'Día',semana:'Sem.',mes:'Mes',año:'Año'}[k]}</button>`).join('')}</div><div class="period-actions"><button class="btn ol sm" data-a="today">Hoy</button>${S.me?`<button class="btn ${V.f===S.me?'':'sec'} sm" data-a="solome">Solo yo</button>`:''}<button class="btn sec sm" data-a="qmenu" aria-label="Más opciones">⋯</button></div></div>${fw?`<div class="muted" style="margin-top:6px">${esc(wname(fw))} <b data-a="clearf" style="color:var(--ac)">✕ quitar filtro</b></div>`:''}</div>`;
  if(!ws.length)return h+`<div class="card muted">No hay personal. Importa un cuadrante en Más o añade vigilantes en Equipo.</div>`;
  if(mode==='mes')h+=monthPicker();
  if(mode==='año'){
    const w=V.f!=='all'?ws[0]:(me()||ws[0]);
    h+=`<div class="card"><b>${esc(wname(w))}</b><div style="overflow:auto"><table class="q" style="font-size:10px">`+[...Array(12)].map((_,mi)=>{const m=mi+1,n=daysInMonth(V.y,m),c=cells(V.y,m,w.id),hh=hoursFor(w.id,[...Array(n)].map((_,i)=>iso(V.y,m,i+1)));
      return `<tr data-a="gomonth" data-m="${m}"><td class="n" style="min-width:34px;max-width:34px">${MES[mi].slice(0,3)}</td>`+[...Array(31)].map((_,i)=>{const x=i<n?c[i]:null,s=shiftBy(x);return `<td style="min-width:9px;height:18px;padding:1px">${i<n?`<div style="height:14px;border-radius:3px;background:${x?(s?s.color:'#64748b'):'var(--ln)'}"></div>`:''}</td>`;}).join('')+`<td style="min-width:42px;padding-left:4px">${hh.total}h</td></tr>`;}).join('')+`</table></div><p class="muted">Toca un mes para abrirlo. Las casillas grises están vacías.</p></div>`;
    return h;
  }
  if(mode==='dia'){
    h+=`<div class="card">`+ws.map(w=>{const c=codeOn(w.id,V.date),s=shiftBy(c),nt=S.notes[w.id+'|'+V.date];return `<div class="wl" data-a="cell" data-w="${w.id}" data-date="${V.date}" style="${SW.has(w.id+'|'+V.date)?'outline:2px dashed var(--ac);outline-offset:-2px;border-radius:8px':''}"><span class="dot" style="background:${w.color}"></span><div class="sp">${esc(wname(w))}${nt?`<div class="muted">Nota · ${esc(nt)}</div>`:''}</div>${c?pill(c):'<span class="muted">—</span>'}<span class="muted">${s&&s.start?s.start+'–'+s.end:s?esc(s.name):''}</span></div>`;}).join('')+`</div>`;
  } else {
    h+=`<div class="grid"><table class="q" style="--z:${S.zoom||1}"><tr><th class="n" scope="col">Personal</th>`+dates.map(d=>{const [y,m,dd]=d.split('-').map(Number);return `<th class="${d===td?'today':''}" data-a="day" data-date="${d}">${DS[dow(y,m,dd)]}<br>${dd}</th>`;}).join('')+`</tr>`;
    for(const w of ws)h+=`<tr><td class="n"><span class="dot" style="display:inline-block;background:${w.color}"></span> ${esc(sname(w))}</td>`+dates.map(d=>{const x=codeOn(w.id,d),s=shiftBy(x),[y,m,dd]=d.split('-').map(Number),we=[0,6].includes(dow(y,m,dd));return `<td class="c ${we?'we':''} ${d===td?'today':''}" data-a="cell" data-w="${w.id}" data-date="${d}">${x?`<b class="${NOW.has(w.id+'|'+d)?'now':''} ${S.noResp[w.id+'|'+d]?'nr':''}" style="color:${shiftInk(s?.color)};background:${s?s.color:'#64748b'};${SW.has(w.id+'|'+d)?'outline:2px dashed var(--tx);outline-offset:-3px':''}">${esc(x)}</b>`:''}</td>`;}).join('')+`</tr>`;
    h+=`</table></div>`;
  }
  h+=`<h2>Horas · nocturnas · festivas</h2><div class="card">`+ws.map(w=>{const hh=hoursFor(w.id,dates),iss=mode==='mes'?planningIssues(w.id,V.y,V.m):[];return `<div class="wl"><span class="dot" style="background:${w.color}"></span><b>${esc(wname(w))}</b><span class="sp"></span><span>${hh.total}h</span><span class="muted" style="font-size:12.5px">N ${hh.night} · F ${hh.festive}</span>${iss.length?`<span class="warn" data-a="iss" data-w="${w.id}">⚠${iss.length}</span>`:''}</div>`;}).join('')+`</div>`;
  if(S.swaps.length)h+=`<h2>Cambios de turno</h2><div class="card">`+S.swaps.slice(0,6).map(x=>`<div class="chg" ${x.undone?'style="opacity:.5"':''}><b>${x.type==='mismo'?'Intercambio':x.type==='cruce'?'Cambio cruzado':'Sustitución'}</b> · ${new Date(x.ts).toLocaleDateString('es-ES')}${x.undone?' · deshecho':''}<br>${x.changes.map(c=>`${esc(wname(S.workers.find(w=>w.id===c.wid)||{name:'?'}))} ${c.date.slice(8)}/${c.date.slice(5,7)}: ${esc(c.from||'—')}→${esc(c.to||'—')}`).join(' · ')}${x.note?`<br><i>${esc(x.note)}</i>`:''}${x.undone?'':` <button class="btn sec sm" data-a="unswap" data-id="${x.id}">Deshacer</button>`}</div>`).join('')+`</div>`;
  const used=new Set(['M','T','N','L','V','B','D12','N12']);ws.forEach(w=>dates.forEach(d=>{const c=codeOn(w.id,d);if(c)used.add(c);}));
  h+=`<div class="sw">${S.shifts.filter(x=>used.has(x.code)).map(x=>`<b style="color:${shiftInk(x.color)};background:${x.color}">${esc(x.code)} ${esc(x.name)}</b>`).join('')}</div><div class="hint">Toca una casilla para cambiar el turno · «Solo yo» deja solo tu fila</div>`;
  return h;
}
// ---------- estadísticas ----------
function yearStats(wid,y){
  const r={hours:Array(12).fill(0),night:0,festive:0,worked:0,off:0,vac:0,baja:0,form:0,wkWorked:0,wkFree:0,ot:0,known:false};
  for(let m=1;m<=12;m++){const c=cells(y,m,wid);c.forEach((code,i)=>{if(!code)return;r.known=true;const date=iso(y,m,i+1),s=shiftBy(code),b=breakdown(s,date,S.config),w=dow(y,m,i+1);
    r.hours[m-1]+=b.total/60;r.night+=b.night/60;r.festive+=b.festive/60;
    if(s?.kind==='work')r.worked++;else if(s?.kind==='off')r.off++;
    if(code==='V')r.vac++;if(code==='B')r.baja++;if(code==='F'||code==='FO')r.form++;
    if(w===0||w===6){if(s?.kind==='work')r.wkWorked++;else r.wkFree++;}});}
  r.total=r.hours.reduce((a,b)=>a+b,0);return r;
}

const hmm=min=>String(Math.floor(min/60)).padStart(2,'0')+':'+String(min%60).padStart(2,'0');
const n1=x=>String(r1(x)).replace('.',',');
function mesHTML(){
  const y=V.y,m=V.m,ws=workers(),comp=compFor(y);
  const rows=ws.map(w=>{const c=cells(y,m,w.id),hh=monthHours(c,y,m,S.shifts,S.config);
    let noches=0,fds=0;c.forEach((code,i)=>{const s=shiftBy(code);if(!s||s.kind!=='work')return;const b=breakdown(s,iso(y,m,i+1),S.config);if(b.total>0&&b.night>=b.total/2)noches++;if([0,6].includes(dow(y,m,i+1)))fds++;});
    return {w,h:hh.total,ex:Math.max(0,hh.total-comp),nh:hh.night,noches,fh:hh.festive,fds};}).filter(r=>r.h>0&&!/^por determinar/i.test(r.w.name)).sort((a,b)=>b.ex-a.ex||b.h-a.h);
  let h=`<h2>Horas extra y reparto · ${MES[m-1]} ${y}</h2>`;
  if(!rows.length)return h+`<div class="card muted">Sin turnos cargados en este mes.</div>`;
  const tot=rows.reduce((s,r)=>s+r.ex,0),avgN=rows.reduce((s,r)=>s+r.noches,0)/rows.length,avgF=rows.reduce((s,r)=>s+r.fds,0)/rows.length;
  h+=`<div class="card"><div class="muted">Cómputo mensual: ${String(comp).replace('.',',')} h. Lo que pasa de ahí son horas extra.</div><div style="overflow:auto"><table style="border-collapse:collapse;font-size:13px;min-width:100%"><tr class="muted"><td></td><td>Horas</td><td>Extra</td><td>Noches</td><td>FdS</td><td>Fest. h</td></tr>`
   +rows.map(r=>`<tr style="border-top:1px solid var(--ln)"><td style="padding:6px 6px 6px 0"><span class="dot" style="background:${r.w.color}"></span> ${esc(sname(r.w))}</td><td>${n1(r.h)}</td><td><b style="color:${r.ex>0?'#d97706':'inherit'}">${r.ex>0?'+'+n1(r.ex):'0'}</b></td><td>${r.noches}${r.noches-avgN>=2?' ▲':r.noches-avgN<=-2?' ▼':''}</td><td>${r.fds}${r.fds-avgF>=2?' ▲':r.fds-avgF<=-2?' ▼':''}</td><td>${n1(r.fh)}</td></tr>`).join('')
   +`</table></div><p class="muted" style="margin:8px 0 0">Extras totales del equipo: <b>${n1(tot)} h</b>. ▲/▼ = 2 o más por encima/debajo de la media (${avgN.toFixed(1).replace('.',',')} noches, ${avgF.toFixed(1).replace('.',',')} fines de semana).</p></div>`;
  const mc=S.config.minStaff??1;
  if(mc>0){
    const cov=uncovered(y,m);
    h+=`<h2>Cobertura del servicio</h2><div class="card">`+(cov.length?`<div class="muted">Tramos con menos de ${mc} persona${mc>1?'s':''} trabajando:</div>`+cov.slice(0,20).map(c=>`<div class="wl"><b>Día ${c.day}</b><span class="sp"></span><span class="pill" style="background:#ef4444;color:#fff">${c.gaps.map(g=>hmm(g[0])+'–'+hmm(g[1]%1440)).join(' · ')}</span></div>`).join('')+(cov.length>20?`<p class="muted">…y ${cov.length-20} días más.</p>`:''):`<div>✓ Todo el mes cubierto las 24 h con al menos ${mc} persona${mc>1?'s':''}.</div>`)+`</div>`;
  }
  return h;
}
function statsHTML(){
  const y=V.sy,ws=workers(),st=ws.map(w=>({w,s:yearStats(w.id,y)})).filter(x=>x.s.known);
  let h=`<h2>Estadísticas</h2><div class="row"><button class="btn sec sm" data-a="sy" data-d="-1">‹</button><b class="sp" style="text-align:center">Año ${y}</b><button class="btn sec sm" data-a="sy" data-d="1">›</button></div><div style="height:8px"></div>`;
  if(!st.length)return h+`<div class="card muted">Sin datos para ${y}.</div>`;
  h+=compareTeam(y);
  const avg=st.reduce((a,x)=>a+x.s.total,0)/st.length,max=Math.max(...st.map(x=>x.s.total));
  h+=`<div class="card"><b>Horas del año por vigilante</b>`+st.map(({w,s})=>`<div style="margin:10px 0"><div class="row"><span class="dot" style="background:${w.color}"></span>${esc(wname(w))}<span class="sp"></span><b>${s.total}h</b><span class="muted">${s.total-avg>=0?'+':''}${(s.total-avg).toFixed(0)} </span></div><div class="bar"><i style="width:${s.total/Math.max(1,max)*100}%;background:${w.color}"></i></div></div>`).join('')+`</div>`;
  h+=`<div class="card"><b>Detalle</b><div style="overflow:auto"><table style="border-collapse:collapse;font-size:13px;min-width:100%"><tr class="muted"><td></td><td>Noct.</td><td>Fest.</td><td>Trab.</td><td>Libres</td><td>Vac.</td><td>Días de fin de semana trabajados</td><td>Días sin turno en fin de semana</td></tr>`+st.map(({w,s})=>`<tr><td style="padding:6px 6px 6px 0">${esc(wname(w).split(' ')[0])}</td><td>${s.night}</td><td>${s.festive}</td><td>${s.worked}</td><td>${s.off}</td><td>${s.vac}</td><td>${s.wkWorked}</td><td>${s.wkFree}</td></tr>`).join('')+`</table></div><p class="muted">Horas planificadas. Esta tabla cuenta días individuales de fin de semana.</p></div>`;
  const sel=st.find(x=>x.w.id===V.sw)||st[0],hs=sel.s.hours,mx=Math.max(...hs,1);
  h+=`<div class="card"><select data-a="sw">${st.map(x=>`<option value="${x.w.id}" ${x.w.id===sel.w.id?'selected':''}>${esc(wname(x.w))}</option>`).join('')}</select><svg viewBox="0 0 360 150" width="100%">`+hs.map((v,i)=>{const bh=v/mx*100;return `<rect x="${i*30+6}" y="${115-bh}" width="22" height="${bh}" rx="4" fill="${sel.w.color}"/><text x="${i*30+17}" y="${109-bh}" font-size="9" text-anchor="middle" fill="currentColor">${v?Math.round(v):''}</text><text x="${i*30+17}" y="135" font-size="9" text-anchor="middle" fill="#8a98b3">${MES[i].slice(0,3)}</text>`;}).join('')+`</svg><div class="muted">Horas por mes</div></div>`;
  return h;
}
function vPersonal(){
  const ws=workers(true);
  const title=sectionHeader('Equipo','<button class="btn" data-a="wedit" data-w="">+ Añadir vigilante</button><button class="btn sec" data-a="gonomina">Mi nómina</button>');
  const seg=`<div class="seg segmented">${[['eq','Equipo'],['mes','Mes'],['ano','Año']].map(([key,label])=>
    `<button class="btn ${V.pt===key?'':'sec'} sm" aria-pressed="${V.pt===key}" data-a="ptab" data-v="${key}">${label}</button>`).join('')}</div>`;
  if(V.pt==='mes')return title+seg+`<div class="card row"><button class="btn sec sm" aria-label="Mes anterior" data-a="pmes" data-d="-1">‹</button><b class="sp period-label">${MES[V.m-1]} ${V.y}</b><button class="btn sec sm" aria-label="Mes siguiente" data-a="pmes" data-d="1">›</button></div>`+compareTeam(V.y,V.m)+mesHTML();
  if(V.pt==='ano')return title+seg+statsHTML();
  const team=ws.map(w=>{
    const hours=monthHours(cells(V.y,V.m,w.id),V.y,V.m,S.shifts,S.config).total;
    const name=wname(w);
    return `<button class="card team-card" data-a="wedit" data-w="${esc(w.id)}">
      <span class="team-avatar" aria-hidden="true">${esc(name.trim().split(/\s+/).slice(0,2).map(n=>n[0]).join('').toUpperCase())}</span>
      <span class="team-person"><strong>${esc(name)}</strong><small>${MES[V.m-1]} · ${hours} h</small>
      ${w.responsable?'<span class="tag">Responsable</span>':''}${w.archived?'<span class="tag">Archivado</span>':''}</span>
      <span class="team-arrow" aria-hidden="true">›</span></button>`;
  }).join('');
  return title+seg+(team?`<div class="team-grid">${team}</div>`:'<div class="card empty-panel">Todavía no hay vigilantes en el equipo.</div>');
}
function vTareas(){
  const categories=[...new Set(['Novedades','Relevos',...S.cats,...S.tasks.map(t=>t.cat).filter(Boolean)])];
  const visible=S.tasks.filter(t=>V.taskCategory===null||t.cat===V.taskCategory);
  const pending=visible.filter(t=>!t.done).sort((a,b)=>(a.due||'9').localeCompare(b.due||'9'));
  const done=visible.filter(t=>t.done).slice(-15).reverse();
  const row=t=>{
    const due=t.due?new Date(t.due):null;
    const date=due&&!Number.isNaN(due.getTime())?due.toLocaleString('es-ES',{dateStyle:'short',timeStyle:'short'}):'';
    return `<div class="task-row"><input type="checkbox" aria-label="${esc((t.done?'Reabrir ':'Completar ')+t.title)}" ${t.done?'checked':''} data-a="tdone" data-t="${esc(t.id)}">
      <button class="task-open" data-a="tedit" data-t="${esc(t.id)}"><strong>${esc(t.title)}</strong><span class="task-meta">
      ${t.cat?`<span class="tag">${esc(t.cat)}</span>`:''}${t.pri==='alta'?'<span class="tag priority">Prioridad alta</span>':''}
      ${date?`<span>${esc(date)}</span>`:''}${t.sub?.length?`<span>${t.sub.filter(s=>s.d).length}/${t.sub.length} subtareas</span>`:''}</span></button></div>`;
  };
  return sectionHeader('Servicio','<button class="btn" data-a="tedit" data-t="">+ Nueva tarea</button>')+
    `<div class="task-filters" role="group" aria-label="Categoría de tareas">${[null,...categories].map((cat,i)=>`<button class="filter-chip" data-a="taskcat" data-cat="${esc(cat??'')}" data-all="${i===0}" aria-pressed="${V.taskCategory===cat}">${esc(cat??'Todas')}</button>`).join('')}</div>
    <h2>Pendientes <span class="count">${pending.length}</span></h2>
    <div class="card task-list">${pending.map(row).join('')||'<p class="empty-panel">No hay tareas pendientes.</p>'}</div>
    ${done.length?`<h2>Completadas</h2><div class="card task-list">${done.map(row).join('')}</div>`:''}`;
}
function shiftCategories(){
  return [['work','Trabajo'],['off','Descansos'],['absence','Ausencias']].map(([kind,label])=>{
    const shifts=S.shifts.filter(s=>s.kind===kind);
    return shifts.length?`<div class="shift-category"><h3>${label}</h3><div class="shift-list">${shifts.map(s=>
      `<button class="shift-item" data-a="sedit" data-c="${esc(s.code)}"><span class="dot" style="background:${esc(s.color)}"></span><strong>${esc(s.code)}</strong><span>${esc(s.name)}</span>${kind==='work'&&s.start&&s.end?`<small>${esc(s.start)}–${esc(s.end)}</small>`:''}</button>`).join('')}</div></div>`:'';
  }).join('');
}
function vAjustes(){
  return sectionHeader('Más','<button class="btn" data-a="gonomina">Mi nómina</button>')+`
  <div class="card"><label>Apariencia<select data-a="appearance">${[['auto','Sistema'],['light','Claro'],['dark','Oscuro']].map(([value,label])=>`<option value="${value}" ${(S.appearance||'auto')===value?'selected':''}>${label}</option>`).join('')}</select></label></div>
  <nav class="settings-index" aria-label="Secciones de ajustes">${[['datos','Cuadrantes y archivos'],['perfil','Perfil y turnos'],['exportar','Exportar y avisos'],['copias','Copias y seguridad']].map(([id,label])=>
    `<button class="filter-chip" data-a="settingjump" data-id="${id}">${label} <span aria-hidden="true">↓</span></button>`).join('')}</nav>
  <h2 id="settings-datos" class="settings-heading" tabindex="-1">Cuadrantes y archivos</h2>
  ${S.history.some(h=>h.desc.startsWith('Antes de importar '))?`<div class="card"><b>¿Se duplicaron las fichas?</b><p class="muted">Recupera el equipo y los turnos anteriores a la importación errónea. Después vuelve a importar el PDF desde Cuadrantes guardados.</p><button class="btn sec sm" data-a="hist">Ver versiones anteriores</button></div>`:''}
  <div class="card" id="stcard"><div class="ct">${uiIcon('storage')}<b>Almacenamiento</b></div><p class="muted" style="margin:6px 0 0">${STORE.ls===false&&STORE.idb===false?'<span class="err">⚠ Este navegador no permite guardar datos: se perderán al cerrar.</span>':'✓ Datos guardados en este dispositivo.'}${(navigator.standalone||matchMedia('(display-mode: standalone)').matches)?'':' <span class="warn">Instálala en la pantalla de inicio: en una pestaña de Safari, iOS puede borrar los datos tras 7 días sin abrirla.</span>'}</p></div>
  <div class="card"><div class="ct">${uiIcon('download')}<b>Importar cuadrante</b></div><p class="muted">PDF con texto (como el de AS PONTES 2027). Verás una vista previa antes de aplicar nada.</p><input type="file" id="pdf" accept="application/pdf"><div id="impmsg" class="muted"></div><details style="margin-top:10px"><summary class="muted">Avanzado: importar JSON</summary><label style="display:block;margin-top:8px">O un cuadrante en JSON (p. ej. diciembre transcrito)</label><input type="file" id="jsonq" accept="application/json"></details></div>
  <div class="card"><div class="ct">${uiIcon('calendar')}<b>Cuadrantes cargados</b></div>${(()=>{const ks=Object.keys(S.plan).filter(k=>Object.values(S.plan[k]||{}).some(c=>c&&c.some(Boolean))).sort();return ks.length?`<p class="muted" style="margin:0 0 6px">Quita un mes para borrar sus turnos. Se guarda una versión por si quieres recuperarlo.</p>`+ks.map(k=>{const [y,m]=k.split('-').map(Number),n=Object.values(S.plan[k]).filter(c=>c&&c.some(Boolean)).length;return `<div class="wl"><b>${MES[m-1]} ${y}</b><span class="muted">${n} vigilante${n>1?'s':''}</span><span class="sp"></span><button class="btn bad sm" data-a="mdel" data-k="${k}">Quitar</button></div>`;}).join('')+(ks.length>1?`<div style="margin-top:8px"><button class="btn sec sm" data-a="mdelall">Quitar todos los meses</button></div>`:''):'<p class="muted">No hay ningún cuadrante cargado.</p>';})()}</div>
  <div class="card"><div class="ct">${uiIcon('folder')}<b>Cuadrantes guardados</b></div><div id="filelist"></div></div>
  <h2 id="settings-perfil" class="settings-heading" tabindex="-1">Perfil y turnos</h2>
  <div class="card"><div class="ct">${uiIcon('person')}<b>Perfil</b></div><label>¿Quién soy yo?</label><select data-a="me"><option value="">—</option>${workers(true).map(w=>`<option value="${w.id}" ${S.me===w.id?'selected':''}>${esc(wname(w))}</option>`).join('')}</select>
  <label>Nombre del servicio</label><input data-a="svc" value="${esc(S.services.find(s=>s.id===S.service).name)}">
  <label><input type="checkbox" data-a="hide" ${S.hide?'checked':''}> Mostrar solo iniciales (privacidad)</label></div>
  <div class="card"><div class="ct">${uiIcon('clock')}<b>Cómputo de horas</b></div><p class="muted" style="margin:4px 0">Nocturnidad fija: 22:00–06:00.</p><label>Mínimo de personas por hora (cobertura; 0 = no avisar)</label><input type="number" min="0" max="9" data-a="minst" value="${S.config.minStaff??1}">
  <label><input type="checkbox" data-a="we" ${S.config.weekendIsFestive?'checked':''}> Sábados y domingos cuentan como festivos</label>
  <label style="display:block;margin-top:10px">Festivos (AAAA-MM-DD, separados por comas)</label><textarea data-a="hol" rows="3">${esc(S.config.holidays.join(', '))}</textarea>
  <p class="muted">Un turno es festivo si empieza en sábado, domingo o festivo (criterio comprobado con tu cuadrante de 2027).</p></div>
  <div class="card"><div class="ct">${uiIcon('shifts')}<b>Tipos de turno</b></div>${shiftCategories()}<button class="btn sec sm" data-a="sedit" data-c="">+ Nuevo tipo de turno</button></div>
  <h2 id="settings-exportar" class="settings-heading" tabindex="-1">Exportar y avisos</h2>
  <div class="card"><div class="ct">${uiIcon('upload')}<b>Exportar y compartir</b></div><label style="display:block;margin-top:6px">Qué incluir</label><select data-a="xw"><option value="all">Cuadrante completo</option>${workers().map(w=>`<option value="${w.id}" ${V.xw===w.id?'selected':''}>${esc(wname(w))}</option>`).join('')}</select>
  <p class="muted" style="margin:0 0 8px">Mes elegido en Cuadrante: <b>${MES[V.m-1]} ${V.y}</b></p><div class="row" style="flex-wrap:wrap;gap:8px"><button class="btn rd sm" data-a="pdf">PDF del mes</button><button class="btn g sm" data-a="xls">Excel del año</button><button class="btn sec sm" data-a="csv">CSV del mes</button></div></div>
  <div class="card"><div class="ct">${uiIcon('bell')}<b>Avisos en el Calendario de Apple</b></div><p class="muted">Exporta tus turnos y avisos en formato .ics. Impórtalos en un calendario dedicado a los turnos y añade el widget Calendario del iPhone.</p>
  <label>Quién (por defecto, tú)</label><select data-a="calendarWorker"><option value="">Yo</option>${workers().map(w=>`<option value="${w.id}" ${V.calendarWorker===w.id?'selected':''}>${esc(wname(w))}</option>`).join('')}</select>
  <div class="row"><div class="sp"><label>Primer aviso</label><select data-a="al1">${[[0,'Sin aviso'],[30,'30 min antes'],[60,'1 h antes'],[120,'2 h antes'],[720,'12 h antes'],[1440,'1 día antes']].map(([v,l])=>`<option value="${v}" ${S.alarm1===v?'selected':''}>${l}</option>`).join('')}</select></div><div class="sp"><label>Segundo aviso</label><select data-a="al2">${[[0,'Sin aviso'],[30,'30 min antes'],[60,'1 h antes'],[120,'2 h antes'],[720,'12 h antes'],[1440,'1 día antes']].map(([v,l])=>`<option value="${v}" ${S.alarm2===v?'selected':''}>${l}</option>`).join('')}</select></div></div>
  <label><input type="checkbox" data-a="itk" ${S.icsTasks?'checked':''}> Incluir tareas con fecha límite</label><div style="height:8px"></div><button class="btn pu sm" data-a="ics">Crear archivo de calendario (.ics)</button><details class="widget-help"><summary>Configurar el widget del iPhone</summary><p class="muted">Importa el archivo en Calendario. Mantén pulsada la pantalla de inicio y toca Editar → Añadir widget → Calendario. Elige la vista de próximos eventos.</p></details>
  <p class="muted">La exportación es una copia puntual. Tras un cambio, revisa los eventos antiguos para evitar duplicados.</p></div>
  <h2 id="settings-copias" class="settings-heading" tabindex="-1">Copias y seguridad</h2>
  <div class="card"><div class="ct">${uiIcon('backup')}<b>Copias de seguridad</b></div><p class="muted" style="margin:4px 0 0">${S.lastBackup?`Última copia: ${new Date(S.lastBackup).toLocaleDateString('es-ES')}`:'Aún no has hecho ninguna copia.'} Incluye los PDF, teléfonos y nóminas. Guarda el archivo en iCloud Drive y pulsa Restaurar en el otro dispositivo. La restauración sustituye los datos de destino.</p><div class="row" style="flex-wrap:wrap;gap:8px;margin-top:8px"><button class="btn g sm" data-a="bk">Guardar copia</button><label class="btn sec sm" style="color:var(--tx)">Restaurar<input type="file" id="rest" accept="application/json" hidden></label><button class="btn sec sm" data-a="snapshots">Copias automáticas</button><button class="btn sec sm" data-a="hist">Versiones (${S.history.length})</button></div></div>
  <div class="card"><div class="ct">${uiIcon('lock')}<b>Seguridad</b></div><div class="row" style="margin-top:8px"><button class="btn sec sm" data-a="pin">${S.pinHash?'Cambiar / quitar código':'Poner código de acceso'}</button></div><p class="muted">Es un código local. Face ID no está disponible en una web app instalada de esta forma.</p></div>
  <div class="card"><div class="ct">${uiIcon('warning')}<b>Zona de peligro</b></div><button class="btn bad sm" data-a="wipe">Borrar todos los datos</button></div>
  <p class="muted">Datos solo en este iPhone (Safari). Haz copias de seguridad con regularidad.</p>`;
}

// ---------- acciones ----------
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-t]:not(input),[data-a]');
  if(t&&t.dataset.x){if(t.dataset.a==='pdf'||t.dataset.a==='xls')V.xw=V.f;if(t.dataset.a!=='pdf'&&t.dataset.a!=='xls')closeSheet();}
  if(e.target.closest('#tabs button')){tab=e.target.closest('#tabs button').dataset.t;render();$('#content-scroll').scrollTo(0,0);return;}
  if(!t)return;const a=t.dataset.a;
  if(a==='mm'){const d=+t.dataset.d;if(V.mode==='mes'){V.m+=d;if(V.m>12){V.m=1;V.y++;}if(V.m<1){V.m=12;V.y--;}}else if(V.mode==='semana')V.date=addDays(V.date,7*d);else if(V.mode==='dia')V.date=addDays(V.date,d);else V.y+=d;render();}
  else if(a==='taskcat'){V.taskCategory=t.dataset.all==='true'?null:t.dataset.cat;render();$('#view .filter-chip[aria-pressed="true"]')?.focus();}
  else if(a==='settingjump'){const heading=$('#settings-'+t.dataset.id);heading?.focus({preventScroll:true});heading?.scrollIntoView({block:'start'});}
  else if(a==='snapshots')showSnapshots();
  else if(a==='pickday'){V.date=t.dataset.date;V.mode='dia';render();}
  else if(a==='showdate'){
    V.date=t.dataset.date;
    [V.y,V.m]=V.date.split('-').map(Number);
    V.f='all';V.mode='dia';tab='cuadrante';render();$('#content-scroll').scrollTo(0,0);
  }
  else if(a==='paymonth'){[PV.y,PV.m]=t.dataset.date.split('-').map(Number);render();$('#content-scroll').scrollTo(0,0);}
  else if(a==='clearf'){V.f='all';render();}
  else if(a==='substitute')substituteSheet(t.dataset.date,t.dataset.w);
  else if(a==='planning')planningSheet();
  else if(a==='review')reviewMonth();
  else if(a==='whatsapp')messageSheet();
  else if(a==='qmenu'){sheet(`<h2>Opciones del cuadrante</h2><label>Ver solo a</label><select data-a="filt"><option value="all">Todos los vigilantes</option>${workers().map(w=>`<option value="${w.id}" ${V.f===w.id?'selected':''}>${esc(wname(w))}</option>`).join('')}</select><label>Ir a la fecha</label><input type="date" id="gdate" value="${V.date||todayStr()}"><label>Tamaño del cuadrante</label><div class="row"><button class="btn sec sm sp" data-a="zoom" data-d="-1">A− menor</button><button class="btn sec sm sp" data-a="zoom" data-d="1">A+ mayor</button></div><div style="height:10px"></div><button class="btn sec" style="width:100%;margin-bottom:8px" data-x="1" data-a="swap">↔ Cambio de turno entre compañeros</button><div class="row"><button class="btn sec sm sp" data-x="1" data-a="pdf">PDF del mes</button><button class="btn sec sm sp" data-x="1" data-a="xls">Excel del año</button></div><br><button class="btn sec" data-a="close">Cerrar</button>`);}
  else if(a==='bk')backup(); else if(a==='minst'){S.config.minStaff=Math.max(0,+t.value||0);save();} else if(a==='solome'){V.f=V.f===S.me?'all':S.me;render();} else if(a==='pgoinicio'){tab='inicio';render();$('#content-scroll').scrollTo(0,0);} else if(a==='pgoimp'){tab='ajustes';render();$('#pdf')?.scrollIntoView({block:'center'});} else if(a==='pback'){tab='inicio';render();} else if(a==='pvenc'){S.pay.venc=t.dataset.v==='1';save();render();}
  else if(a==='phide'){PV.hide=!PV.hide;render();}
  else if(a==='pm'){PV.m+=+t.dataset.d;if(PV.m>12){PV.m=1;PV.y++;}if(PV.m<1){PV.m=12;PV.y--;}render();}
  else if(a==='gonomina'){const n=new Date();PV.y=n.getFullYear();PV.m=n.getMonth()+1;tab='nomina';render();$('#content-scroll').scrollTo(0,0);}
  else if(a==='today'){const t=new Date();V.y=t.getFullYear();V.m=t.getMonth()+1;V.date=todayStr();render();}
  else if(a==='mode'){V.mode=t.dataset.m;if(V.mode==='mes'&&V.date){[V.y,V.m]=V.date.split('-').map(Number);}render();}
  else if(a==='ptab'){if(V.pt==='ano')V.y=V.sy;V.pt=t.dataset.v;if(V.pt==='ano')V.sy=V.y;render();} else if(a==='pmes'){let mm=V.m+(+t.dataset.d),yy=V.y;if(mm<1){mm=12;yy--;}if(mm>12){mm=1;yy++;}V.m=mm;V.y=yy;render();} else if(a==='gomonth'){V.m=+t.dataset.m;V.mode='mes';render();}
  else if(a==='sy'){V.sy+=+t.dataset.d;render();}
  else if(a==='cell')editCell(t.dataset.w,t.dataset.date);
  else if(a==='day'){V.date=t.dataset.date;V.mode='dia';render();}
  else if(a==='iss'){const w=S.workers.find(x=>x.id===t.dataset.w);sheet(`<h2>${esc(wname(w))}</h2>`+planningIssues(w.id,V.y,V.m).map(i=>`<div class="chg">Día ${i.day}: ${esc(i.msg)}</div>`).join('')+`<br><button class="btn sec" data-a="close">Cerrar</button>`);}
  else if(a==='close')closeSheet();
  else if(a==='wedit')editWorker(t.dataset.w);
  else if(a==='tedit')editTask(t.dataset.t);
  else if(a==='sedit')editShift(t.dataset.c);
  else if(a==='csv')exportCSV(); else if(a==='ics')exportICS(); else if(a==='pdf')exportPDF(); else if(a==='xls')exportXLSX();
  else if(a==='swap')swapSheet(); else if(a==='swapfrom')swapSheet(t.dataset.w,t.dataset.date);
  else if(a==='unswap')undoSwap(t.dataset.id);
  else if(a==='zoom'){const Z=[0.8,1,1.3,1.6,2,2.5];let i=Z.indexOf(S.zoom);if(i<0)i=1;i=Math.max(0,Math.min(Z.length-1,i+ +t.dataset.d));S.zoom=Z[i];save();render();}
  else if(['fopen','fshare','freimp','fdel'].includes(a))idbGet('files',t.dataset.id).then(f=>{if(!f)return;
    if(a==='fshare')shareFile(f.blob,f.name);
    else if(a==='fopen'){const l=document.createElement('a');l.href=URL.createObjectURL(f.blob);l.target='_blank';l.rel='noopener';l.click();}
    else if(a==='freimp'){tab='ajustes';importPDF(new File([f.blob],f.name,{type:f.type}));}
    else if(confirm('¿Eliminar este PDF guardado? Los turnos ya cargados se quitan aparte, en «Cuadrantes cargados».'))idbDel('files',f.id).then(loadFiles);});
  else if(a==='mdel'||a==='mdelall'){const ks=a==='mdel'?[t.dataset.k]:Object.keys(S.plan);const txt=a==='mdel'?(()=>{const [y,m]=ks[0].split('-').map(Number);return `${MES[m-1]} ${y}`;})():'todos los meses';if(confirm(`¿Quitar el cuadrante de ${txt}? Se borrarán sus turnos.`)){S.history.unshift({ts:Date.now(),desc:`Antes de quitar ${txt}`,plan:JSON.stringify(S.plan),workers:JSON.stringify(S.workers)});S.history=S.history.slice(0,15);ks.forEach(k=>{delete S.plan[k];});save();render();}}
  else if(a==='hist')showHistory(); else if(a==='pin')setPin();
  else if(a==='wipe'){if(confirm('¿Borrar TODOS los datos de este dispositivo?')&&confirm('Esta acción no se puede deshacer. ¿Seguro?')){localStorage.removeItem(KEY);idbDel('kv','state');idbDel('kv',snapshotKey);idbAll('files').then(a=>(a||[]).forEach(f=>idbDel('files',f.id)));S=fresh();render();}}
});
document.addEventListener('change',e=>{
  const t=e.target,a=t.dataset.a;
  if(a==='receipt'){
    if(!me()||!t.reportValidity())return;
    S.receipts??={};
    const ledger=S.receipts[me().id]??={};
    const key=mkey(PV.y,PV.m);
    const record=ledger[key]??={};
    if(t.value==='')delete record[t.dataset.k];
    else record[t.dataset.k]=Number(t.value);
    if(!Object.keys(record).length)delete ledger[key];
    save();render();
  }
  else if(a==='appearance'){S.appearance=t.value;save();render();}
  else if(a==='pcb'){S.pay[t.dataset.k]=t.checked;save();render();} else if(a==='pc'){const k=t.dataset.k;S.pay[k]=t.dataset.n?+t.value:t.value;save();render();} else if(a==='pmm'){{const kk=wkey(PV.y,PV.m,t.dataset.k);S.payM[kk]=Object.assign(S.payM[kk]||{},{[t.dataset.k]:t.value===''?0:+t.value});};save();render();} else if(a==='nr'){const k=t.dataset.k;if(t.checked)S.noResp[k]=true;else delete S.noResp[k];save();render();}
  else if(a==='filt'){V.f=t.value;closeSheet();render();} else if(t.id==='gdate'&&t.value){V.date=t.value;[V.y,V.m]=t.value.split('-').map(Number);closeSheet();render();} else if(a==='sw'){V.sw=t.value;render();} else if(a==='calendarWorker'){V.calendarWorker=t.value;} else if(a==='xw'){V.xw=t.value;} else if(a==='al1'){S.alarm1=+t.value;save();} else if(a==='al2'){S.alarm2=+t.value;save();} else if(a==='itk'){S.icsTasks=t.checked;save();} else if(a==='me'){S.me=t.value||null;save();render();} else if(a==='hide'){S.hide=t.checked;save();}
  else if(a==='svc'){S.services.find(s=>s.id===S.service).name=t.value;save();}
  else if(a==='ns'){S.config.nightStart=t.value;save();} else if(a==='ne'){S.config.nightEnd=t.value;save();} else if(a==='we'){S.config.weekendIsFestive=t.checked;save();}
  else if(a==='hol'){S.config.holidays=t.value.split(/[,\s]+/).filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x));save();}
  else if(a==='tdone'){const k=S.tasks.find(x=>x.id===t.dataset.t);k.done=t.checked;k.doneAt=Date.now();save();render();}
  else if(t.id==='pdf'&&t.files[0]){const f=t.files[0];t.value='';importPDF(f);}
  else if(t.id==='bkf'&&t.files[0]){t.files[0].text().then(tx=>{try{const o=JSON.parse(tx);if(o.v!==1||!Array.isArray(o.workers))throw 0;if(!confirm('Se reemplazarán los datos actuales por los de la copia. ¿Continuar?'))return;Object.keys(S).forEach(k=>delete S[k]);Object.assign(S,fresh(),o);fixPay(S);save();render();alert('Copia restaurada');}catch(e){alert('Ese archivo no es una copia válida de Gestión Indra.');}});}
  else if(t.id==='jsonq'&&t.files[0])t.files[0].text().then(x=>{try{previewImport(JSON.parse(x),t.files[0].name);}catch{alert('JSON no válido.');}});
  else if(t.id==='rest'&&t.files[0]){const file=t.files[0];t.value='';restoreBackup(file);}
});
function editCell(wid,date){
  const w=S.workers.find(x=>x.id===wid),[y,m,d]=date.split('-').map(Number),cur=cells(y,m,wid)[d-1];
  const others=workers().filter(x=>x.id!==wid);
  sheet(`<h2>${esc(wname(w))} · ${d} ${MES[m-1]}</h2><div class="sw">${S.shifts.map(s=>`<b style="background:${s.color};${s.code===cur?'outline:3px solid var(--tx)':''}" data-c="${esc(s.code)}">${esc(s.code)}</b>`).join('')}<b style="background:#475569" data-c="">Vacío</b></div>
  ${shiftBy(cur)?.kind==='work'?`<button class="btn sm" data-a="substitute" data-w="${esc(wid)}" data-date="${date}">Buscar sustituto</button>`:''}
  <label>Intercambiar este día con</label><select id="swp"><option value="">—</option>${others.map(o=>`<option value="${o.id}">${esc(o.name)} (${cells(y,m,o.id)[d-1]||'—'})</option>`).join('')}</select>
  <button class="btn sec" id="doswap">Intercambiar</button> <button class="btn sec" data-a="swapfrom" data-w="${wid}" data-date="${date}">Cambio avanzado…</button> <button class="btn sec" data-a="close">Cerrar</button>
  ${S.pay.resp&&wid===S.me&&cur&&shiftBy(cur)?.kind==='work'?`<label class="chk" style="margin-top:10px;font-size:15px;color:var(--tx)"><input type="checkbox" data-a="nr" data-k="${wid}|${date}" ${S.noResp[wid+'|'+date]?'checked':''}> Este turno NO es como responsable de equipo</label>`:''}
  <label style="display:block;margin-top:10px">Nota del día</label><textarea id="nt" rows="2">${esc(S.notes[wid+'|'+date]||'')}</textarea>`);
  $('#sheetbox').querySelectorAll('b[data-c]').forEach(b=>b.onclick=()=>{const to=b.dataset.c||null;recordEdits([{wid,date,from:cur,to}]);setCell(y,m,wid,d,to);save();closeSheet();render();});
  $('#doswap').onclick=()=>{const o=$('#swp').value;if(!o)return;const a=cells(y,m,wid)[d-1],b=cells(y,m,o)[d-1];recordEdits([{wid,date,from:a,to:b},{wid:o,date,from:b,to:a}]);setCell(y,m,wid,d,b);setCell(y,m,o,d,a);save();closeSheet();render();};
  $('#nt').onchange=e=>{const k=wid+'|'+date;if(e.target.value)S.notes[k]=e.target.value;else delete S.notes[k];save();};
}
function editWorker(id){
  const w=S.workers.find(x=>x.id===id)||{name:'',color:COLORS[S.workers.length%COLORS.length],responsable:false,notes:''};
  const next=id?upcoming(id,new Date(),1,366)[0]:null;
  sheet(`<h2>${id?'Ficha individual':'Nuevo vigilante'}</h2><label>Nombre</label><input id="wn" value="${esc(w.name)}"><label>Teléfono<input type="tel" id="phone" autocomplete="off" placeholder="+34 600 000 000" value="${esc(w.phone||'')}"></label>
  <div class="row contacts" id="contact-links">${phoneLinks(w.phone||'')}</div>
  ${next?`<p>Próximo turno · ${fmtD(next.start)} · ${next.s.start}–${next.s.end}</p>`:''}
  <label>Días de vacaciones disponibles en ${V.y}<input id="leave" type="number" step="0.5" min="0" max="366" value="${w.leave?.[V.y]??''}"></label>
  <label>Color</label><input type="color" id="wc" value="${w.color}"><label><input type="checkbox" id="wr" ${w.responsable?'checked':''}> Responsable de equipo</label><label style="display:block;margin-top:10px">Anotaciones</label><textarea id="wt" rows="3">${esc(w.notes||'')}</textarea>
  ${id?`<p class="muted">Año ${V.y}: ${[...Array(12)].reduce((t,_,i)=>t+monthHours(cells(V.y,i+1,id),V.y,i+1,S.shifts,S.config).total,0)} h planificadas</p>`:''}
  <div class="row"><button class="btn" id="ws">Guardar</button>${id?`<button class="btn sec" id="wa">${w.archived?'Reactivar':'Archivar'}</button><button class="btn bad" id="wd">Eliminar</button>`:''}<button class="btn sec" data-a="close">Cerrar</button></div>`);
  $('#phone').oninput=()=>{$('#contact-links').innerHTML=phoneLinks($('#phone').value);};
  $('#ws').onclick=()=>{
    if(!$('#leave').reportValidity())return;
    const n=$('#wn').value.trim();if(!n)return;const o=id?w:{id:uid(),service:S.service};o.phone=$('#phone').value.trim();
    o.leave??={};
    if($('#leave').value==='')delete o.leave[V.y];
    else o.leave[V.y]=Number($('#leave').value);
    Object.assign(o,{name:n,color:$('#wc').value,responsable:$('#wr').checked,notes:$('#wt').value});if(!id)S.workers.push(o);save();closeSheet();render();};
  if(id){$('#wa').onclick=()=>{w.archived=!w.archived;save();closeSheet();render();};$('#wd').onclick=()=>{if(confirm('Se eliminará también su historial de turnos. Para conservarlo, archívalo. ¿Eliminar?')){S.workers=S.workers.filter(x=>x.id!==id);for(const k in S.plan)delete S.plan[k][id];save();closeSheet();render();}};}
}
function editTask(id){
  const t=S.tasks.find(x=>x.id===id)||{title:'',cat:V.taskCategory||'Tareas pendientes',pri:'media',due:'',notes:'',sub:[]};
  sheet(`<h2>${id?'Tarea':'Nueva tarea'}</h2><label>Título</label><input id="tt" value="${esc(t.title)}"><label>Categoría</label><select id="tc">${[...new Set(['Novedades','Relevos',...S.cats,...(t.cat?[t.cat]:[])])].map(c=>`<option ${c===t.cat?'selected':''}>${esc(c)}</option>`).join('')}</select><label>Prioridad</label><select id="tp">${['alta','media','baja'].map(p=>`<option ${p===t.pri?'selected':''}>${p}</option>`).join('')}</select><label>Fecha límite y aviso</label><input type="datetime-local" id="td" value="${t.due||''}"><label>Repetir</label><select id="tr">${['','diaria','semanal','mensual'].map(p=>`<option value="${p}" ${p===(t.rep||'')?'selected':''}>${p||'No'}</option>`).join('')}</select><label>Subtareas (una por línea)</label><textarea id="ts" rows="3">${esc((t.sub||[]).map(s=>s.t).join('\n'))}</textarea><label>Notas</label><textarea id="tn" rows="2">${esc(t.notes||'')}</textarea>
  <div class="row"><button class="btn" id="tsv">Guardar</button>${id?'<button class="btn bad" id="tdl">Eliminar</button>':''}<button class="btn sec" data-a="close">Cerrar</button></div>`);
  $('#tsv').onclick=()=>{const title=$('#tt').value.trim();if(!title)return;const o=id?t:{id:uid(),done:false};const old=Object.fromEntries((t.sub||[]).map(s=>[s.t,s.d]));Object.assign(o,{title,cat:$('#tc').value,pri:$('#tp').value,due:$('#td').value,rep:$('#tr').value,notes:$('#tn').value,sub:$('#ts').value.split('\n').map(s=>s.trim()).filter(Boolean).map(s=>({t:s,d:!!old[s]}))});if(!id)S.tasks.push(o);if(V.taskCategory!==null)V.taskCategory=o.cat;save();closeSheet();render();};
  if(id)$('#tdl').onclick=()=>{S.tasks=S.tasks.filter(x=>x.id!==id);save();closeSheet();render();};
}
function editShift(code){
  const s=shiftBy(code)||{code:'',name:'',start:'',end:'',color:'#64748b',kind:'work'};
  sheet(`<h2>${code?'Turno '+esc(code):'Nuevo turno'}</h2><label>Código</label><input id="sc" value="${esc(s.code)}"><label>Nombre</label><input id="sn" value="${esc(s.name)}"><label>Tipo</label><select id="sk"><option value="work" ${s.kind==='work'?'selected':''}>Trabajo</option><option value="off" ${s.kind==='off'?'selected':''}>Libre</option><option value="absence" ${s.kind==='absence'?'selected':''}>Ausencia (vacaciones, baja…)</option></select><div class="row"><div class="sp"><label>Inicio</label><input id="s1" type="time" value="${s.start||''}"></div><div class="sp"><label>Fin</label><input id="s2" type="time" value="${s.end||''}"></div></div><label>Color</label><input type="color" id="sl" value="${s.color}">
  <div class="row"><button class="btn" id="ssv">Guardar</button>${code?'<button class="btn bad" id="sdl">Eliminar</button>':''}<button class="btn sec" data-a="close">Cerrar</button></div>`);
  $('#ssv').onclick=()=>{const c=$('#sc').value.trim().toUpperCase();if(!c)return;if(c!==code&&shiftBy(c)){alert('Ya existe ese código.');return;}const o=code?s:{};Object.assign(o,{code:c,name:$('#sn').value,kind:$('#sk').value,color:$('#sl').value,start:$('#s1').value||undefined,end:$('#s2').value||undefined});if(!code)S.shifts.push(o);else if(c!==code)for(const k in S.plan)for(const w in S.plan[k])S.plan[k][w]=S.plan[k][w].map(x=>x===code?c:x);save();closeSheet();render();};
  if(code)$('#sdl').onclick=()=>{if(confirm('¿Eliminar este tipo de turno? Las casillas que lo usan quedarán con código desconocido.')){S.shifts=S.shifts.filter(x=>x.code!==code);save();closeSheet();render();}};
}

// ---------- importación ----------
async function importPDF(file){
  const msg=$('#impmsg');msg.textContent='Leyendo PDF…';
  try{
    if(typeof pdfjsLib==='undefined')throw new Error('el lector de PDF no se ha cargado');
    msg.textContent='Cargando lector de PDF…';
    try{const r=await fetch('pdf.worker.min.js');if(!r.ok)throw new Error('HTTP '+r.status);pdfjsLib.GlobalWorkerOptions.workerSrc=URL.createObjectURL(new Blob([await r.text()],{type:'text/javascript'}));}catch(e){pdfjsLib.GlobalWorkerOptions.workerSrc='pdf.worker.min.js';}
    msg.textContent='Leyendo PDF…';
    const doc=await pdfjsLib.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise,pages=[];
    for(let i=1;i<=doc.numPages;i++){const p=await doc.getPage(i),vp=p.getViewport({scale:1}),tc=await p.getTextContent();pages.push(tc.items.map(it=>({x:it.transform[4],y:vp.height-it.transform[5],w:it.width,str:it.str})));}
    if(pages.every(p=>p.filter(i=>i.str.trim()).length<20)){msg.innerHTML='<span class="err">Este PDF parece una imagen escaneada. El OCR aún no está incluido en esta versión.</span>';return;}
    const res=parseAllPages(pages,S.shifts.map(s=>s.code),S.shifts);
    if(!res.months.length){msg.innerHTML='<span class="err">No he reconocido ningún mes con este formato. Pásame el PDF para añadir su plantilla.</span>';return;}
    msg.textContent='';previewImport(res,file.name,file);
  }catch(err){msg.innerHTML=`<span class="err">Error al leer el PDF: ${esc(err.message||err)}</span>`;}
}
function reconcilePeople(res,names){
  const months=new Map();
  for(const source of res.months){
    const key=mkey(source.year,source.month);
    if(!months.has(key))months.set(key,{...source,workers:[],warnings:[]});
    const month=months.get(key);
    month.warnings.push(...(source.warnings||[]));
    for(const original of source.workers){
      const name=names.get(personKey(original.name));
      if(!name)continue;
      const matches=workers(true).filter(w=>personKey(w.name)===personKey(name));
      if(matches.length>1)throw new Error('Hay varias fichas de '+name+'. Revisa Equipo antes de importar.');
      if(matches[0]?.archived)throw new Error('Reactiva la ficha de '+name+' en Equipo o excluye la fila.');
      const previous=month.workers.find(w=>personKey(w.name)===personKey(name));
      if(!previous){
        month.workers.push({...original,name:matches[0]?.name||name,cells:[...original.cells]});
        continue;
      }
      original.cells.forEach((code,i)=>{
        if(!code)return;
        if(previous.cells[i]&&previous.cells[i]!==code)throw new Error('Dos turnos distintos para '+name+' el '+(i+1)+'/'+source.month+'. Revisa las filas del PDF.');
        previous.cells[i]=code;
      });
      month.warnings.push('Filas repetidas de '+name+' agrupadas.');
    }
  }
  const result=[...months.values()].filter(m=>m.workers.some(w=>w.cells.some(Boolean)));
  if(!result.length)throw new Error('Selecciona al menos una persona con turnos.');
  return {...res,months:result};
}
function reviewPeople(res,fname,file){
  const people=new Map();
  for(const month of res.months)for(const w of month.workers){
    const key=personKey(w.name);
    if(!people.has(key))people.set(key,fullName(w.name));
  }
  const team=workers();
  const names=[...people.values()];
  sheet(`<h2>Revisar vigilantes</h2>
    <p>Una ficha por nombre completo. Corrige los nombres o elige una ficha de Equipo. Para unir filas, usa el mismo nombre completo. Deja en blanco las filas que quieras omitir.</p>
    <datalist id="team-names">${team.map(w=>`<option value="${esc(w.name)}"></option>`).join('')}</datalist>
    ${names.map((name,i)=>{
      const existing=team.find(w=>personKey(w.name)===personKey(name));
      return `<label>${esc(name)} · ${existing?'En equipo':'Revisar alta'}
      <input data-person="${i}" list="team-names" autocomplete="off" value="${esc(existing?.name||name)}"></label>`;
    }).join('')}
    <label>Número de vigilantes que figuran en el PDF (opcional)<input type="number" min="1" step="1" id="expected-size" placeholder="Ej. 4"></label>
    <p id="person-result" role="status"></p>
    <button class="btn" id="review-next">Ver turnos</button> <button class="btn sec" data-a="close">Cancelar</button>`);
  const fields=[...document.querySelectorAll('[data-person]')];
  const expected=$('#expected-size'),result=$('#person-result');
  function readNames(){
    const mapping=new Map();
    fields.forEach((field,i)=>mapping.set(personKey(names[i]),fullName(field.value)));
    const unique=new Set([...mapping.values()].map(personKey).filter(Boolean));
    const added=[...unique].filter(key=>!team.some(w=>personKey(w.name)===key));
    const mismatch=expected.value&&Number(expected.value)!==unique.size;
    result.textContent=unique.size+' vigilantes en el archivo · '+added.length+' altas · '+(team.length+added.length)+' fichas activas tras importar.'+(mismatch?' Revisa la cantidad antes de continuar.':'');
    $('#review-next').disabled=!!mismatch||!unique.size;
    return mapping;
  }
  fields.forEach(field=>field.oninput=readNames);
  expected.oninput=readNames;
  readNames();
  $('#review-next').onclick=()=>{
    try{
      const data=reconcilePeople(res,readNames());
      if(!$('#review-next').disabled)previewImport(data,fname,file,true);
    }catch(error){result.textContent=error.message;}
  };
}


function previewImport(res,fname,file,reviewed=false){
  if(!Array.isArray(res.months)||!res.months.length||res.months.some(m=>
    !Number.isInteger(m.year)||m.year<1900||m.year>2200||!Number.isInteger(m.month)||m.month<1||m.month>12||
    !Array.isArray(m.workers)||!m.workers.some(w=>w.cells?.some(Boolean))||
    m.workers.some(w=>typeof w.name!=='string'||!w.name.trim()||!Array.isArray(w.cells)||!Array.isArray(w.doubtful)||!Array.isArray(w.reported)||
      w.cells.some(c=>c!=null&&typeof c!=='string'))))throw new Error('El cuadrante no contiene meses y filas válidos.');
  res.skipped??=[];
  if(!reviewed)return reviewPeople(res,fname,file);
  const known=new Set(S.shifts.map(s=>s.code)),unknown=new Set(),newNames=new Set(),changes=[];let nuevas=0,dudosas=0,okTot=0,rows=0;
  for(const m of res.months)for(const w of m.workers){
    const ex=workers().find(x=>personKey(x.name)===personKey(w.name));if(!ex)newNames.add(w.name);
    w.cells.forEach((c,i)=>{if(c&&!known.has(c))unknown.add(c);if(i>=daysInMonth(m.year,m.month))return;const old=ex?cells(m.year,m.month,ex.id)[i]:null;if(old&&c&&old!==c)changes.push({y:m.year,m:m.month,wid:ex.id,name:ex.name,d:i+1,from:old,to:c,on:true});else if(!old&&c)nuevas++;});
    dudosas+=w.doubtful.filter(d=>d.why!=='Casilla vacía').length;
    // validación contra los totales que declara el propio PDF
    if(w.reported.length>=1){rows++;const h=monthHours(w.cells,m.year,m.month,S.shifts,{...S.config,nightEnd:'07:00'});if(Math.abs(h.total-w.reported[0])<0.011&&(w.reported.length<3||h.night===w.reported[2]))okTot++;}
  }
  window.__imp={res,changes,unknown:[...unknown],newNames:[...newNames],fname,file};
  sheet(`<h2>Vista previa</h2><p><b>${res.months.length} ${res.months.length===1?'mes':'meses'}</b> (${MES[res.months[0].month-1]} ${res.months[0].year} – ${MES[res.months.at(-1).month-1]} ${res.months.at(-1).year}) · ${new Set(res.months.flatMap(m=>m.workers.map(w=>personKey(w.name)))).size} vigilantes</p>
  ${res.skipped.length?`<p class="muted">Páginas omitidas: ${res.skipped.map(s=>esc('p.'+s.page+' · '+(s.reason||'Formato sin reconocer'))).join(', ')}.</p>`:''}
  <p>${okTot===rows?'✓':'⚠'} Horas calculadas coinciden con las del PDF en <b>${okTot} de ${rows}</b> filas.${okTot<rows?' <span class="muted">(se comparan total y nocturnas con el criterio de la empresa, 22:00–07:00)</span>':''}</p>
  <p>${dudosas?`<span class="warn">⚠ ${dudosas} casillas dudosas</span>`:'✓ 0 casillas dudosas'}</p>
  ${newNames.size?`<p>Se crearán ${newNames.size} perfiles: ${[...newNames].map(n=>esc(tcase(n))).join(', ')}</p>`:''}
  ${unknown.size?`<p class="warn">Códigos nuevos: ${[...unknown].map(esc).join(', ')}. Se crearán como «ausencia» gris; edítalos en Más.</p>`:''}
  <details><summary>Ver cuadrante leído por mes</summary>
  ${res.months.map(m=>`<details><summary>${MES[m.month-1]} ${m.year} · ${m.workers.length} filas</summary>
  ${(m.warnings||[]).map(w=>`<div class="warn">${esc(w)}</div>`).join('')}
  <div style="overflow:auto"><table><thead><tr><th>Vigilante</th>${Array.from({length:daysInMonth(m.year,m.month)},(_,i)=>`<th>${i+1}</th>`).join('')}</tr></thead>
  <tbody>${m.workers.map(w=>`<tr><th>${esc(w.name)}</th>${Array.from({length:daysInMonth(m.year,m.month)},(_,i)=>`<td>${esc(w.cells[i]||'—')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
  ${m.workers.flatMap(w=>w.doubtful.filter(d=>d.why!=='Casilla vacía').map(d=>`<div class="warn">${esc(w.name)} · día ${esc(d.day)} · ${esc(d.why)}</div>`)).join('')}</details>`).join('')}</details>
  <p>Casillas nuevas: ${nuevas} · <b>Cambios sobre lo existente: ${changes.length}</b></p>
  ${changes.length?`<div style="max-height:30vh;overflow:auto">${changes.map((c,i)=>`<label class="chg" style="display:block;color:var(--tx)"><input type="checkbox" checked data-ci="${i}"> ${esc(c.name)} · ${c.d}/${c.m}/${c.y}: ${esc(c.from)} → <b>${esc(c.to)}</b></label>`).join('')}</div>`:''}
  <div class="row" style="margin-top:12px"><button class="btn" id="imok">Aplicar</button><button class="btn sec" data-a="close">Cancelar</button></div>`);
  $('#sheetbox').querySelectorAll('[data-ci]').forEach(c=>c.onchange=()=>{changes[+c.dataset.ci].on=c.checked;});
  $('#imok').onclick=applyImport;
}
function applyImport(){
  setTimeout(()=>{autoMe();save();render();},0);
  const {res,changes,unknown,fname,file}=window.__imp;
  if(file)idbPut('files',{id:uid(),name:fname,ts:Date.now(),size:file.size,type:file.type||'application/pdf',blob:file});
  S.history.unshift({ts:Date.now(),desc:`Antes de importar ${fname}`,plan:JSON.stringify(S.plan),workers:JSON.stringify(S.workers)});S.history=S.history.slice(0,15);
  unknown.forEach(c=>S.shifts.push({code:c,name:c,color:'#94a3b8',kind:'absence'}));
  const skip=new Set(changes.filter(c=>!c.on).map(c=>`${c.wid}|${c.y}|${c.m}|${c.d}`));
  for(const m of res.months)for(const w of m.workers){
    let ex=workers().find(x=>personKey(x.name)===personKey(w.name));
    if(!ex){ex={id:uid(),service:S.service,name:w.name,color:COLORS[S.workers.length%COLORS.length],responsable:false,notes:norm(w.name)==='POR DETERMINAR'?'Puesto sin asignar':''};S.workers.push(ex);}
    w.cells.forEach((c,i)=>{if(i<daysInMonth(m.year,m.month)&&c&&!skip.has(`${ex.id}|${m.year}|${m.month}|${i+1}`))setCell(m.year,m.month,ex.id,i+1,c);});
  }
  recordEdits(changes.filter(c=>c.on).map(c=>({wid:c.wid,date:iso(c.y,c.m,c.d),from:c.from,to:c.to})));
  const nowD=new Date(),cur=res.months.find(m=>m.year===nowD.getFullYear()&&m.month===nowD.getMonth()+1),first=cur||res.months[0];V.y=first.year;V.m=first.month;V.date=todayStr();save();closeSheet();tab='cuadrante';render();
}
function showHistory(){sheet(`<h2>Versiones anteriores</h2>`+(S.history.length?S.history.map((h,i)=>`<div class="wl"><div class="sp">${esc(h.desc)}<div class="muted">${new Date(h.ts).toLocaleString('es-ES')}</div></div><button class="btn sec sm" data-r="${i}">Restaurar</button></div>`).join(''):'<p class="muted">Aún no hay versiones.</p>')+`<br><button class="btn sec" data-a="close">Cerrar</button>`);
  $('#sheetbox').querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{const h=S.history[+b.dataset.r];if(confirm('¿Restaurar esta versión? El estado actual se guardará antes en el historial.')){S.history.unshift({ts:Date.now(),desc:'Antes de restaurar',plan:JSON.stringify(S.plan),workers:JSON.stringify(S.workers)});S.plan=JSON.parse(h.plan);S.workers=JSON.parse(h.workers);V.f="all";if(!me())S.me=null;autoMe();save();closeSheet();render();}});}

// ---------- exportar ----------
async function backup(){
  try{
    const files=await idbAll('files');
    if(!files)throw new Error('No se pudo leer el archivo de PDFs de este dispositivo.');
    const pdfs=await Promise.all(files.map(async ({blob,...file})=>({
      ...file, data:await new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(reader.result.split(',')[1]);
        reader.onerror=()=>reject(reader.error);
        reader.readAsDataURL(blob);
      })
    })));
    const copy={...S,lastBackup:Date.now(),pdfs};
    if(!await shareFile(new Blob([JSON.stringify(copy)],{type:'application/json'}),`gestion-indra-copia-${todayStr()}.json`))return;
    S.lastBackup=copy.lastBackup;save();render();
  }catch(e){alert('No se pudo crear la copia: '+e.message);}
}
async function restoreBackup(file){
  try{
    const {pdfs,...state}=JSON.parse(await file.text());
    if(state.v!==1||!Array.isArray(state.workers)||!state.plan||typeof state.plan!=='object')throw new Error('El archivo no es una copia válida.');
    const restored=Object.assign(fresh(),state);
    fixPay(restored);
    const files=pdfs?.map(({id,name,ts,type,data})=>{
      if(typeof id!=='string'||typeof name!=='string'||typeof data!=='string'||!Number.isFinite(ts))throw new Error('El archivo contiene un PDF no válido.');
      const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
      const blob=new Blob([bytes],{type:type||'application/pdf'});
      return {id,name,ts,type:blob.type,size:blob.size,blob};
    });
    if(!confirm(files?'Esto reemplazará los datos y los PDFs guardados. ¿Continuar?':'Esto reemplazará los datos del cuadrante. ¿Continuar?'))return;
    if(files){
      const db=await dbp();
      if(!db)throw new Error('El almacenamiento de PDFs no está disponible.');
      await new Promise((resolve,reject)=>{
        const t=db.transaction(['files','kv'],'readwrite');
        t.oncomplete=resolve;
        t.onabort=t.onerror=()=>reject(t.error||new Error('No se pudo guardar la copia.'));
        try{
          const store=t.objectStore('files');store.clear();
          files.forEach(f=>store.add(f));
          restored.savedAt=Date.now();
          t.objectStore('kv').put(restored,'state');
        }catch(e){t.abort();reject(e);}
      });
    }
    S=restored;save();render();
  }catch(e){alert('No se pudo restaurar la copia: '+e.message);}
}
async function shareFile(blob,name){
  try{const f=new File([blob],name,{type:blob.type});if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:name});return true;}}catch(e){if(e&&e.name==='AbortError')return false;}
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),8000);return true;
}
const download=(name,txt,type)=>shareFile(new Blob([txt],{type}),name);
const xScope=()=>V.xw&&V.xw!=='all'?workers(true).filter(w=>w.id===V.xw):workers();
function exportCSV(){const n=daysInMonth(V.y,V.m);const rows=[['Vigilante',...[...Array(n)].map((_,i)=>i+1),'Horas','Nocturnas','Festivas']];xScope().forEach(w=>{const c=cells(V.y,V.m,w.id),h=monthHours(c,V.y,V.m,S.shifts,S.config);rows.push([w.name,...c.map(x=>x||''),h.total,h.night,h.festive]);});download(`cuadrante-${mkey(V.y,V.m)}.csv`,'\ufeff'+rows.map(r=>r.map(x=>`"${x}"`).join(';')).join('\n'),'text/csv');}
function exportXLSX(){
  if(!window.XLSX){alert('No se cargó el módulo de Excel.');return;}
  const ws=xScope(),wb=XLSX.utils.book_new(),months=Object.keys(S.plan).filter(k=>k.startsWith(V.y+'-')).sort();
  if(!months.length){alert('No hay datos en '+V.y);return;}
  const resumen=[['Vigilante',...MES.map(m=>m.slice(0,3)),'Total año']];
  ws.forEach(w=>{const r=[w.name];let tot=0;for(let m=1;m<=12;m++){const h=monthHours(cells(V.y,m,w.id),V.y,m,S.shifts,S.config).total;r.push(h||'');tot+=h;}r.push(tot);resumen.push(r);});
  XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(resumen),'Resumen anual');
  months.forEach(k=>{const m=+k.split('-')[1],n=daysInMonth(V.y,m);const rows=[['Vigilante',...[...Array(n)].map((_,i)=>i+1),'Horas','Nocturnas','Festivas']];
    ws.forEach(w=>{const c=cells(V.y,m,w.id),h=monthHours(c,V.y,m,S.shifts,S.config);rows.push([w.name,...c.map(x=>x||''),h.total,h.night,h.festive]);});
    XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(rows),MES[m-1]);});
  const out=XLSX.write(wb,{bookType:'xlsx',type:'array'});
  shareFile(new Blob([out],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),`cuadrante-${V.y}.xlsx`);
}
const hex=c=>{const n=parseInt((c||'#64748b').slice(1),16);return [n>>16&255,n>>8&255,n&255];};
function exportPDF(){
  const J=window.jspdf&&window.jspdf.jsPDF;if(!J){alert('No se cargó el módulo de PDF.');return;}
  const ws=xScope(),y=V.y,m=V.m,n=daysInMonth(y,m),doc=new J({orientation:'landscape',unit:'mm',format:'a4'});
  const x0=10,nameW=52,hW=30,cw=(297-20-nameW-hW)/n,rh=8;let yy=18;
  const head=()=>{doc.setFont('helvetica','bold');doc.setFontSize(14);doc.setTextColor(20);doc.text(`${S.services.find(s=>s.id===S.service).name} · ${MES[m-1]} ${y}`,x0,12);yy=18;
    doc.setFontSize(7);doc.setTextColor(60);for(let d=1;d<=n;d++){const cx=x0+nameW+(d-1)*cw+cw/2,we=[0,6].includes(dow(y,m,d));if(we){doc.setFillColor(230,232,238);doc.rect(x0+nameW+(d-1)*cw,yy-1,cw,rh+1,'F');}doc.text(DS[dow(y,m,d)],cx,yy+2.5,{align:'center'});doc.text(String(d),cx,yy+5.5,{align:'center'});}
    doc.text('Horas  Noct.  Fest.',x0+nameW+n*cw+2,yy+4);yy+=rh+1;};
  head();
  for(const w of ws){if(yy>186){doc.addPage();head();}
    const c=cells(y,m,w.id),h=monthHours(c,y,m,S.shifts,S.config);doc.setFont('helvetica','bold');doc.setFontSize(7.5);doc.setTextColor(20);
    const [r,g,b]=hex(w.color);doc.setFillColor(r,g,b);doc.circle(x0+2,yy+rh/2,1.4,'F');doc.text(w.name.length>28?w.name.slice(0,27)+'.':w.name,x0+5,yy+rh/2+1);
    c.forEach((code,i)=>{const x=x0+nameW+i*cw;if(code){const s=shiftBy(code),[r2,g2,b2]=hex(s?s.color:'#64748b');doc.setFillColor(r2,g2,b2);doc.roundedRect(x+0.3,yy+0.5,cw-0.6,rh-1,0.8,0.8,'F');doc.setTextColor(255);doc.setFontSize(code.length>2?5:6.5);doc.setFont('helvetica','bold');doc.text(code,x+cw/2,yy+rh/2+1,{align:'center'});}
      if(SWAPS.has(w.id+'|'+iso(y,m,i+1))){doc.setDrawColor(20);doc.setLineDashPattern([0.6,0.6],0);doc.rect(x+0.3,yy+0.5,cw-0.6,rh-1);doc.setLineDashPattern([],0);}});
    doc.setTextColor(20);doc.setFont('helvetica','normal');doc.setFontSize(7);doc.text(`${h.total}   ${h.night}   ${h.festive}`,x0+nameW+n*cw+2,yy+rh/2+1);
    doc.setDrawColor(220);doc.line(x0,yy+rh,x0+nameW+n*cw+hW,yy+rh);yy+=rh;}
  yy+=6;doc.setFontSize(7);let lx=x0;const used=new Set();ws.forEach(w=>cells(y,m,w.id).forEach(c=>c&&used.add(c)));
  S.shifts.filter(s=>used.has(s.code)).forEach(s=>{const [r,g,b]=hex(s.color);doc.setFillColor(r,g,b);doc.rect(lx,yy-2.5,4,4,'F');doc.setTextColor(30);const t=`${s.code} ${s.name}${s.start?` ${s.start}-${s.end}`:''}`;doc.text(t,lx+5.5,yy+0.7);lx+=doc.getTextWidth(t)+11;if(lx>250){lx=x0;yy+=6;}});
  doc.setTextColor(120);doc.text('Recuadro discontinuo = turno modificado por un cambio registrado',x0,yy+8);
  shareFile(doc.output('blob'),`cuadrante-${mkey(y,m)}.pdf`);
}
const SWAPS={has:k=>swapSet().has(k)};
function icsEsc(t){return String(t||'').replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\n/g,'\\n');}
function exportICS(){
  const wid=V.calendarWorker||S.me;const w=S.workers.find(x=>x.id===wid);if(!w){alert('Elige primero «¿Quién soy yo?» en Más (o un vigilante en «Quién»).');return;}
  const f=min=>{const d=new Date(min*60000);return `${d.getUTCFullYear()}${pad(d.getUTCMonth()+1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00`;};
  const stamp=new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z',seq=Math.floor(Date.now()/1000),al=[...new Set([S.alarm1,S.alarm2].filter(x=>x>0))];
  const alarm=(min,txt)=>['BEGIN:VALARM','ACTION:DISPLAY',`DESCRIPTION:${icsEsc(txt)}`,`TRIGGER:${min>0?'-':''}PT${min}M`,'END:VALARM'];
  const L=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Gestion de Servicio//ES','CALSCALE:GREGORIAN','METHOD:PUBLISH',`X-WR-CALNAME:Turnos ${icsEsc(w.name)}`,'BEGIN:VTIMEZONE','TZID:Europe/Madrid','BEGIN:STANDARD','DTSTART:19701025T030000','TZOFFSETFROM:+0200','TZOFFSETTO:+0100','RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU','END:STANDARD','BEGIN:DAYLIGHT','DTSTART:19700329T020000','TZOFFSETFROM:+0100','TZOFFSETTO:+0200','RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU','END:DAYLIGHT','END:VTIMEZONE'];
  let ne=0;
  for(const k of Object.keys(S.plan).sort()){const [y,mo]=k.split('-').map(Number),c=cells(y,mo,w.id);c.forEach((code,i)=>{const s=shiftBy(code);if(!s||s.kind==='off')return;const date=iso(y,mo,i+1);ne++;
    L.push('BEGIN:VEVENT',`UID:${w.id}-${date}@gestion-servicio`,`DTSTAMP:${stamp}`,`SEQUENCE:${seq}`);
    if(s.kind==='work'){const iv=interval(code,date);L.push(`DTSTART;TZID=Europe/Madrid:${f(iv[0])}`,`DTEND;TZID=Europe/Madrid:${f(iv[1])}`);}else L.push(`DTSTART;VALUE=DATE:${date.replace(/-/g,'')}`,`DTEND;VALUE=DATE:${addDays(date,1).replace(/-/g,'')}`);
    L.push(`SUMMARY:${icsEsc(s.code+' · '+s.name)}`);const nt=S.notes[w.id+'|'+date];if(nt)L.push(`DESCRIPTION:${icsEsc(nt)}`);
    if(s.kind==='work')al.forEach(m=>L.push(...alarm(m,`Turno ${s.code} ${s.start}-${s.end}`)));L.push('END:VEVENT');});}
  if(S.icsTasks)S.tasks.filter(t=>!t.done&&t.due).forEach(t=>{const d=new Date(t.due),st=Date.UTC(d.getFullYear(),d.getMonth(),d.getDate(),d.getHours(),d.getMinutes())/60000;ne++;
    L.push('BEGIN:VEVENT',`UID:tarea-${t.id}@gestion-servicio`,`DTSTAMP:${stamp}`,`SEQUENCE:${seq}`,`DTSTART;TZID=Europe/Madrid:${f(st)}`,`DTEND;TZID=Europe/Madrid:${f(st+30)}`,`SUMMARY:${icsEsc('Tarea: '+t.title)}`,...alarm(0,t.title),'END:VEVENT');});
  L.push('END:VCALENDAR');if(!ne){alert('No hay turnos que exportar.');return;}
  shareFile(new Blob([L.join('\r\n')],{type:'text/calendar'}),`turnos-${w.name.split(' ')[0].toLowerCase()}.ics`);
}


// ---------- nómina ----------
const PV={y:new Date().getFullYear(),m:new Date().getMonth()+1,hide:false};
const r1=n=>Math.round(n*100)/100;
const compFor=y=>y>=2027?148.5:162;
function payInputs(y,m){
  const w=me();if(!w)return null;
  const c=cells(y,m,w.id),P=S.pay,ncfg={...S.config,nightStart:P.nightStart,nightEnd:P.nightEnd};
  let tot=0,night=0,fin=0,resp=0,nores=0,worked=0;
  c.forEach((code,i)=>{const s=shiftBy(code);if(!s||s.kind!=='work')return;const date=iso(y,m,i+1),b=breakdown(s,date,ncfg),h=b.total/60;
    worked++;tot+=h;night+=b.night/60;fin+=(P.festCrit==='natural'?b.festiveNat:b.festive)/60;
    if(S.noResp[w.id+'|'+date])nores+=h;else resp+=h;});
  const mm=S.payM[mkey(y,m)]||{};
  return {w,tot,night,fin,resp,nores,worked,extra:+mm.extraH||0,mm};
}
const prevYM=(y,m)=>m===1?[y-1,12]:[y,m-1];
const wkey=(y,m,k)=>{const P=S.pay;if(P.venc&&['extraH','pFer','pRia'].includes(k)){const [wy,wm]=prevYM(y,m);return mkey(wy,wm);}return mkey(y,m);};
function payCalc(y,m){
  const i0=payInputs(y,m);if(!i0)return {noMe:true};
  if(y<2026||y>2030)return {range:true,i:i0};
  const P=S.pay,[wy,wm]=P.venc?prevYM(y,m):[y,m],i=P.venc?payInputs(wy,wm):i0,mm=i.mm,mc=i0.mm,hTot=r1(i.tot+i.extra),respOn=!!P.resp&&i.resp>0;
  const otros=[];if(+mc.plus>0)otros.push({name:'Otro plus',type:'dev',mode:'fijo',amt:+mc.plus,ss:true,irpf:true});if(+mc.ded>0)otros.push({name:'Otro descuento',type:'ded',amt:+mc.ded});
  const inp={hTot,hNoct:r1(i.night),hFin:Math.min(r1(i.fin),hTot),respOn,respH:respOn?r1(i.resp):0,pFer:+mm.pFer||0,pRia:+mm.pRia||0,otros};
  const comp=(P.computo==='auto'||!P.computo)?compFor(wy):+P.computo;
  const R=payroll({...P,computo:comp,otros:[]},y,m-1,inp);
  return {R,i,i0,hTot,wy,wm,mc};
}
const mny=n=>PV.hide?'•••• €':eur(n);
function vNomina(){
  const {y,m}=PV,P=S.pay;
  let h=sectionHeader('Mi nómina',`<button class="btn sec sm" data-a="pback">‹ Atrás</button><button class="btn sec sm" data-a="phide">${PV.hide?'Mostrar importes':'Ocultar importes'}</button>`)+`<div class="qhead period-panel">
  <div class="row" style="margin-top:6px"><button class="btn sec sm" data-a="pm" data-d="-1">‹</button><b class="sp" style="text-align:center;font-size:17px">${PMES[m-1]} ${y}</b><button class="btn sec sm" data-a="pm" data-d="1">›</button></div></div>`;
  h+=`<div class="seg" style="margin:0 0 10px"><button class="btn ${P.venc?'sec':''} sm" style="flex:1" data-a="pvenc" data-v="0">Este mes</button><button class="btn ${P.venc?'':'sec'} sm" style="flex:1" data-a="pvenc" data-v="1">Mes vencido</button></div>`;
  const C=payCalc(y,m);
  if(C.noMe)return h+`<div class="card">Elige «¿Quién soy yo?» en Más para calcular tu nómina a partir de tu cuadrante.</div>`;
  if(C.range)return h+`<div class="card muted">Las tablas del convenio van de 2026 a 2030.</div>`;
  const {R,i,hTot,wy,wm,mc}=C,mm=i.mm,noData=i.worked===0&&i.extra===0;
  h+=`<div class="card" style="background:var(--navy-panel);color:#fff"><div style="opacity:.85;font-size:14px">Líquido a percibir${noData?' (sin turnos en el cuadrante)':''}</div><div class="big" style="font-size:38px">${mny(R.liq)}</div><div style="opacity:.9;font-size:14px">Bruto ${mny(R.dev)} · Seg. Social ${mny(R.ssTot)} · IRPF ${R.tipo.toString().replace('.',',')} % ${mny(R.irpf)}</div></div>`;
  h+=payReview(y,m,R);
  if(noData)h+=`<div class="card warn"><b>Faltan datos de ${PMES[wm-1]} ${wy}</b><p style="margin:4px 0 8px">${P.venc?`Esta nómina cobra las horas variables de ${PMES[wm-1]}, y no hay turnos tuyos en ese mes. El importe mostrado es solo el sueldo fijo y queda por debajo de lo real.`:`No hay turnos tuyos en ${PMES[wm-1]} ${wy}: solo se calcula el sueldo fijo.`}</p><button class="btn sm" data-a="pgoimp">Importar cuadrante</button></div>`;
  h+=`<div class="card"><b>Horas de ${PMES[wm-1]} ${wy} (según tu cuadrante)</b>${P.venc?`<div class="muted" style="margin:2px 0 6px">Se cobran en la nómina de ${PMES[m-1]}</div>`:''}<div class="wl"><span>Horas totales</span><span class="sp"></span><b>${r1(hTot)} h</b></div>
  <div class="wl"><span>Ordinarias / extra</span><span class="sp"></span><span>${R.ordH} h / <b>${R.otH} h</b></span></div>
  <div class="wl"><span>Nocturnas (${P.nightStart}–${P.nightEnd})</span><span class="sp"></span><span>${r1(i.night)} h</span></div>
  <div class="wl"><span>Fin de semana y festivo</span><span class="sp"></span><span>${r1(i.fin)} h</span></div>
  ${P.resp?`<div class="wl"><span>Con plus de responsable (horas del cuadrante)</span><span class="sp"></span><span>${r1(i.resp)} h</span></div><div class="wl"><span>Sin plus de responsable (turnos marcados + horas extra fuera de cuadrante)</span><span class="sp"></span><span>${r1(i.nores+i.extra)} h</span></div>`:`<p class="muted">El plus de responsable está desactivado en la configuración de la nómina.</p>`}
  <p class="muted" style="margin:6px 0 0">Todas las horas del cuadrante llevan el plus. Si algún turno concreto no lo lleva, ábrelo en el cuadrante y marca la casilla.</p></div>`;
  h+=`<div class="card"><b>Datos que no están en el cuadrante</b>${P.venc?`<div class="muted">Extras y partidos de ${PMES[wm-1]}; plus y descuento de esta nómina</div>`:''}
  <label>Horas extra fuera de cuadrante</label><input type="number" step="0.5" min="0" data-a="pmm" data-k="extraH" value="${mm.extraH||''}">
  <div class="row"><div class="sp"><label>Partidos Ferrol (70 €)</label><input type="number" step="1" min="0" data-a="pmm" data-k="pFer" value="${mm.pFer||''}"></div><div class="sp"><label>Partidos Riazor (90 €)</label><input type="number" step="1" min="0" data-a="pmm" data-k="pRia" value="${mm.pRia||''}"></div></div>
  <div class="row"><div class="sp"><label>Otro plus (€ brutos)</label><input type="number" step="0.01" min="0" data-a="pmm" data-k="plus" value="${mc.plus||''}"></div><div class="sp"><label>Otro descuento (€)</label><input type="number" step="0.01" min="0" data-a="pmm" data-k="ded" value="${mc.ded||''}"></div></div></div>`;
  h+=`<details class="card" open><summary><b>Recibo detallado</b></summary><div style="margin-top:8px">`+R.lines.map(l=>`<div class="wl"><span class="sp">${esc(l.label)}</span><b>${mny(l.amt)}</b></div>`).join('')+`<div class="wl" style="font-weight:700"><span class="sp">Total devengado</span><span>${mny(R.dev)}</span></div>`
   +R.ssLines.map(l=>`<div class="wl muted"><span class="sp">${esc(l.label)}</span><span>−${mny(l.amt)}</span></div>`).join('')+`<div class="wl muted"><span class="sp">IRPF (${R.tipo.toString().replace('.',',')} % sobre ${mny(R.irpfMonth)})</span><span>−${mny(R.irpf)}</span></div>`+R.deds.map(l=>`<div class="wl muted"><span class="sp">${esc(l.label)}</span><span>−${mny(l.amt)}</span></div>`).join('')
   +`<div class="wl" style="font-weight:700"><span class="sp">Líquido</span><span>${mny(R.liq)}</span></div></div></details>`;
  // resumen del año
  let tl=0,tb=0,n=0;const rows=[...Array(12)].map((_,k)=>{const cc=payCalc(y,k+1);if(!cc.R||(cc.i.worked===0&&cc.i.extra===0))return `<tr class="muted"><td>${PMES[k].slice(0,3)}</td><td colspan="3" style="text-align:right">sin cuadrante</td></tr>`;n++;tl+=cc.R.liq;tb+=cc.R.dev;
    return `<tr class="${k+1===m?'cur':''}"><td>${PMES[k].slice(0,3)}</td><td>${r1(cc.hTot)} h</td><td>${mny(cc.R.dev)}</td><td><b>${mny(cc.R.liq)}</b></td></tr>`;}).join('');
  h+=`<div class="card"><b>Resumen ${y}</b><div style="overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:14px"><tr class="muted"><td></td><td>Horas</td><td>Bruto</td><td>Líquido</td></tr>${rows}<tr style="font-weight:700"><td>Total</td><td></td><td>${mny(tb)}</td><td>${mny(tl)}</td></tr></table></div><p class="muted">Solo suma los meses con cuadrante cargado (${n} de 12).</p></div>`;
  {const tb=tablaConvenio(P.cat);h+=`<details class="card"><summary><b style="display:inline">Tablas del convenio 2026-2030</b></summary><p class="muted">Subidas en todos los conceptos: 3 % (2026), 3,5 % (2027), 4 % (2028), 4 % (2029) y 4,5 % (2030). Importes mensuales de ${esc(PCATS[P.cat].name)}.</p><div style="overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:13px"><tr class="muted"><td></td>${[2026,2027,2028,2029,2030].map(y=>`<td style="text-align:right">${y}</td>`).join('')}</tr>${tb.map(([l,v])=>`<tr style="border-top:1px solid var(--ln)"><td style="padding:5px 4px 5px 0">${esc(l)}</td>${v.map(x=>`<td style="text-align:right;white-space:nowrap">${x.toFixed(2).replace('.',',')}</td>`).join('')}</tr>`).join('')}</table></div><p class="muted">Cómputo: 162 h hasta dic-2026 y 148,5 h desde ene-2027 (las horas por encima son extraordinarias).</p></details>`;}
  // configuración
  const cats=Object.entries(PCATS).map(([k,c])=>`<option value="${k}" ${P.cat===k?'selected':''}>${esc(c.name)}</option>`).join('');
  const pg=(k,l)=>`<div class="sp"><label>${l}</label><select data-a="pc" data-k="${k}"><option value="int" ${P[k]==='int'?'selected':''}>En su mes</option><option value="pro" ${P[k]==='pro'?'selected':''}>Prorrateada</option></select></div>`;
  h+=`<details class="card"><summary><b>Configuración de la nómina</b></summary><div style="margin-top:8px">
  <label>Categoría</label><select data-a="pc" data-k="cat">${cats}</select>
  <div class="row"><div class="sp"><label>Jornada (%)</label><input type="number" min="1" max="100" data-a="pc" data-k="jornada" data-n="1" value="${P.jornada}"></div><div class="sp"><label>Tipo de IRPF (%)</label><input type="number" step="0.01" min="0" max="47" data-a="pc" data-k="irpfFix" data-n="1" value="${P.irpfFix}"></div></div>
  <label>Cómputo mensual de horas</label><select data-a="pc" data-k="computo"><option value="auto" ${P.computo==='auto'?'selected':''}>Automático: 162 h hasta dic-2026 y 148,5 h desde ene-2027</option><option value="162" ${P.computo==='162'?'selected':''}>Siempre 162 h</option><option value="148.5" ${P.computo==='148.5'?'selected':''}>Siempre 148,5 h</option></select>
  <label>Fecha de antigüedad</label><input type="date" data-a="pc" data-k="ingreso" value="${P.ingreso}">
  <div class="row">${pg('pgMar','Paga de marzo')}${pg('pgJul','Paga de julio')}${pg('pgNav','Paga de Navidad')}</div>
  <label class="chk" style="color:var(--tx);font-size:15px"><input type="checkbox" data-a="pcb" data-k="resp" ${P.resp?'checked':''}> Cobro el plus de responsable en las horas del cuadrante</label><label>Plus de responsable</label><select data-a="pc" data-k="respMode"><option value="hora" ${P.respMode==='hora'?'selected':''}>0,72 € por hora como responsable</option><option value="pct" ${P.respMode==='pct'?'selected':''}>10 % del salario base</option></select>
  <label>Horas festivas: criterio</label><select data-a="pc" data-k="festCrit"><option value="inicio" ${P.festCrit==='inicio'?'selected':''}>Como el cuadrante de la empresa (turno entero si empieza en festivo)</option><option value="natural" ${P.festCrit==='natural'?'selected':''}>Solo las horas que caen en día festivo</option></select>
  
  <p class="muted">Tablas y fórmulas de tu calculadora (convenio 2026-2030). Es una estimación: no sustituye a tu nómina real. Contrástala con una nómina ya cobrada.</p></div></details>`;
  return h;
}

// ---------- cambios de turno ----------
const isFree=c=>{const s=shiftBy(c);return !c||!s||s.kind!=='work';};
function planSwap(type,a,da,b,db){
  const ch=[],warn=[],nm=id=>{const w=S.workers.find(w=>w.id===id);return w?wname(w):'?';};
  if(!a||!b||a===b)return {ch,warn:['Elige dos vigilantes distintos.']};
  if(!da||(type==='cruce'&&!db))return {ch,warn:['Falta indicar el día.']};
  if(type==='cruce'&&da===db)return {ch,warn:['Elige dos fechas distintas o usa el intercambio del mismo día.']};
  const cA=codeOn(a,da);
  if(type==='mismo'){const cB=codeOn(b,da);if(cA===cB)warn.push('Los dos tienen el mismo turno ese día: no cambia nada.');ch.push({wid:a,date:da,from:cA,to:cB},{wid:b,date:da,from:cB,to:cA});}
  else{
    if(isFree(cA))return {ch,warn:[`${nm(a)} no tiene turno de trabajo el ${da}.`]};
    if(codeOn(b,da)&&codeOn(b,da)!=='L')warn.push(`Se sustituirá ${codeOn(b,da)} de ${nm(b)} el ${da}.`);
    ch.push({wid:b,date:da,from:codeOn(b,da),to:cA},{wid:a,date:da,from:cA,to:'L'});
    if(type==='cruce'){const cB=codeOn(b,db);
      if(isFree(cB))return {ch:[],warn:[`${nm(b)} no tiene turno de trabajo el ${db}.`]};
      if(codeOn(a,db)&&codeOn(a,db)!=='L')warn.push(`Se sustituirá ${codeOn(a,db)} de ${nm(a)} el ${db}.`);
      ch.push({wid:a,date:db,from:codeOn(a,db),to:cB},{wid:b,date:db,from:cB,to:'L'});}
  }
  // fusionar cambios duplicados sobre la misma casilla
  const seen={};ch.forEach(c=>{const k=c.wid+'|'+c.date;if(seen[k]){seen[k].to=c.to;c.skip=true;}else seen[k]=c;});
  return {ch:ch.filter(c=>!c.skip&&c.from!==c.to),warn};
}
const putCell=(wid,date,code)=>{const [y,m,d]=date.split('-').map(Number);setCell(y,m,wid,d,code);};
function planningIssues(wid,y,m,read=cells){
  const [py,pm]=prevYM(y,m);
  return checkPlanning(read(y,m,wid),y,m,S.shifts,12,read(py,pm,wid).at(-1));
}
function uncovered(y,m,read=cells){
  const [py,pm]=prevYM(y,m), current={}, previous={};
  for(const w of workers()){
    current[w.id]=read(y,m,w.id);
    previous[w.id]=read(py,pm,w.id);
  }
  return coverage(current,previous,y,m,S.shifts,S.config.minStaff??1);
}
function riskOf(ch){
  const months=new Set(ch.flatMap(c=>[c.date.slice(0,7),addDays(c.date,1).slice(0,7)]));
  const affected=new Set(ch.map(c=>c.wid));
  const replacements=new Map(ch.map(c=>[c.wid+'|'+c.date,c.to]));
  const proposed=(y,m,wid)=>cells(y,m,wid).map((code,i)=>{
    const key=wid+'|'+iso(y,m,i+1);
    return replacements.has(key)?replacements.get(key):code;
  });
  const issues=[],hours=[];
  for(const key of months){
    const [y,m]=key.split('-').map(Number);
    for(const wid of affected){
      const name=wname(S.workers.find(w=>w.id===wid));
      const known=new Set(planningIssues(wid,y,m).map(i=>i.day+'|'+i.msg));
      for(const i of planningIssues(wid,y,m,proposed)){
        if(!known.has(i.day+'|'+i.msg))issues.push(`${name} · ${i.day}/${m}/${y}: ${i.msg}`);
      }
      const before=monthHours(cells(y,m,wid),y,m,S.shifts,S.config).total;
      const after=monthHours(proposed(y,m,wid),y,m,S.shifts,S.config).total;
      if(before!==after)hours.push(`${name} · ${MES[m-1]}: ${before} h → ${after} h`);
    }
    const prior=new Map(uncovered(y,m).map(d=>[d.day,d.gaps]));
    for(const {day,gaps} of uncovered(y,m,proposed)){
      for(const [start,end] of gaps){
        let from=start;
        for(const [a,b] of prior.get(day)||[]){
          if(b<=from||a>=end)continue;
          if(a>from)issues.push(gapMessage(day,m,y,from,a));
          from=Math.max(from,b);
        }
        if(from<end)issues.push(gapMessage(day,m,y,from,end));
      }
    }
  }
  return {issues,hours};
}
function gapMessage(day,m,y,start,end){
  return `Cobertura insuficiente · ${day}/${m}/${y} · ${hmm(start)}–${end===1440?'24:00':hmm(end)}`;
}
function swapSheet(preW,preD,substitute){
  const ws=workers();if(ws.length<2){alert('Hacen falta al menos dos vigilantes.');return;}
  const A=preW||me()?.id||ws[0].id,dA=preD||(V.mode==='dia'||V.mode==='semana'?V.date:iso(V.y,V.m,1));
  const opts=sel=>ws.map(w=>`<option value="${w.id}" ${w.id===sel?'selected':''}>${esc(wname(w))}</option>`).join('');
  sheet(`<h2>Cambio de turno</h2><label>Tipo de cambio</label><select id="sty"><option value="mismo">Intercambiar turnos el mismo día</option><option value="cruce">Cruzado: A cubre un día de B y B cubre un día de A</option><option value="cobertura">Sustitución: B cubre a A (sin devolución)</option></select>
  <label>Vigilante A</label><select id="swa">${opts(A)}</select><label id="lda">Día</label><input type="date" id="sda" value="${dA}">
  <label>Vigilante B</label><select id="swb">${opts(ws.find(w=>w.id!==A).id)}</select><label id="ldb" hidden>Día de B (que cubre A)</label><input type="date" id="sdb" value="${dA}" hidden>
  <label>Nota (motivo, acuerdo…)</label><input id="snt"><div id="swprev" style="margin:8px 0"></div><div class="row"><button class="btn" id="swok">Aplicar cambio</button><button class="btn sec" data-a="close">Cancelar</button></div>`);
  if(substitute){
    $('#sty').value='cobertura';
    $('#swb').value=substitute;
  }
  let plan=null,risk=null;
  const upd=()=>{const ty=$('#sty').value;$('#sdb').hidden=$('#ldb').hidden=ty!=='cruce';$('#lda').textContent=ty==='mismo'?'Día':'Día de A (lo cubre B)';
    plan=planSwap(ty,$('#swa').value,$('#sda').value,$('#swb').value,$('#sdb').value);let h='';risk=plan.ch.length?riskOf(plan.ch):null;
    if(risk){const r=risk;h+=plan.ch.map(c=>`<div class="chg">${esc(wname(S.workers.find(w=>w.id===c.wid)))} · ${c.date.slice(8)}/${c.date.slice(5,7)}: <b>${esc(c.from||'—')}</b> → <b>${esc(c.to||'—')}</b></div>`).join('')+r.hours.map(x=>`<div class="muted">${esc(x)}</div>`).join('')+r.issues.map(x=>`<div class="warn">⚠ ${esc(x)}</div>`).join('');}
    h+=plan.warn.map(x=>`<div class="warn">⚠ ${esc(x)}</div>`).join('');$('#swprev').innerHTML=h;$('#swok').disabled=!plan.ch.length;};
  ['sty','swa','sda','swb','sdb'].forEach(id=>$('#'+id).onchange=upd);upd();
  $('#swok').onclick=()=>{if(!plan.ch.length)return;if((plan.warn.length||risk?.issues.length)&&!confirm('Hay avisos. ¿Aplicar el cambio de todos modos?'))return;
    S.history.unshift({ts:Date.now(),desc:'Antes de un cambio de turno',plan:JSON.stringify(S.plan),workers:JSON.stringify(S.workers)});S.history=S.history.slice(0,15);
    plan.ch.forEach(c=>putCell(c.wid,c.date,c.to));S.swaps.unshift({id:uid(),ts:Date.now(),type:$('#sty').value,note:$('#snt').value,changes:plan.ch.map(({wid,date,from,to})=>({wid,date,from,to}))});save();closeSheet();render();};
}
function undoSwap(id){const x=S.swaps.find(s=>s.id===id);if(!x)return;
  const conflict=x.changes.filter(c=>codeOn(c.wid,c.date)!==c.to);
  if(conflict.length&&!confirm('Algunas casillas se han modificado después de este cambio. ¿Deshacer igualmente?'))return;
  x.changes.forEach(c=>putCell(c.wid,c.date,c.from));x.undone=true;save();render();}

// ---------- código de acceso ----------
const sha=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('gs'+s)))].map(b=>b.toString(16).padStart(2,'0')).join('');
async function setPin(){const p=prompt(S.pinHash?'Nuevo código (vacío para quitarlo):':'Nuevo código numérico:');if(p===null)return;S.pinHash=p?await sha(p):null;save();render();}
async function lockInit(){if(!S.pinHash)return;$('#lock').hidden=false;$('#unlock').onclick=async()=>{if(await sha($('#pin').value)===S.pinHash){$('#lock').hidden=true;$('#pin').value='';}else $('#lockmsg').textContent='Código incorrecto';};}

// ---------- avisos (solo con la app abierta; ver limitaciones) ----------
function checkReminders(){if(!('Notification' in window)||Notification.permission!=='granted')return;const now=Date.now();S.tasks.forEach(t=>{if(!t.done&&t.due&&!t.notified&&new Date(t.due).getTime()<=now){t.notified=true;new Notification('Tarea: '+t.title);save();}});}
setInterval(tick,1000);
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&tab==='inicio'&&$('#sheet').hidden)render();
});
setInterval(()=>{checkReminders();if(tab==='inicio'&&$('#sheet').hidden){const y=$('#content-scroll').scrollTop;render();$('#content-scroll').scrollTo(0,y);}},30000);
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
lockInit();render();initPersist();
export {S,working,nextRelevo};
