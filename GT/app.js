import {annualCount,rangeDays,rotate} from './annual.js?v=110';
import {travelConfig,validTravel,fuels,distance,tripCost,fillTotals,towns,stations,refreshQuote,fetchHistory,mergePrices,pricePeriods,rollingLow} from './travel.js?v=112';
const release=Number(new URL(import.meta.url).searchParams.get('v'))||113;
import {titles,preferences,span,check72,shortBreaks,wholeDayOff,restInfo,newRecords} from './home.js?v=94';
import {unseal,hashPIN,checkPIN} from './security.js?v=50';
import {widgetSource,drawPreview} from './widget.js?v=54';
import {servicePanel,late,kind as recordKind} from './service.js?v=113';
import {coverage,HOL_2027,DEFAULT_SHIFTS,DEFAULT_CONFIG,breakdown,monthHours as sumRoster,checkPlanning,daysInMonth,iso,dow,shiftMinutes} from './engine.js?v=89';
import {parseAllPages,fullName,personKey,matchPerson} from './importer.js?v=55';
import {KM,DIETS,payroll,taxAmount,splitIndra,CATS as PCATS,INC,YEARS as PYEARS,MESES as PMES,fmt as eur,tablaConvenio} from './payroll.js?v=89';

const PAYDEF={resp:false,cat:'vig',jornada:100,venc:true,ingreso:'',contrato:'ind',pgMar:'pro',pgJul:'int',pgNav:'int',irpfFix:15,respMode:'hora',cap:true,festCrit:'natural',nightStart:'22:00',nightEnd:'06:00'};
const KEY='gs_v1', MES=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'], DS=['D','L','M','X','J','V','S'];
const CATS=['Cuadrantes y turnos','Gestión del personal','Vacaciones y permisos','Formación','Documentación','Incidencias y seguimiento','Gestiones con la empresa','Gestiones con el cliente','Reuniones','Tareas pendientes','Otros'];
const COLORS=['#ef4444','#f97316','#eab308','#22c55e','#14b8a6','#3b82f6','#8b5cf6','#ec4899','#64748b'];
const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const uid=()=>Math.random().toString(36).slice(2,10), pad=n=>String(n).padStart(2,'0');
const norm=s=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase().replace(/\s+/g,' ').trim();

function usableJob(r){
  if(!r||!/^\d{4}-\d{2}-\d{2}$/.test(r.date)||r.start===r.end)return false;
  const [y,m,d]=r.date.split('-').map(Number);
  return m>=1&&m<=12&&d>=1&&d<=daysInMonth(y,m)&&[r.start,r.end].every(v=>/^([01]\d|2[0-3]):[0-5]\d$/.test(v));
}
function prepareState(o){
  for(const [code,start,end,color] of [['D08','08:00','20:00','#D97706'],['N20','20:00','08:00','#5B21B6']]){
    if(!o.shifts.some(s=>s.code===code||s.kind==='work'&&s.start===start&&s.end===end))
      o.shifts.push({code,start,end,color,kind:'work',name:start+'–'+end});
  }
  o.swaps??=[];o.alarm1??=60;o.alarm2??=0;o.icsTasks??=true;o.zoom??=1;
  const hadRole=typeof o.pay?.resp==='boolean';
  fixPay(o);
  // Las copias anteriores compartían el tipo de cobro entre todas las fichas.
  for(const w of o.workers){
    const settings=w.id===o.me?o.pay:w.payProfile;
    if(!settings)continue;
    if(w.id===o.me&&!hadRole)o.pay.resp=!!w.responsable;
    settings.venc??=o.pay.venc;
    if(typeof settings.resp==='boolean')w.responsable=settings.resp;
  }
  assignLegacyMonths(o);
  if(o.pay.cat==='vigarma'){
    o.pay.cat='vig';
    if(o.me){
      o.pay.duty??={};
      o.pay.duty[o.me]??={from:'2026-01-01',legacy:true};
    }
  }
  o.config={...structuredClone(DEFAULT_CONFIG),...o.config};
  o.config.nightStart=o.pay.nightStart='22:00';
  o.config.nightEnd=o.pay.nightEnd='06:00';
  if(!o.config.hol27){
    o.config.holidays=[...new Set([...(o.config.holidays||[]),...HOL_2027])].sort();
    o.config.hol27=1;
  }
  const sv=o.services.find(s=>s.id===o.service);
  if(sv&&/^Servicio \d*$/.test(sv.name))sv.name='Indra';
  for(const job of o.external||[]){
    if(!usableJob(job))continue;
    job.kind='work';
    job.id||=uid();
    job.name=String(job.name||'Otro servicio');
    job.km=Number(job.km)||0;
    job.plus=Number(job.plus)||0;
  }
  return o;
}
let S=prepareState(load());
let tab='inicio'; const V={sm:new Date().getMonth()+1,y:new Date().getFullYear(),m:new Date().getMonth()+1,f:'all',mode:'mes',date:null,sy:new Date().getFullYear(),sw:null};
function fixPay(o){o.pay=Object.assign({...PAYDEF},o.pay||{});o.payM??={};o.noResp??={};}
function fresh(){return {v:1,services:[{id:'s1',name:'Indra'}],service:'s1',workers:[],shifts:structuredClone(DEFAULT_SHIFTS),config:structuredClone(DEFAULT_CONFIG),plan:{},tasks:[],notes:{},history:[],me:null,pinHash:null,hide:false,cats:[...CATS],pay:{...PAYDEF},payM:{},noResp:{},swaps:[],alarm1:60,alarm2:0,icsTasks:true};}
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
  idbPut('kv',S,'state').then(ok=>{STORE.idb=!!ok;if(ok)storeSnapshot();else if(!STORE.ls)alert('No se han guardado los cambios. Exporta una copia de seguridad antes de cerrar.');});}
async function initPersist(){
  try{localStorage.setItem('gs_probe','1');localStorage.removeItem('gs_probe');STORE.ls=true;}catch(e){STORE.ls=false;}
  const d=await idbGet('kv','state');STORE.idb=d!==undefined?true:!!(await dbp());
  if(d&&d.v===1&&(d.savedAt||0)>(S.savedAt||0)){S=prepareState(Object.assign(fresh(),d));lockInit();render();}
  else if(S.workers.length||S.tasks.length)idbPut('kv',S,'state');
  storeSnapshot();
  try{if(navigator.storage?.persist)await navigator.storage.persist();}catch(e){}
}
const shiftBy=c=>S.shifts.find(s=>s.code===c);
const workers=(all)=>S.workers.filter(w=>w.service===S.service&&(all||!w.archived));
const mkey=(y,m)=>`${y}-${pad(m)}`;
const included=(w,key)=>!w?.excludedMonths?.includes(key);
const monthTeam=key=>workers().filter(w=>included(w,key));
const enrolled=(id,date)=>included(S.workers.find(w=>w.id===id),date.slice(0,7));
function rosterSelection(year,month){
  const team=workers();
  const draft=team.map(w=>new Set(w.excludedMonths||[]));
  const box=$('#sheetbox');
  let dirty=false;
  function show(){
    const key=mkey(year,month);
    sheet(`<h2>Vigilantes por mes</h2>
      <div class="roster-pick"><button class="btn sec" id="roster-prev" aria-label="Mes anterior">‹</button><b>${MES[month-1]} ${year}</b><button class="btn sec" id="roster-next" aria-label="Mes siguiente">›</button></div>
      <p class="muted">Marca quién participa este mes. Al desmarcar, sus turnos se conservan sin contar en el cuadrante ni en la nómina de Indra. Vuelve a marcarlo para recuperarlos.</p>
      <div id="roster-list">${team.map((w,j)=>`<section class="person-period">
        <label><input type="checkbox" data-current="${j}" ${draft[j].has(key)?'':'checked'}> ${esc(wname(w))}</label>
        <details><summary>Elegir meses de ${year}</summary><div class="month-choices">${MES.map((name,i)=>`<label><input type="checkbox" data-member="${j}" data-month="${i+1}" ${draft[j].has(mkey(year,i+1))?'':'checked'}><span>${name.slice(0,3)}</span></label>`).join('')}</div>
        <button class="btn sec sm" data-batch="${j}" data-all="1">Todo el año</button>
        <button class="btn sec sm" data-batch="${j}" data-all="0">Ningún mes</button></details>
        </section>`).join('')}</div>
      <div class="row roster-save"><b class="sp" id="roster-count"></b><button class="btn" id="save-roster">Guardar selección</button></div>`);
    box.allowClose=()=>!dirty||confirm('¿Descartar la selección sin guardar?');
    const count=()=>$('#roster-count').textContent=draft.filter(s=>!s.has(key)).length+' de '+team.length+' VS';
    count();
    function change(j,m,active){
      const k=mkey(year,m);
      if(active)draft[j].delete(k);else draft[j].add(k);
      dirty=true;
      if(m===month)box.querySelector('[data-current="'+j+'"]').checked=active;
      box.querySelector('[data-member="'+j+'"][data-month="'+m+'"]').checked=active;
      count();
    }
    $('#roster-list').onchange=({target:t})=>change(+(t.dataset.current??t.dataset.member),+t.dataset.month||month,t.checked);
    box.querySelectorAll('[data-batch]').forEach(b=>b.onclick=()=>MES.forEach((_,i)=>change(+b.dataset.batch,i+1,b.dataset.all==='1')));
    for(const [id,d] of [['prev',-1],['next',1]])$('#roster-'+id).onclick=()=>{
      const next=new Date(year,month-1+d,1);year=next.getFullYear();month=next.getMonth()+1;show();
    };
    $('#save-roster').onclick=()=>{
      if(dirty){
        const edits=[];
        team.forEach((w,i)=>{
          for(const [month,plan] of Object.entries(S.plan)){
            const active=!draft[i].has(month);
            if(active===included(w,month))continue;
            (plan[w.id]||[]).forEach((code,d)=>{
              if(code)edits.push({wid:w.id,date:month+'-'+pad(d+1),to:active?code:null});
            });
          }
        });
        if(!checkSchedule(edits))return;
        delete S.lastAction;
        saveVersion('Antes de cambiar la plantilla mensual');
        team.forEach((w,i)=>w.excludedMonths=[...draft[i]].sort());
        save();
      }
      Object.assign(V,{y:year,m:month,mode:'mes',date:iso(year,month,1),f:'all'});
      box.allowClose=null;closeSheet();render();
    };
  }
  show();
}
function rosterForView(){
  if(V.mode==='año')return workers().filter(w=>MES.some((_,i)=>included(w,mkey(V.y,i+1))));
  if(V.mode==='semana'){
    const first=mondayOf(V.date);
    return workers().filter(w=>[first,addDays(first,6)].some(d=>included(w,d.slice(0,7))));
  }
  return monthTeam(planningMonth());
}
function cells(y,m,wid){
  if(!enrolled(wid,mkey(y,m)))return Array(daysInMonth(y,m)).fill(null);
  return storedCells(y,m,wid);
}
function storedCells(y,m,wid){const n=daysInMonth(y,m);const a=(S.plan[mkey(y,m)]||{})[wid];return a?a.slice(0,n).concat(Array(Math.max(0,n-a.length)).fill(null)):Array(n).fill(null);}
function setCell(y,m,wid,d,code){
  const k=mkey(y,m),w=S.workers.find(x=>x.id===wid);
  if(w){
    w.reference??={};
    w.reference[k]??={cells:storedCells(y,m,wid),imported:false};
  }
  S.plan[k]??={};S.plan[k][wid]=storedCells(y,m,wid);S.plan[k][wid][d-1]=code||null;}
const codeOn=(wid,date)=>enrolled(wid,date)?S.plan[date.slice(0,7)]?.[wid]?.[Number(date.slice(8,10))-1]??null:null;
const addDays=(date,n)=>{const [y,m,d]=date.split('-').map(Number);const t=new Date(Date.UTC(y,m-1,d+n));return iso(t.getUTCFullYear(),t.getUTCMonth()+1,t.getUTCDate());};
const todayStr=(dt=new Date())=>iso(dt.getFullYear(),dt.getMonth()+1,dt.getDate());
const hm=s=>{const [h,m]=s.split(':').map(Number);return h*60+m;};
// Intervalos de trabajo [inicio,fin) en minutos absolutos desde epoch local (Date.UTC con la hora de pared)
function interval(code,date,s=shiftBy(code)){if(!s||s.kind!=='work')return null;const [y,m,d]=date.split('-').map(Number);const base=Date.UTC(y,m-1,d)/60000+hm(s.start);return [base,base+shiftMinutes(s),s];}
const nowMin=(dt=new Date())=>Date.UTC(dt.getFullYear(),dt.getMonth(),dt.getDate(),dt.getHours(),dt.getMinutes())/60000;
function working(dt=new Date()){
  const t=nowMin(dt),td=todayStr(dt),out=[];
  for(const w of workers()){
    let active;
    for(const date of [addDays(td,-1),td]){
      const iv=interval(codeOn(w.id,date),date);
      if(!iv||t<iv[0]||t>=iv[1])continue;
      active={w,s:iv[2],end:Math.max(iv[1],active?.end||0),date,collision:!!active};
    }
    if(active)out.push(active);
  }
  return out;
}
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
function shiftBadge(code){
  const color=shiftBy(code)?.color;
  return {bg:/^#[0-9a-f]{6}$/i.test(color)?color:'#64748b',ink:shiftInk(color)==='#fff'?'#ffffff':'#071322'};
}
const pill=c=>{const {bg,ink}=shiftBadge(c);return `<span class="pill" style="color:${ink};background:${bg}">${esc(c)}</span>`;};
const tcase=s=>s.toLowerCase().replace(/(^|[\s-])([a-záéíóúüñ])/g,(m,p,c)=>p+c.toUpperCase());
const wname=w=>S.hide?w.name.split(' ').map(p=>p[0]).join('.'):tcase(w.name);
const sname=w=>{if(S.hide)return wname(w);if(/^por determinar/i.test(w.name))return 'Por determinar';return tcase(fullName(w.name));};
const me=()=>S.workers.find(w=>w.id===S.me);

let planner=null, panels=null;
function sheet(html){
  const box=$('#sheetbox');
  const title=html.match(/^\s*<h2>(.*?)<\/h2>/)?.[1];
  if($('#sheet').hidden||!panels)panels={stack:[],opener:document.activeElement};
  else if(panels.title!==title){
    if(box.querySelector('#secret-form,#sv-key,#sv-note,input[type=password]'))panels.stack=[];
    else panels.stack.push({nodes:[...box.childNodes],scroll:box.scrollTop,guard:box.allowClose,title:panels.title,focus:document.activeElement});
  }
  box.allowClose=null;
  box.classList.add('planner-panel');
  box.innerHTML='<button class="sx" data-a="close" aria-label="Cerrar">✕</button>'+html;
  {
    panels.title=title;
    const heading=box.querySelector(':scope > h2');
    const bar=document.createElement('div');
    bar.className='planner-head';
    bar.innerHTML='<button type="button" id="planner-return">‹ Volver</button><strong></strong><button type="button" class="sx" data-a="close" aria-label="Cerrar">Cerrar</button>';
    bar.querySelector('strong').textContent=heading?.textContent||(planner?'Planificación':'Gestión Indra');
    heading?.remove();
    box.firstElementChild.replaceWith(bar);
    bar.firstElementChild.onclick=plannerBack;
    if(!panels.stack.length)bar.lastElementChild.remove();
    bar.querySelector('strong').id='panel-title';
    if(planner)box.querySelectorAll('[data-a="planning"]').forEach(el=>el.remove());
  }
  if(box.querySelector('#gas-entry,#drive-form,#job-form,#tsv,#sv-note,#ws,#ssv')){
    const bar=box.querySelector('.planner-head');
    bar.dataset.editable='yes';
  }
  $('#sheet').hidden=false;
  box.scrollTop=0;
}
const sheetBox=$('#sheetbox');
function markEdited(){
  const bar=sheetBox.querySelector('.planner-head[data-editable]');
  if(bar)bar.dataset.dirty='yes';
}
sheetBox.addEventListener('input',markEdited);
sheetBox.addEventListener('click',e=>{if(e.target.closest('#sv-gallery [data-remove]'))markEdited();});
function canDismiss(){
  return !sheetBox.querySelector('.planner-head[data-dirty]')||confirm('¿Descartar los cambios sin guardar?');
}
function plannerBack(){
  if(!canDismiss())return;
  const box=$('#sheetbox');
  if(!panels?.stack.length)return closeSheet();
  if(box.allowClose&&!box.allowClose())return;
  if($('#review-back'))delete window.__imp;
  const prev=panels.stack.pop();
  panels.title=prev.title;
  box.replaceChildren(...prev.nodes);
  box.allowClose=prev.guard;
  box.scrollTop=prev.scroll;
  if(prev.focus?.matches('button'))prev.focus.focus({preventScroll:true});
}
function closeSheet(){const box=$('#sheetbox');if(box.allowClose&&!box.allowClose())return;planner=null;box.allowClose=null;$('#sheet').hidden=true;
  if(panels?.opener?.matches('button'))panels.opener.focus({preventScroll:true});
  panels=null;
  delete window.__imp;
  if($('#backup-save')||$('#sv-note')||$('#sv-key')||$('#widget-source')||$('#secret-form')||$('#pay-form'))$('#sheetbox').replaceChildren();}
$('#sheet').addEventListener('click',e=>{if(e.target.id==='sheet'&&canDismiss())closeSheet();});

// ---------- vistas ----------
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&$('#lock').hidden&&!e.defaultPrevented&&!$('#sheet').hidden){
    e.preventDefault();
    plannerBack();
  }
});
const positions=new Map();
function navigateTab(dest){
  const area=$('#content-scroll');
  if(!$('#sheet').hidden){
    if(!canDismiss())return;
    closeSheet();
    if(!$('#sheet').hidden)return;
  }
  document.activeElement?.blur();
  if(tab===dest){
    if(tab==='nomina'&&PV.panel!=='summary')showPayroll('summary');
    area.scrollTop=0;return;
  }
  tab=dest;
  if(tab==='nomina'&&!PYEARS.includes(V.y)){
    Object.assign(PV,{y:V.y,m:V.m,auto:false,panel:'summary'});
    render();
  }else if(tab==='nomina'&&PV.auto)currentPay(true);
  else render();
  const saved=positions.get(dest);
  area.scrollTop=saved?.top||0;
  if(saved?.period===V.y+'-'+V.m&&$('.grid'))$('.grid').scrollLeft=saved.left;
}
const payOpen=new Map();
function render(focusToday=false){
  updateBell();
  document.documentElement.dataset.theme=S.appearance||'auto';
  const view=$('#view');
  const page=view.dataset.page;
  const left=page==='cuadrante'&&tab==='cuadrante'?view.querySelector('.grid')?.scrollLeft:null;
  const details=page==='nomina'?new Map([...view.querySelectorAll('details')].map(d=>[d.id||d.dataset.year||d.querySelector('summary')?.textContent,d.open])):null;
  if(details&&view.dataset.payPanel)payOpen.set(view.dataset.payPanel,details);
  const expanded=page==='inicio'?Array.from(view.querySelectorAll('details[id][open]'),el=>el.id):positions.get('inicio')?.expanded||[];
  const opened=tab==='nomina'?payOpen.get(PV.panel):null;
  if(tab==='nomina')view.dataset.payPanel=PV.panel;
  if(page!==tab){
    if(page)positions.set(page,{top:$('#content-scroll').scrollTop,left:$('.grid')?.scrollLeft||0,period:view.dataset.period,expanded,details});
    view.dataset.page=tab;
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)view.animate?.([{opacity:0.65,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:160});
  }
 $('#brand-service').textContent=S.services.find(s=>s.id===S.service)?.name||''; $('#tabs').querySelectorAll('button').forEach(b=>{const active=b.dataset.t===(['stats','archivos','personal'].includes(tab)?'cuadrante':tab);b.classList.toggle('on',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}); try{$('#view').innerHTML=({inicio:vInicio,cuadrante:vCuadrante,personal:vPersonal,stats:statsPage,tareas:vTareas,ajustes:vAjustes,archivos:vArchivos,nomina:vNomina})[tab]();if(tab==='inicio')for(const id of expanded){const d=document.getElementById(id);if(d)d.open=true;}if(opened)view.querySelectorAll('details').forEach((d,j)=>{const key=d.id||d.dataset.year||d.querySelector('summary')?.textContent;if(opened.has(key))d.open=opened.get(key);});}catch(e){console.error(e);$('#view').innerHTML=`<div class="card warn"><b>Algo ha fallado en esta pantalla</b><p class="muted">${esc(String(e&&e.message||e))}</p><button class="btn sm" data-a="pgoinicio">Volver al inicio</button></div>`;}$('main').style.maxWidth=tab==='cuadrante'?'none':'';if(tab==='archivos')loadFiles();if(tab==='cuadrante'){
   const period=V.y+'-'+V.m;
   const same=left!=null&&view.dataset.period===period&&view.dataset.rosterMode===V.mode;
   if(page!=='cuadrante'||view.dataset.period!==period)shareMonth(V.y,V.m);
   view.dataset.rosterMode=V.mode;
   view.dataset.period=period;
   const grid=view.querySelector('.grid');
   if(same&&grid&&focusToday!==true)grid.scrollLeft=left;
   else scrollToday();
 } }
function scrollToday(){const g=document.querySelector('.grid'),th=g&&g.querySelector('th.today');if(g&&th){const nw=g.querySelector('th.n')?.offsetWidth||0;g.scrollLeft=Math.max(0,th.getBoundingClientRect().left-g.getBoundingClientRect().left-g.clientLeft-nw-2*th.getBoundingClientRect().width);}}
async function loadFiles(){const el=$('#filelist');if(!el)return;const fs=((await idbAll('files'))||[]).sort((a,b)=>b.ts-a.ts);if(!$('#filelist'))return;$('#filelist').innerHTML=fs.length?fs.map(f=>`<div class="wl" style="flex-wrap:wrap"><div class="sp" style="flex:1 1 100%;overflow-wrap:anywhere;font-size:14px">${esc(f.name.replace(/^[0-9a-f]{8}-/,""))}<div class="muted">${new Date(f.ts).toLocaleDateString('es-ES')} · ${(f.size/1024).toFixed(0)} KB</div></div><button class="btn sec sm" data-a="fopen" data-id="${f.id}">Abrir</button><button class="btn sec sm" data-a="fshare" data-id="${f.id}">Compartir</button><button class="btn sec sm" data-a="freimp" data-id="${f.id}">Reimportar</button><button class="btn bad sm" data-a="fdel" data-id="${f.id}">✕</button></div>`).join(''):'<p class="muted">Aún no hay PDFs guardados. Se guardan al aplicar una importación.</p>';}

function countdown(target, now=Date.now()){
  const seconds=Math.max(0,Math.ceil((target-now)/1000));
  const days=Math.floor(seconds/86400);
  return (days?days+' d · ':'')+[Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60,seconds%60].map(pad).join(':');
}
function outgoingLabel(entry,personId){
  // La noche anterior puede pertenecer a otro mes o año.
  const dates=[addDays(entry.date,-1),entry.date];
  const outgoing=workers().filter(w=>w.id!==personId && dates.some(date=>{
    const shift=interval(codeOn(w.id,date),date);
    return shift && shift[1]===entry.start;
  }));
  if(!outgoing.length)return 'Relevo sin confirmar';
  const names=new Intl.ListFormat('es').format(outgoing.map(wname));
  const label=outgoing.length===1?'Relevas a':'Terminan a esa hora';
  return `<span>${label}</span> <b>${esc(names)}</b>`;
}
function clockCard(label,entry,personId){
  if(!entry)return `<div class="card clock-card"><b>${uiIcon('clock')}${label}</b><p class="muted">Sin entradas próximas en el cuadrante cargado.</p></div>`;
  const {s,date}=entry;
  const target=new Date(date+'T'+s.start).getTime();
  const day=new Date(target).toLocaleDateString('es-ES',{weekday:'short',day:'numeric',month:'short'});
  return `<button class="card clock-card" data-a="showdate" data-date="${date}">
    <b>${uiIcon('clock')}${label}</b><strong data-countdown="${target}">${countdown(target)}</strong>
    <span>${esc(s.name)} · ${esc(s.code)}</span>
    <small>${day} · ${s.start}–${s.end}</small>
    <span class="outgoing">${outgoingLabel(entry,personId)}</span></button>`;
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
  const metrics=[['total','Horas',' h'],['extra','Horas extra',' h'],['both','Fines de semana completos trabajados',''],['nights','Noches',''],['festive','Horas festivas',' h'],['free','Fines de semana libres','']];
  const gaps=metrics.map(([key,label,unit])=>{
    const values=rows.map(row=>row[key]);
    const low=Math.min(...values),high=Math.max(...values);
    return `<div><span>${label}</span><strong>${n1(high-low)}${unit}</strong><small>${n1(low)} – ${n1(high)}${unit}</small></div>`;
  });
  const comparable=rows.every(r=>r.periods===rows[0].periods);
  return `<h3>Equidad en Indra</h3>
    <p class="muted">Diferencia entre el máximo y el mínimo. Cero indica igualdad. Se cuenta una noche cuando al menos la mitad del turno es nocturna.</p>
    <div class="equity-grid">${gaps.join('')}</div>
    ${comparable?'':'<p class="warn">Hay meses distintos cargados por persona. Compara los meses comunes.</p>'}
    ${rows.some(r=>r.incomplete)?'<p class="muted">Hay casillas sin identificar. Los resultados son parciales.</p>':''}`;
}
function dateShort(date){
  const [y,m,d]=date.split('-');
  return d+'/'+m+'/'+y;
}
const travel=()=>travelConfig(me()?.travel);
const litPrice=n=>n.toFixed(3).replace('.',',')+' €/l';
const amountL=n=>Number(n.toFixed(3)).toLocaleString('es-ES')+' l';
function driveMonth(wid,y,m,now){
 const jobs=cells(y,m,wid).flatMap((c,i)=>{
  const s=shiftBy(c);
  return s?.kind==='work'?[span(iso(y,m,i+1),s,addDays)]:[];
 });
 return distance(jobs,+now,travel().km);
}
function driveBar(wid,y,m,now){
 const km=driveMonth(wid,y,m,now);
 return `<div class="goal-label"><strong>Trayectos · ${n1(km.done)} / ${n1(km.planned)} km</strong><b>${km.pct} %</b></div>
 <progress class="drive-progress" max="100" value="${km.pct}" aria-label="Kilómetros de Indra"></progress>
 <small>Estimación según los turnos de Indra · ${n1(travel().km)} km por trayecto. Ida al empezar, vuelta al terminar.</small>`;
}
const historyKey=c=>c.station+'-'+c.fuel;
const chart={unit:'day',page:0,net:false,selected:null};
const pendingHistory=new Set(),failedHistory=new Map();
function dailyPrices(c){
 const record=c.priceHistory[historyKey(c)],q=c.quote;
 const saved=Array.isArray(record?.points)?record.points:[];
 const quote=q?.id===c.station&&q.fuel===c.fuel&&q.updated>0&&!q.stale
   ?[{date:todayStr(new Date(q.updated)),price:q.price}]:[];
 return mergePrices(saved,quote,todayStr());
}
let fuelSession=0;
function resetFuelSession(){
 fuelSession++;
 pendingHistory.clear();failedHistory.clear();
 fetchingPrice=false;priceProblem='';attemptKey='';lastAttempt=0;
 Object.assign(chart,{page:0,selected:null,net:false});
}
async function requestHistory(force){
 const session=fuelSession;
 const person=me(),c=travel(),key=historyKey(c),now=Date.now();
 if(!person||!c.station||pendingHistory.has(key))return;
 const prev=c.priceHistory[key],age=now-(prev?.checked||0);
 if(!force&&((age>=0&&age<6*3600000&&todayStr(new Date(prev.checked))===todayStr())||now-failedHistory.get(key)<300000))return;
 pendingHistory.add(key);failedHistory.delete(key);refreshFuel();
 try{
  const result=await fetchHistory(c.station,c.fuel);
  if(session!==fuelSession||person!==me()||historyKey(travel())!==key)return;
  const current=travel(),saved=dailyPrices(current);
  const points=result.stale?mergePrices(result.points,saved,todayStr()):mergePrices(saved,result.points,todayStr());
  if(!points.length)throw Error('Sin fechas válidas');
  const prices={...current.priceHistory,[key]:{checked:now,points,stale:result.stale}};
  person.travel={...current,priceHistory:prices};save();
 }catch{if(session===fuelSession)failedHistory.set(key,now);}
 finally{if(session===fuelSession){pendingHistory.delete(key);refreshFuel();}}
}
function fuelTrend(c){
 const key=historyKey(c),points=dailyPrices(c);
 const note=pendingHistory.has(key)?'Consultando histórico…':failedHistory.has(key)?'No se pudo actualizar el histórico. Se muestran solo datos disponibles.':
  c.priceHistory[key]?.stale?'Histórico pendiente de actualización.':'';
 if(!points.length)return `<small role="status">${note||'Aún no hay precios publicados para la gráfica.'}</small>`;
 if(chart.key!==key||chart.person!==S.me)Object.assign(chart,{key,person:S.me,page:0,selected:null});
 const {unit,net}=chart;
 const rows=pricePeriods(points,todayStr(),unit,chart.page,net?c.discount:0);
 const filled=rows.filter(r=>r.days),first=filled[0],last=filled.at(-1);
 const selected=filled.find(r=>r.from===chart.selected)||last;
 const fmt=d=>dateShort(d).slice(0,5);
 const label=r=>unit==='month'?MES[+r.from.slice(5,7)-1]+' '+r.from.slice(0,4):unit==='week'?fmt(r.from)+' – '+fmt(r.to>todayStr()?todayStr():r.to):dateShort(r.from);
 const axis=r=>unit==='month'?label(r).slice(0,3):fmt(r.from);
 const price=n=>n.toFixed(3).replace('.',',');
 const delta=filled.length>1?Math.round((last.price-first.price)*1000)/1000:null;
 const values=filled.map(r=>r.price),hi=Math.max(...values),lo=Math.min(...values);
 const pad=Math.max(.002,(hi-lo)*.12),max=hi+pad,min=Math.max(0,lo-pad);
 const x=i=>48+252*(i+.5)/rows.length,y=v=>12+100*(max-v)/(max-min);
 const svg=filled.length?`<div class="price-plot">
 <svg viewBox="0 0 320 144" aria-hidden="true">
 ${[max,(min+max)/2,min].map(v=>`<text x="0" y="${y(v)+4}">${price(v)}</text><path d="M46 ${y(v)}H306" class="price-grid"/>`).join('')}
 ${rows.map((r,i)=>[0,Math.round((rows.length-1)/3),Math.round(2*(rows.length-1)/3),rows.length-1].includes(i)?`<text text-anchor="middle" x="${x(i)}" y="136">${axis(r)}</text>`:'').join('')}
 <path class="price-line" d="${rows.map((r,i)=>r.days?(rows[i-1]?.days?'L':'M')+x(i)+' '+y(r.price):'').join(' ')}"/>
 ${rows.map((r,i)=>r.days?`<circle cx="${x(i)}" cy="${y(r.price)}" r="${r===selected?5.5:3.4}" class="${r===selected?'price-active':''}"/>`:'').join('')}
 </svg>
 <div class="price-targets">${rows.map(r=>`<button data-a="price-point" data-value="${r.from}" aria-label="${label(r)} · ${r.days?litPrice(r.price):'Sin precio'}" aria-pressed="${r===selected}" ${r.days?'':'disabled'}></button>`).join('')}</div>
 </div>`:'';
 return `<section class="price-trend" aria-label="Evolución del precio">
 <div class="price-head"><strong>Evolución · €/l</strong><button data-a="price-net" aria-pressed="${net}">${net?'✓ ':''}Waylet</button></div>
 <div class="job-tabs price-views">${[['day','Días'],['week','Semanas'],['month','Meses']].map(([id,name])=>`<button data-a="price-unit" data-value="${id}" aria-pressed="${unit===id}">${name}</button>`).join('')}</div>
 <div class="price-dates"><button aria-label="Ver fechas anteriores" data-a="price-page" data-value="1" ${points[0].date<rows[0].from?'':'disabled'}>‹</button>
 <span>${dateShort(rows[0].from)} – ${dateShort(chart.page?rows.at(-1).to:todayStr())}</span>
 <button aria-label="Ver fechas posteriores" data-a="price-page" data-value="-1" ${chart.page?'':'disabled'}>›</button></div>
 ${svg}
 ${selected?`<div class="price-head" aria-live="polite"><span>${label(selected)}${unit==='day'?'':' · '+selected.days+' d'}</span><b>${litPrice(selected.price)}</b></div>`:'<small>Sin precios en este intervalo.</small>'}
 ${delta===null?'':`<div class="price-head"><span>Variación</span><b class="${delta>0?'taxed':delta<0?'earned':''}">${delta>0?'+':''}${litPrice(delta)} · ${first.price?((delta/first.price)*100).toFixed(2).replace('.',',')+' %':'—'}</b></div>
 <small>Del primer al último dato · ${axis(first)} – ${axis(last)}</small>`}
 <small>${net?'Estimación con el descuento actual de '+litPrice(c.discount):'Precio de surtidor'}. ${unit==='day'?'Toca un punto para ver el precio.':'Media de los días con precio. Toca un punto para ver el detalle.'}</small>
 ${note?`<small role="status">${note}</small>`:''}
 <small><a href="https://preciosgasolina.es/" target="_blank" rel="noopener noreferrer">Gasolina hoy</a> · MITECO · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a></small>
 </section>`;
}
let fetchingPrice=false,priceProblem='',lastAttempt=0,attemptKey='';
function fuelAdvice(c,net){
 const key=historyKey(c),record=c.priceHistory[key],today=todayStr();
 if(!c.station||!record||record.stale||pendingHistory.has(key)||failedHistory.has(key)||
    (attemptKey===key&&(fetchingPrice||priceProblem))||c.quote.updated>Date.now())return '';
 const low=rollingLow(dailyPrices(c),today);
 if(!low)return '';
 return `<aside class="fuel-advice" role="status">${uiIcon('pump')}<div>
   <strong>Buen momento para repostar</strong>
   <span>${low.tied?'Hoy iguala el mínimo':'Nuevo mínimo'} registrado en los últimos ${low.period} días</span>
   ${low.count<low.period?`<span>Precios disponibles en ${low.count} de ${low.period} días</span>`:''}
   ${c.discount?`<b>Con Waylet · ${litPrice(net)}</b>`:''}
 </div></aside>`;
}
function fuelCard(){
 const c=travel(),q=c.quote;
 const valid=q?.id===c.station&&q.fuel===c.fuel&&Number.isFinite(q.price)&&q.price>0;
 const source=valid&&q.updated?new Date(q.updated):null;
 const fresh=source&&todayStr(source)===todayStr()&&!q.stale;
 const month=V.summaryMonth||todayStr().slice(0,7),[y,m]=month.split('-').map(Number);
 const km=driveMonth(S.me,y,m,new Date());
 const cost=tripCost(2*c.km,c.consumption,valid?q.price:0,c.discount);
 const total=fillTotals(c.logs.filter(x=>x.date.startsWith(month)));
 return `<section class="card fuel-card" id="fuel-card"><div class="ct">${uiIcon('pump')}<b>Combustible · ${fuels[c.fuel]}</b></div>
 ${c.station?`<p>${esc(c.label)}</p>`:'<p>Selecciona tu Repsol para calcular el coste de ir y volver del trabajo.</p>'}
 ${valid?`<div class="fuel-pair"><div><small>Surtidor</small><b>${litPrice(q.price)}</b></div><div><small>Waylet · −${litPrice(c.discount)}</small><b class="earned">${litPrice(cost.net)}</b></div></div>
 <small class="${fresh?'':'warn'}">${fresh?'Precio de hoy':'Último dato · Sin confirmar hoy'} · ${source?source.toLocaleString('es-ES',{dateStyle:'short',timeStyle:'short'}):'Sin fecha'}</small>
 ${fresh?fuelAdvice(c,cost.net):''}
 <div class="pay-row"><span>Ida y vuelta · ${n1(2*c.km)} km</span><b>${eur(cost.cost)}</b></div>
 <small>${amountL(cost.litres)} · ${n1(c.consumption)} l/100 km · Sin descuento ${eur(cost.normal)}</small>
 <div class="pay-row"><span>${MES[m-1]} · ${n1(km.done)} km</span><b>${eur(tripCost(km.done,c.consumption,q.price,c.discount).cost)}</b></div>
 <small>Estimado al último precio con descuento. <a href="${q.official?'https://geoportalgasolineras.es/':'https://preciosgasolina.es/'}" target="_blank" rel="noopener noreferrer">${esc(q.attribution||'Gasolina hoy · MITECO')}</a></small>`:''}
 ${total.litres?`<div class="pay-row"><span>Repostado · ${amountL(total.litres)}</span><b>${eur(total.paid)}</b></div>`:''}
 ${c.station?fuelTrend(c):''}
 <small role="status">${fetchingPrice?'Consultando precio…':esc(priceProblem)}</small>
 <div class="row"><button class="btn sec sm sp" data-a="fuel-settings">${c.station?'Waylet, estación y coche':'Elegir estación'}</button>
 ${c.station?'<button class="btn sec sm" data-a="fuel-update">Actualizar</button>':''}</div>
 <button class="btn sm" data-a="fuel-log">Repostajes · ${MES[m-1]} ${y}</button></section>`;
}
function refreshFuel(){
 const el=$('#fuel-card');if(el&&me())el.outerHTML=fuelCard();
}
async function requestFuel(force=false){
 const person=me(),c=travel(),now=Date.now();
 if(!person||!c.station)return;
 requestHistory(force);
 const session=fuelSession,key=historyKey(c),age=now-(c.quote?.checked||0);
 if((fetchingPrice&&attemptKey===key)||(!force&&((attemptKey===key&&now-lastAttempt<300000)||(age>=0&&age<1800000))))return;
 attemptKey=key;
 fetchingPrice=true;lastAttempt=now;priceProblem='';refreshFuel();
 try{
  const result=await refreshQuote(c.station,c.fuel,c.municipality);
  if(session===fuelSession&&person===me()&&travel().station===c.station&&travel().fuel===c.fuel){
   if(!c.quote||result.updated>=c.quote.updated){
     const current=travel(),record=current.priceHistory[key];
     const points=dailyPrices({...current,quote:result});
     person.travel={...current,quote:result,priceHistory:{...current.priceHistory,[key]:{...record,points}}};
     save();
   }
   else priceProblem='El dato recibido es anterior. Se conserva la última lectura.';
  }
 }catch{if(session===fuelSession&&attemptKey===key)priceProblem='Sin conexión con la fuente o sin precio publicado. Puedes reintentar o registrar el ticket.';}
 finally{if(session===fuelSession&&attemptKey===key){fetchingPrice=false;refreshFuel();}}
}
function wayletField(value){
 const amount=value.toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:3});
 return `<label>Tu descuento Waylet (€/l)<input type="text" inputmode="decimal" name="discount" required maxlength="6" value="${amount}"></label>
 <small>Ejemplo · 0,20 para 20 céntimos por litro. Si no usas Waylet, deja 0. No cambia los repostajes guardados.</small>`;
}
function wayletAmount(input){
 const text=input.value.trim().replace(',','.');
 const ok=/^(?:\d+(?:\.\d{1,3})?|\.\d{1,3})$/.test(text)&&Number(text)<=5;
 input.setCustomValidity(ok?'':'Escribe entre 0 y 5 €/l, con hasta tres decimales.');
 return ok?Number(text):null;
}
function fuelSettings(){
 if(!me())return alert('Elige tu ficha en Ajustes.');
 const c=travel(),person=me();
 sheet(`<h2>Waylet, estación y coche</h2><form id="drive-form">
 <label>Carburante<select name="fuel">${Object.entries(fuels).map(([v,l])=>`<option value="${v}" ${v===c.fuel?'selected':''}>${l}</option>`).join('')}</select></label>
 <label>Municipio<input id="town-query" placeholder="Ej. Ferrol" maxlength="70"></label>
 <button type="button" class="btn sec" id="town-search">Buscar municipio</button><div id="town-list"></div>
 <label>Estación Repsol<select name="station"><option value="">Sin estación</option>${c.station?`<option selected value="${c.station}">${esc(c.label)}</option>`:''}</select></label>
 <small id="station-status" role="status">Consulta en Gasolina hoy y el MITECO. Se envían las búsquedas y el identificador de estación. El cuadrante y los repostajes se guardan en este dispositivo.</small>
 ${wayletField(c.discount)}
 <label>Kilómetros de ida a Indra<input type="number" step=".01" min="0" max="2000" required name="km" value="${c.km}"></label>
 <label>Consumo medio (l/100 km)<input type="number" step=".01" min="0" max="100" required name="consumption" value="${c.consumption}"></label>
 <p class="muted">La distancia se aplica a todos los meses. No añade locomoción a la nómina.</p>
 <button class="btn">Guardar</button></form>`);
 const form=$('#drive-form'),list=$('#town-list'),message=$('#station-status'),pick=form.elements.station;
 form.elements.discount.oninput=()=>wayletAmount(form.elements.discount);
 let query=0,choosing=false;
 const submit=form.querySelector('button:not([type])');
 function clearStations(){
  choosing=true;
  pick.replaceChildren(new Option('Selecciona una estación',''));
  submit.disabled=true;
 }
 pick.onchange=()=>{submit.disabled=choosing&&!pick.value;};
 const error=()=>message.textContent='No se pudo consultar la lista. Reintenta más tarde.';
 async function load(code){
  const n=++query;
  clearStations();
  if(!code){message.textContent='Selecciona tu municipio.';return;}
  message.textContent='Buscando estaciones…';
  try{
   const opts=await stations(code,form.elements.fuel.value);
   if(n!==query)return;
   for(const x of opts)pick.add(new Option('Repsol · '+x.municipality.name+' · '+x.address,x.id));
   message.textContent=opts.length?'Elige la dirección exacta.':'Sin Repsol con este carburante en el municipio.';
  }catch{if(n===query)error();}
 }
 form.elements.fuel.onchange=()=>{if(list.firstElementChild?.value)load(list.firstElementChild.value);};
 $('#town-search').onclick=async()=>{
  const text=$('#town-query').value.trim();if(text.length<2){message.textContent='Escribe el municipio.';return;}
  const n=++query;clearStations();message.textContent='Buscando…';list.replaceChildren();
  try{
   const results=await towns(text);if(n!==query)return;
   if(!results.length){message.textContent='Sin resultados. Revisa el municipio.';return;}
   const townsMenu=document.createElement('select');townsMenu.setAttribute('aria-label','Municipios');
   townsMenu.add(new Option('Elige municipio',''));
   for(const x of results)townsMenu.add(new Option(x.name+' · '+x.detail,x.code));
   list.append(townsMenu);townsMenu.onchange=()=>load(townsMenu.value);
   message.textContent='Selecciona tu municipio.';
  }catch{if(n===query)error();}
 };
 $('#town-query').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('#town-search').click();}};
 form.onsubmit=e=>{
  e.preventDefault();if(person!==me())return;
  const data=Object.fromEntries(new FormData(form));
  const discount=wayletAmount(form.elements.discount);
  if(discount===null)return form.reportValidity();
  if(choosing&&(!+data.station||!list.firstElementChild?.value))return alert('Elige la estación antes de guardar.');
  person.travel={...travel(),km:+data.km,discount,consumption:+data.consumption,fuel:data.fuel,station:+data.station,municipality:+data.station?(list.firstElementChild?.value||c.municipality):'',label:+data.station?pick.selectedOptions[0].text:''};
  if(c.station!==+data.station||c.fuel!==data.fuel){delete person.travel.quote;resetFuelSession();}
  priceProblem='';save();closeSheet();render();requestFuel(true);
 };
}
function fuelLog(period=V.summaryMonth||todayStr().slice(0,7),edit=''){
 const person=me();if(!person)return;
 const c=travel(),logs=c.logs.filter(r=>r.date.startsWith(period)).sort((a,b)=>b.date.localeCompare(a.date));
 const old=logs.find(r=>r.id===edit),sum=fillTotals(logs);
 const [y,m]=period.split('-').map(Number);
 const suggested=c.quote?.updated&&todayStr(new Date(c.quote.updated))===todayStr()&&!c.quote.stale&&todayStr().startsWith(period)?c.quote.price:'';
 sheet(`<h2>Repostajes</h2><div class="roster-pick"><button class="btn sec" id="gas-prev">‹</button><b>${MES[m-1]} ${y}</b><button class="btn sec" id="gas-next">›</button></div>
 <section class="goal-box"><strong>${amountL(sum.litres)} · ${eur(sum.paid)}</strong><small>Descuento total · ${eur(sum.saved)}</small></section>
 <form id="gas-entry"><label>Fecha<input type="date" name="date" required max="${todayStr()}" value="${old?.date||(todayStr().startsWith(period)?todayStr():period+'-01')}"></label>
 <div class="job-pair"><label>Litros<input type="number" name="litres" step=".001" min=".001" max="1000" required value="${old?.litres??''}"></label>
 <label>Surtidor (€/l)<input type="number" step=".001" min=".001" max="10" name="price" required value="${old?.price??suggested}"></label></div>
 <label>Descuento (€/l)<input type="number" step=".001" min="0" max="10" required name="discount" value="${old?.discount??c.discount}"></label>
 <label>Estación<input name="label" maxlength="150" value="${esc(old?.label??c.label)}"></label>
 <output id="gas-total"></output><button class="btn">${old?'Guardar cambios':'Añadir repostaje'}</button>
 ${old?'<button type="button" id="gas-delete" class="btn bad">Eliminar repostaje</button>':''}</form>
 ${logs.map(r=>`<button class="home-line" data-gas="${esc(r.id)}"><span>${dateShort(r.date)} · ${amountL(r.litres)}<small>${esc(r.label)} · ${litPrice(r.price)} − ${litPrice(r.discount)}</small></span><b>${eur(r.litres*(r.price-r.discount))} ›</b></button>`).join('')}`);
 const form=$('#gas-entry');
 const read=()=>{const r=Object.fromEntries(new FormData(form));return {...r,litres:+r.litres,price:+r.price,discount:+r.discount,id:old?.id||uid()};};
 form.oninput=()=>{const r=read();$('#gas-total').textContent=r.price?'Importe final · '+eur(r.litres*(r.price-r.discount)):'';};form.oninput();
 const finish=(list,key)=>{if(me()!==person)return;person.travel={...travel(),logs:list};save();render();fuelLog(key);};
 form.onsubmit=e=>{
  e.preventDefault();const row=read();
  if(!validTravel({logs:[row]}))return alert('Revisa el importe y el descuento.');
  finish([...c.logs.filter(r=>r.id!==row.id),row],row.date.slice(0,7));
 };
 if(old)$('#gas-delete').onclick=()=>{if(confirm('¿Eliminar este repostaje?'))finish(c.logs.filter(r=>r.id!==edit),period);};
 for(const b of document.querySelectorAll('[data-gas]'))b.onclick=()=>canDismiss()&&fuelLog(period,b.dataset.gas);
 $('#gas-prev').onclick=()=>canDismiss()&&fuelLog(mkey(...prevYM(y,m)));
 $('#gas-next').onclick=()=>canDismiss()&&fuelLog(mkey(m===12?y+1:y,m%12+1));
}

const ANNUAL_GOAL=1782;
const annualLabel=ANNUAL_GOAL.toLocaleString('es-ES',{useGrouping:'always'})+' h';
function monthSplit(hours,threshold,other=0){
  const indra=r1(hours),external=r1(other),regular=Math.min(indra,threshold);
  const overtime=r1(indra-regular);
  return {indra,regular,overtime,external,total:r1(indra+external),extra:r1(overtime+external)};
}
function hoursBar(data,max=data.total){
  const segment=(key)=>`<i class="hours-${key}" style="width:${100*data[key]/(max||1)}%"></i>`;
  return `<span class="hours-track" aria-hidden="true">${['regular','overtime','external'].map(segment).join('')}</span>`;
}
function hoursKey(data){
  return `<div class="hours-key">${[['regular','Ordinarias'],['overtime','Extras Indra'],['external','Otros serv.']].map(([key,label])=>
    `<span class="hours-${key}"><small>${label}</small><b>${n1(data[key])} h</b></span>`).join('')}</div>`;
}
// Los turnos computan en su fecha de inicio. Un descanso completo exige el día libre de medianoche a medianoche.
function restCalendar(id){
  const outside=new Set(),endsNextDay=new Set();
  const overnight=s=>s&&s.end<s.start&&s.end!=='00:00';
  for(const job of S.external||[]){
    if(job.owner!==id||!usableJob(job))continue;
    outside.add(job.date);
    if(overnight(job))endsNextDay.add(addDays(job.date,1));
  }
  return date=>{
    const code=codeOn(id,date),kind=shiftBy(code)?.kind;
    if(outside.has(date)||kind==='work')return 'work';
    if(kind!=='off'&&code!=='V')return '';
    const prior=shiftBy(codeOn(id,addDays(date,-1)));
    if(endsNextDay.has(date)||prior?.kind==='work'&&overnight(prior))return '';
    return 'free';
  };
}
function personalMonth(wid,now){
  const current=todayStr(now).slice(0,7),period=V.summaryMonth||current;
  const [y,m]=period.split('-').map(Number),today=todayStr(now);
  const external=outsideMonth(y,m,wid),valid=external.filter(x=>!x.conflict);
  const rest=restCalendar(wid);
  const table=cells(y,m,wid),cfg={...S.config,nightStart:S.pay.nightStart,nightEnd:S.pay.nightEnd};
  const adjustment=enrolled(wid,period)?+adjustmentsFor(period,wid).extraH||0:0;
  const threshold=targetFor(y,m,wid);
  const sites=new Map();
  for(const x of valid)if(!sites.has(norm(x.name)))sites.set(norm(x.name),x.name);
  function count(full){
    const data={indra:0,external:0,night:0,fin:0,off:0,vac:0,turns:0,bySite:new Map()};
    const dates=new Set();
    function add(s,date,site){
      const start=new Date(date+'T'+s.start);
      const finish=new Date(date+'T'+s.end);
      if(finish<=start)finish.setDate(finish.getDate()+1);
      if(!full&&finish>now)return;
      const b=breakdown(s,date,cfg),hours=b.total/60;
      if(site!=null){
        data.external+=hours;
        data.bySite.set(site,(data.bySite.get(site)||0)+hours);
      }else data.indra+=hours;
      data.night+=b.night/60;
      data.fin+=(S.pay.festCrit==='natural'?b.festiveNat:b.festive)/60;
      data.turns++;dates.add(date);
    }
    table.forEach((code,i)=>{
      const date=iso(y,m,i+1),s=shiftBy(code);
      if(s?.kind==='work'&&s.start&&s.end)add(s,date);
      else if(full||date<=today){
        if(code==='V')data.vac++;
        else if(s?.kind==='off'&&rest(date)==='free')data.off++;
      }
    });
    for(const x of valid)add(x,x.date,norm(x.name));
    data.days=dates.size;
    return {...data,...monthSplit(data.indra,threshold,data.external)};
  }
  const done=count(false),all=count(true);
  const completed=done.indra;
  const amount=(n,unit)=>n1(n)+(unit===' días'&&n===1?' día':unit);
  const line=(label,a,b,unit=' h',cls='')=>`<div class="summary-line ${cls}"><span>${esc(label)}</span><b>${amount(a,unit)}</b><b>${amount(b,unit)}</b></div>`;
  const metric=(label,k,unit,cls)=>line(label,done[k],all[k],unit,cls);
  return `<section class="card personal-month" aria-label="Mi resumen mensual">
    <div class="ct">${uiIcon('stats')}<b>Mi resumen mensual</b></div>
    <div class="roster-pick"><button class="btn sec" data-a="summary-period" data-d="-1" aria-label="Mes anterior">‹</button>
    <strong>${MES[m-1]} ${y}</strong><button class="btn sec" data-a="summary-period" data-d="1" aria-label="Mes siguiente">›</button></div>
    <div class="goal-box">
      <div class="hours-head"><span>Total del cuadrante</span><strong>${n1(all.total)} h</strong></div>
      ${hoursBar(all)}${hoursKey(all)}
      <div class="hours-foot"><span>Indra · ${n1(all.indra)} h</span><b>Cómputo · ${n1(threshold)} h</b></div>
      <div class="hours-foot"><span>${all.indra<threshold?n1(threshold-all.indra)+' h para el cómputo':'Cómputo cubierto'}</span><b class="hours-extra">Extras totales · ${n1(all.extra)} h</b></div>
      <div class="goal-label hours-done"><strong>Realizadas en Indra · ${n1(completed)} h</strong><b>${all.indra?Math.floor(completed*100/all.indra):0} %</b></div>
      <progress aria-label="Horas realizadas de Indra" value="${completed}" max="${all.indra||1}"></progress>
      ${driveBar(wid,y,m,now)}
      <button class="goal-link" data-a="annual-hours" data-year="${y}">Objetivo anual · ${annualLabel} ›</button>
    </div>
    <div class="summary-line summary-head"><span>Concepto</span><span>Hasta hoy</span><span>Mes entero</span></div>
    ${metric('Horas totales','total',' h','sum-total')}
    ${metric('Indra','indra')}
    ${metric('Otros servicios','external')}
    ${[...sites].map(([key,name])=>line(name,done.bySite.get(key)||0,all.bySite.get(key)||0,' h','sum-site')).join('')}
    ${metric('Extras Indra','overtime',' h','sum-indra-extra')}
    ${metric('Extras totales','extra',' h','sum-extra')}
    ${metric('Nocturnas','night')}
    ${metric('Festivas y fin de semana','fin')}
    ${metric('Turnos','turns','')}
    ${metric('Días trabajados','days','')}
    ${metric('Libres completos','off',' días')}
    ${metric('Vacaciones','vac',' días')}
    ${external.length>valid.length?'<p class="warn">Hay turnos externos solapados. No se incluyen en el cálculo.</p>':''}
    ${!table.some(Boolean)?'<p class="muted">Sin cuadrante de Indra para este mes.</p>':''}
    ${adjustment?`<p class="muted">Ajuste de nómina · ${n1(adjustment)} h adicionales fuera del cuadrante.</p>`:''}
    <p class="muted">Hasta hoy incluye turnos terminados. Las extras ya están dentro del total e incluyen todos los turnos de otros servicios.</p>
    <div class="row">${period!==current?'<button class="btn sec sm" data-a="summary-period" data-d="0">Mes actual</button>':''}
    <button class="btn sec sm" data-a="show-jobs" data-date="${period}">Otros servicios ›</button></div></section>`;
}
function substituteOptions(owner,date){
  const [y,m]=date.split('-').map(Number);
  const code=codeOn(owner,date),shift=shiftBy(code);
  if(shift?.kind!=='work'||!shift.start||!shift.end)return [];
  const start=new Date(date+'T'+shift.start);
  const end=new Date((shift.end<=shift.start?addDays(date,1):date)+'T'+shift.end);
  return monthTeam(date.slice(0,7)).filter(w=>w.id!==owner&&!/^por determinar/i.test(w.name)).map(w=>{
    const at=i=>shiftBy(codeOn(w.id,addDays(date,i)));
    const existing=at(0);
    const external=(S.external||[]).filter(job=>job.owner===w.id&&usableJob(job));
    const onDuty=new Set(external.map(job=>job.date));
    const otherHours=outsideMonth(y,m,w.id).reduce((sum,job)=>sum+(job.conflict?0:job.hours),0);
    const total=monthHours(cells(y,m,w.id),y,m,S.shifts,S.config).total+otherHours;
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
      if(hours<restLimit())reasons.push(hours<0?'Solapamiento':'Descanso inferior a '+restLimit()+' h');
    }
    for(const job of external){
      const extStart=new Date(job.date+'T'+job.start);
      const extEnd=new Date((job.end<=job.start?addDays(job.date,1):job.date)+'T'+job.end);
      if(extStart<end && start<extEnd)reasons.push('Solapamiento con otro servicio');
      else if(job.date===date)reasons.push('Ya trabaja en otro servicio ese día');
      else if(Math.max(start-extEnd,extStart-end)<restLimit()*3600000)
        reasons.push('Descanso insuficiente con otro servicio');
    }
    for(const direction of [-1,1]){
      for(let i=1;i<=7;i++){
        if(at(i*direction)?.kind!=='work'&&!onDuty.has(addDays(date,i*direction)))break;
        consecutive++;
      }
    }
    if(consecutive>7)reasons.push('Superaría 7 días seguidos');
    return {w,total,projected,rests,reasons:[...new Set(reasons)],consecutive};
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
    result.innerHTML=`<p class="muted">Por menor carga mensual prevista en Indra y otros servicios. Se requiere día libre, ${restLimit()} h de descanso y un máximo de 7 días seguidos. Confirma la disponibilidad con la persona.</p>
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


function monthHours(codes,y,m,shifts,cfg){
  const totals=sumRoster(codes,y,m,shifts,cfg);
  if(S.pay.festCrit==='natural'){
    const by=new Map(shifts.map(s=>[s.code,s]));
    totals.festive=codes.reduce((minutes,code,j)=>minutes+(code?breakdown(by.get(code),iso(y,m,j+1),cfg).festiveNat:0),0)/60;
  }
  return totals;
}
// La configuración activa sigue en pay para que las copias anteriores conserven sus valores.
const personalFields=['venc','jornada','ingreso','irpfFix','resp','respMode','cat','contrato','pgMar','pgJul','pgNav'];
function paySettings(source){
  return Object.fromEntries(personalFields.map(k=>[k,source[k]??PAYDEF[k]]));
}
function setResponsible(person,value){
  if(!person)return;
  person.responsable=!!value;
  if(person.id===S.me)S.pay.resp=!!value;
  else if(person.payProfile)person.payProfile.resp=!!value;
}
function selectProfile(id){
  const previous=me(),next=S.workers.find(w=>w.id===id);
  if((id&&!next)||S.me===id)return;
  if(previous){
    previous.payProfile=paySettings(S.pay);
    previous.responsable=previous.payProfile.resp;
  }
  if(previous||next?.payProfile||S.workers.some(w=>w.payProfile)){
    const settings=next?.payProfile||{resp:!!next?.responsable};
    Object.assign(S.pay,paySettings(settings));
  }
  if(next){
    if(!previous&&!next.payProfile)S.pay.resp=!!next.responsable;
    next.responsable=!!S.pay.resp;
    delete next.payProfile;
  }
  S.me=id;resetFuelSession();
  assignLegacyMonths(S);
  Object.assign(V,{f:'all',sw:id,calendarWorker:'',xw:'all',futureOpen:false});
  weekOffset=0;PV.panel='summary';delete PV.summaryTop;payOpen.clear();
}
function targetFor(y,m,id){
  const pct=id===S.me&&id?S.pay.jornada:S.workers.find(w=>w.id===id)?.payProfile?.jornada;
  const f=Math.min(100,Math.max(1,pct||100))/100;
  return r1(compFor(y,m)*f);
}
function statsRows(year,month,team,elapsed=false){
  const today=todayStr();
  const months=month?[month]:Array.from({length:12},(_,i)=>i+1);
  return team.map(w=>{
    const rest=restCalendar(w.id);
    const row={w,worked:0,off:0,fullOff:0,months:[],weekWork:0,weekOff:0,total:0,extra:0,nights:0,nightHours:0,festive:0,free:0,both:0,split:0,missing:0,vac:0,used:0,known:0,periods:"",incomplete:false};
    for(const m of months){
      const monthCodes=cells(year,m,w.id);
      if(elapsed&&mkey(year,m)>today.slice(0,7))continue;
      const codes=elapsed&&mkey(year,m)===today.slice(0,7)?monthCodes.slice(0,+today.slice(-2)):monthCodes;
      if(!codes.some(Boolean))continue;
      row.known++;
      row.periods+=m+',';
      if(codes.some(code=>!shiftBy(code)))row.incomplete=true;
      const hours=monthHours(codes,year,m,S.shifts,S.config);
      const target=targetFor(year,m,w.id),split=monthSplit(hours.total,target);
      row.months.push({m,codes,target,...split});
      row.total=r1(row.total+split.indra);
      row.extra=r1(row.extra+split.overtime);
      row.nightHours+=hours.night;
      row.festive+=hours.festive;
      codes.forEach((code,i)=>{
        const date=iso(year,m,i+1);
        const shift=shiftBy(code);
        const weekend=[0,6].includes(dow(year,m,i+1));
        if(shift?.kind==='work'){row.worked++;if(weekend)row.weekWork++;}
        else if(shift?.kind==='off'){row.off++;if(rest(date)==='free')row.fullOff++;if(weekend)row.weekOff++;}
        if(code==='V'){
          row.vac++;
          if(date<=todayStr())row.used++;
        }
        if(shift?.kind==='work'&&breakdown(shift,date,S.config).night>=shiftMinutes(shift)/2&&shiftMinutes(shift)>0)row.nights++;
        if(dow(year,m,i+1)!==6)return;
        if(elapsed&&addDays(date,1)>today)return;
        const sunday=shiftBy(codeOn(w.id,addDays(date,1)));
        if(!shift||!sunday){row.missing++;row.incomplete=true;return;}
        const worked=Number(shift.kind==='work')+Number(sunday.kind==='work');
        if(worked===2)row.both++;
        else if(worked===1)row.split++;
        else if(shift.kind==='off'&&sunday.kind==='off')row.free++;
        else row.missing++;
      });
    }
    return row;
  }).filter(r=>r.known);
}
function compareTeam(year,month,rows){
  const avg=rows.reduce((sum,r)=>sum+r.total,0)/rows.length;
  const max=Math.max(1,...rows.map(r=>r.total));
  const days=[[1,1,'Año Nuevo'],[1,6,'Reyes'],[12,24,'Nochebuena'],[12,25,'Navidad'],[12,31,'Nochevieja']].filter(([m])=>!month||month===m);
  const head=['Persona','Total h','Ordinarias','Extra','Noches','H noct.','H fest.','Finde libre','Trabajado','Parcial','Sin clasificar','Días trabajados','Descansos','Días trabajados en fin de semana','Días libres en fin de semana','Vac. hasta hoy','Vac. previstas'];
  return `<h2>Comparativa de Indra</h2><div class="card compare">
    <p class="muted">Media de ${n1(avg)} h por persona · ${month?MES[month-1]:'Año '+year}</p>
    ${rows.map(r=>`<div class="balance"><div class="row"><strong class="sp">${esc(wname(r.w))}</strong><span>${n1(r.total)} h</span><small>${r.total>avg?'+':''}${n1(r.total-avg)} h</small></div>
    <div class="bar"><i style="width:${r.total/max*100}%"></i></div></div>`).join('')}
    <div class="scroll-table"><table><thead><tr>${head.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>
    ${rows.map(r=>`<tr><th>${esc(wname(r.w))}</th>${[r.total,r.total-r.extra,r.extra,r.nights,r.nightHours,r.festive,r.free,r.both,r.split,r.missing,r.worked,r.off,r.weekWork,r.weekOff,r.used,r.vac-r.used].map(n=>`<td>${n1(n)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <p class="muted">Según los meses cargados. Extras estimadas según el cómputo de cada mes. El fin de semana se asigna al sábado, por fecha de inicio. Dos libres cuentan como libre, un turno como parcial. Las ausencias sin trabajo y los datos incompletos quedan sin clasificar.</p>
    ${month?'':annualRuns(year,rows)}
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

const iconPaths={
  pump:'M2 21h14M4 21V5q0-2 2-2h6q2 0 2 2v16M4 10h10m0 3h1q2 0 2 2v2a2 2 0 0 0 4 0V8l-4-4m1 1v3q0 2 3 2',
  rest:'M3 9h14v5a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6ZM17 10h2a3 3 0 0 1 0 6h-2M6 3v2m4-2v2m4-2v2',
  stats:'M3 3v18h18M8 16v-5m5 5V5m5 11V8',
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
function weekPreview(id,from){
  const extra=new Set((S.external||[]).filter(x=>usableJob(x)&&x.owner===id).map(x=>x.date));
  let marked=false;
  const days=Array.from({length:7},(_,i)=>{
    const date=addDays(from,i),today=date===todayStr(),code=codeOn(id,date),plus=extra.has(date);
    marked ||= plus;
    const label=new Date(date+'T12:00').toLocaleDateString('es-ES',{weekday:'long',day:'numeric',month:'long'});
    return `<button data-a="showdate" data-date="${date}" ${today?'aria-current="date"':''}
      aria-label="${label}, ${esc(shiftBy(code)?.name||code||'sin turno registrado')}${plus?', otros servicios':''}">
      <small>${label.slice(0,3)}</small><b>${+date.slice(-2)}</b>
      ${code?pill(code):'<span>–</span>'}${plus?'<i></i>':''}</button>`;
  }).join('');
  return `<section class="home-week"><div class="week-tools">
 <button data-a="home-week" data-step="-1" aria-label="Semana anterior">‹</button>
 <button data-a="home-week" data-step="0" aria-label="Volver a hoy">${weekOffset?'Hoy · ':''}${dateShort(from)} – ${dateShort(addDays(from,6))}</button>
 <button data-a="home-week" data-step="1" aria-label="Semana siguiente">›</button></div>
 <div class="week-preview" aria-label="Mis turnos">${days}
    ${marked?'<small class="extra-key"><i></i> Otros servicios</small>':''}</div></section>`;
}
function findActions(){
  const actions=[
    ['stats','Estadísticas','stats','gráficos equipo personal horas vigilante comparación'],
    ['pay','Mi nómina','gonomina','salario sueldo pluses cobrar horas extras retenciones convenio'],
    ['calendar','Planificar y editar turnos','planning','planificación sustitutos cambios intercambiar cobertura descansos cuadrante'],
    ['folder','Importar o exportar cuadrantes','files','archivos pdf excel cargar subir compartir historial'],
    ['person','Gestionar equipo','team','vigilantes vs personal ficha teléfono whatsapp'],
    ['clock','Otros servicios','other','añadir turno externo horas extra partido'],
    ['warning','Registro de servicio','records','incidencias tareas novedades relevos notas informe'],
    ['person','Mi perfil y apariencia','perfil','nombre identidad privacidad tema claro oscuro'],
    ['shifts','Turnos y cómputo','turnos','horas horarios festivos jornada'],
    ['calendar','Widget y calendario','avisos','apple iphone semana mes'],
    ['backup','Guardar o cargar copia','backup','copias recuperar restaurar icloud archivo json'],
    ['lock','Seguridad y aplicación','copias','pin contraseña almacenamiento actualizar versión recuperación'],
    ['shifts','Personalizar Inicio','home-settings','tarjetas orden vista compacta'],
    ...(me()?[['pump','Waylet, estación y coche','fuel-settings','gasolina combustible waylet kilómetros']]:[])
  ];
  sheet(`<h2>Ir a…</h2><input id="find-action" type="search" aria-label="Buscar una función" placeholder="Busca turnos, PDF, nómina…"><div class="action-list"></div>`);
  const input=$('#find-action'),list=$('.action-list');
  const clean=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  input.oninput=()=>{
    const terms=clean(input.value).trim().split(/\s+/);
    list.innerHTML=actions.filter(([,title,,tags])=>terms.every(t=>clean(title+' '+tags).includes(t)))
      .map(([icon,title,key])=>`<button data-a="jump" data-key="${key}">${uiIcon(icon)}${title}<span>›</span></button>`).join('')||'<p class="muted">Sin resultados. Prueba otra palabra.</p>';
  };
  input.onkeydown=e=>{
    if(e.key==='Enter')list.querySelector('button')?.click();
    if(e.key==='Escape'){e.preventDefault();closeSheet();$('#finder').focus();}
  };
  input.oninput();input.focus();
}
function jumpTo(key){
  closeSheet();
  if(key==='home-settings')return homeSettings();
  if(key==='fuel-settings')return fuelSettings();
  if(key==='backup'){tab='ajustes';V.settings=null;render();$('#content-scroll').scrollTop=0;return;}
  if(key==='gonomina')return navigateTab('nomina');
  if(['team','files'].includes(key)){
    [V.y,V.m]=planningMonth().split('-').map(Number);
    V.xw=workers().some(w=>w.id===V.f)?V.f:'all';
    tab=key==='team'?'personal':'archivos';
  }else if(key==='stats'){
    Object.assign(V,{homeStats:false,sy:V.y,sm:V.m,statsMode:'person',sw:S.me});
    tab='stats';
  }
  else if(key==='records')tab='tareas';
  else if(['planning','other'].includes(key)){
    [V.y,V.m]=planningMonth().split('-').map(Number);
    Object.assign(V,{mode:'mes',external:key==='other'});
    tab='cuadrante';
  }else{tab='ajustes';V.settings=key;}
  render();$('#content-scroll').scrollTop=0;
  if(key==='planning')openPlanner();
  if(tab==='ajustes')$('.settings-group[open] summary')?.scrollIntoView({block:'start'});
}
let widgetVisit=null;
function readWidget(){
  const hash=location.hash;
  if(hash!=='#widget'&&!hash.startsWith('#widget='))return false;
  history.replaceState(history.state,'',location.pathname+location.search);
  widgetVisit=[];
  try{
    if(hash.length<=4096&&hash.startsWith('#widget=')){
      const rows=JSON.parse(decodeURIComponent(hash.slice(8)));
      if(Array.isArray(rows)&&rows.length===7&&rows.every((row,i)=>Array.isArray(row)&&row.length>=3&&
        row.every(s=>typeof s==='string'&&s.length<=24)&&calendarDate(row[0])&&(!i||row[0]===addDays(rows[0][0],i))&&
        row.slice(2).every(t=>!t||/^(?:[01]\d|2[0-3]):[0-5]\d–(?:[01]\d|2[0-3]):[0-5]\d$/.test(t))))widgetVisit=rows;
    }
  }catch{}
  return true;
}
function widgetWelcome(){
  const list=widgetVisit.map(([day,code,time,...other])=>`<div class="pay-row">
    <span>${esc(dateShort(day))} ${code?pill(code):'–'}</span>
    <span style="text-align:right">${esc(time)}${other.map(t=>'<br>Otro · '+esc(t)).join('')}</span>
  </div>`).join('');
  return `<section class="card"><div class="ct">${uiIcon('calendar')}<b>${list?'Mis turnos · Copia del widget':'Abrir mis datos'}</b></div>
    ${list}<p class="muted">${list?'Vista de consulta. ':''}Este navegador no tiene tu cuadrante. En el iPhone, abre el icono original de Gestión Indra para ver todos tus datos.</p>
    <details><summary>Usar una copia en este navegador</summary>
      <p>En la app original, ve a Ajustes → Guardar. Guarda el archivo en iCloud Drive. Después vuelve aquí y elígelo.</p>
      <p class="muted">Restaurar sustituye los datos de este navegador. Las dos copias no se sincronizan. Conserva el icono original.</p>
      <button class="btn sec" data-a="start-backup">Cargar copia</button>
    </details></section>`;
}
function backupDue(){
 const age=Date.now()-Number(S.lastBackup);
 return !(Number(S.lastBackup)>0&&age>=0&&age<7*86400000);
}
function backupStatus(){
  const time=Number(S.lastBackup),age=Date.now()-time;
  const valid=Number.isFinite(time)&&time>0&&age>=0;
  const date=valid?new Date(time).toLocaleString('es-ES',{dateStyle:'medium',timeStyle:'short'}):'';
  const due=backupDue();
  const title=!valid?'Sin copia exportada':due?'Copia de hace '+Math.floor(age/86400000)+' días':'Última exportación';
  return `<section class="card backup-state" data-due="${due}">
    <div class="ct">${uiIcon('backup')}<b>Copia de seguridad</b></div>
    <small>${title}${date?' · '+date:''}</small>
    <div class="backup-actions">
      <button class="btn" data-a="bk">${uiIcon('download')}Guardar</button>
      <button class="btn sec" data-a="start-backup">${uiIcon('upload')}Cargar</button>
    </div>
  </section>`;
}
function refreshBackup(){
  for(const node of document.querySelectorAll('.backup-state'))node.outerHTML=backupStatus();
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshBackup()});
let weekOffset=0;
const dayAt=ms=>todayStr(new Date(ms));
const homeTime=ms=>new Date(ms).toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'});
const homeStamp=ms=>dateShort(dayAt(ms))+' · '+homeTime(ms);
function homeJobs(today){
 const jobs=[];
 for(let n=-3;n<=4;n++){
  const date=addDays(today,n);
  for(const {id} of workers()){
   const s=shiftBy(codeOn(id,date));
   if(s?.kind!=='work'||!s.start||!s.end)continue;
   const [start,end]=span(date,s,addDays);
   jobs.push({id,date,start,end});
  }
 }
 const ids=new Set(workers().map(w=>w.id));
 for(const j of S.external||[]){
  if(!ids.has(j.owner)||!usableJob(j)||j.date<addDays(today,-3)||j.date>addDays(today,4))continue;
  const [start,end]=span(j.date,j,addDays);
  jobs.push({id:j.owner,date:j.date,start,end,external:true});
 }
 return jobs;
}
function serviceStatus(today,now,jobs){
 const minimum=S.config.minStaff??1,limit=restLimit();
 const issues=check72(now,jobs.filter(j=>!j.external),minimum,dayAt);
 const breaks=shortBreaks(now,jobs,limit),incidents=openIncidents();
 const urgent=issues.some(x=>x.urgent)||breaks.some(x=>x.overlap)||incidents.length>0;
 const link=(date,txt)=>`<button class="home-line" data-a="showdate" data-date="${date}"><span>${txt}</span>›</button>`;
 const counts=new Map();
 function count(label){counts.set(label,(counts.get(label)||0)+1);}
 const rows=[];
 for(const t of incidents){
  count('Incidencias abiertas');
  rows.push(`<button class="home-line" data-a="home-record" data-id="${esc(t.id)}"><span>Incidencia · ${esc(t.title)}</span>›</button>`);
 }
 for(const x of issues){
  for(const label of x.label.split(' · '))count(label);
  rows.push(link(dayAt(x.start),x.label+'<small>'+homeStamp(x.start)+' – '+(dayAt(x.end)===dayAt(x.start)?homeTime(x.end):homeStamp(x.end))+'</small>'));
 }
 for(const j of breaks){
  const label=j.overlap?'Solapamiento con otro servicio':'Descanso insuficiente';
  count(label);
  const duration=j.overlap?'':Math.floor(j.minutes/60)+' h '+pad(j.minutes%60)+' min de descanso · Mínimo '+n1(limit)+' h · ';
  rows.push(link(j.date,esc(wname(workers().find(w=>w.id===j.id)))+'<small>'+duration+homeStamp(j.start)+(j.overlap?' · '+label:'')+'</small>'));
 }
 const level=urgent?'gap':rows.length?'review':'ok';
 return `<section class="card home-status" data-level="${level}"><h3>${uiIcon(rows.length?'warning':'check')}Estado del servicio <small>72 h</small></h3>
 ${rows.length?`<details id="home-issues"><summary>${Array.from(counts,([label,n])=>`<span>${label} · ${n}</span>`).join('')}</summary>
 ${rows.join('')}</details>`:link(today,minimum?'Cobertura completa · Sin avisos':'Sin avisos · Control de cobertura desactivado')}</section>`;
}
function homeRest(id,td,jobs){
 const start=+new Date(td+'T00:00'),end=+new Date(addDays(td,1)+'T00:00');
 const people=monthTeam(td.slice(0,7)).filter(w=>{
  const code=codeOn(w.id,td);
  return wholeDayOff(code,shiftBy(code)?.kind,start,end,jobs.filter(j=>j.id===w.id));
 });
 const roster=[false,true].map(vac=>{
  const names=people.filter(w=>(codeOn(w.id,td)==='V')===vac).map(w=>esc(wname(w)));
  return names.length?`<div class="rest-list"><small>${vac?'Vacaciones':'Libre'} · ${names.length}</small>${names.map(name=>'<strong>'+name+'</strong>').join('')}</div>`:'';
 }).join('');
 const header=`<section class="card home-rest"><h3>${uiIcon('rest')}Descanso de hoy</h3>${roster||'<small>Sin descansos de día completo confirmados.</small>'}`;
 if(!id)return header+'</section>';
 const info=restInfo(td,addDays,restCalendar(id));
 const link=d=>d?`<button data-a="showdate" data-date="${d}">${d===td?'Hoy':dateShort(d)} ›</button>`:'Sin confirmar';
 return header+`<details id="personal-rest"><summary>Mis descansos</summary>
 <div class="home-line">${link(info.first)}<b>${info.length?info.length+(info.length===1?' día':' días seguidos'):''}</b></div>
 <div class="home-line">Fin de semana libre ${link(info.weekend)}</div>
 <small>${info.run} ${info.run===1?"día de trabajo":"días de trabajo seguidos"} hasta hoy · Solo se muestran libres y vacaciones de día completo. Los turnos cuentan por su fecha de inicio.</small></details></section>`;
}
function homeNews(id,td,now){
 let since=0;
 for(let i=0;i<=366;i++){
  const date=addDays(td,-i),s=shiftBy(codeOn(id,date));
  if(s?.kind!=='work')continue;
  const end=span(date,s,addDays)[1];
  if(end<=now){since=end;break;}
 }
 if(!since)return '';
 const records=newRecords(S.tasks,since,now,dayAt);
 return `<details id="home-news" class="card"><summary>${uiIcon('message')}Desde mi último turno <span class="home-count">${records.length}</span></summary>
 <small>Salida de Indra · ${homeStamp(since)}</small>
 ${records.map(t=>`<button class="home-line" data-a="home-record" data-id="${esc(t.id)}"><span>${esc(t.title)}<small>${esc(t.kind||t.cat||'Tarea')} · ${t.createdAt?homeStamp(t.createdAt):esc(t.date||t.due?.slice(0,10))+' · Hora sin confirmar'}${t.done?' · Completada':''}</small></span>›</button>`).join('')||'<p>Sin nuevos registros en este dispositivo.</p>'}</details>`;
}
function homeTeam(td,current){
 const active=new Map(current.map(x=>[x.w.id,x])),now=nowMin();
 const team=workers().filter(w=>active.has(w.id)||enrolled(w.id,td)),list=[];
 for(const w of team){
  const shift=shiftBy(codeOn(w.id,td)),iv=interval(codeOn(w.id,td),td);
  const external=(S.external||[]).some(j=>j.owner===w.id&&j.date===td&&usableJob(j));
  const job=active.get(w.id),date=job?.date||td;
  const status=job?'En servicio hasta '+fmtT(job.end):iv?iv[0]>now?'Entra '+shift.start:'Finalizado':shift?.name||'Sin confirmar';
  const subs=job||iv&&iv[1]>now?substituteOptions(w.id,date).filter(x=>!x.reasons.length):null;
  list.push(`<div class="home-line"><span>${esc(wname(w))}<small>${esc(status)}${external?' · Otro servicio':''}</small></span>
   ${subs?`<button data-a="substitute" data-w="${esc(w.id)}" data-date="${date}">Sustitutos · ${subs.length} ›</button>`:''}</div>`);
 }
 return `<details class="card" id="home-team"><summary>${uiIcon('person')}Personal de hoy <span class="home-count">${team.length}</span></summary>${list.join('')||'<p>Sin cuadrante para este mes.</p>'}<small>Posibles sustitutos según turnos y descansos. Confirma su disponibilidad.</small></details>`;
}
const homeBlocks=[
 ['Ahora',['week','relay','status','next','news']],
 ['Planificación',['rest','team']],
 ['Mi resumen',['month','fuel','backup']]
];
function groupedHome(order){
 return homeBlocks.map(([label,keys])=>[label,order.filter(key=>keys.includes(key))]);
}
function homeSettings(){
 let draft=preferences(S.home);
 sheet('<h2>Personalizar Inicio</h2><div id="home-options"></div>');
 const box=$('#home-options');
 function draw(){
  const groups=groupedHome(draft.order);
  draft.order=groups.flatMap(([,keys])=>keys);
  const boundary=(key,side)=>groups.some(([,keys])=>keys.at(side)===key);
  box.innerHTML=`<label class="home-line">Vista<select id="home-mode"><option value="full">Completa</option><option value="compact" ${draft.compact?'selected':''}>Compacta</option></select></label>
  <p class="muted">Marca las tarjetas que quieres ver y ordénalas dentro de cada bloque. La copia solo aparece cuando está pendiente.</p>
  ${draft.order.map((key,i)=>`${boundary(key,0)?'<h3>'+groups.find(([,keys])=>keys.includes(key))[0]+'</h3>':''}<div class="home-option"><label><input type="checkbox" data-key="${key}" ${draft.hidden.includes(key)?'':'checked'}>${titles[key]}</label>
  <button data-move="-1" data-pos="${i}" aria-label="Subir ${titles[key]}" ${boundary(key,0)?'disabled':''}>↑</button><button data-move="1" data-pos="${i}" aria-label="Bajar ${titles[key]}" ${boundary(key,-1)?'disabled':''}>↓</button></div>`).join('')}
  <button class="btn" id="home-save">Guardar cambios</button><button class="btn sec" id="home-reset">Restablecer vista</button>`;
 }
 box.onchange=e=>{
  if(e.target.id==='home-mode')draft.compact=e.target.value==='compact';
  else draft.hidden=[...box.querySelectorAll('input:not(:checked)')].map(el=>el.dataset.key);
 };
 box.onclick=e=>{
  const b=e.target;
  if(b.dataset.move){
   const i=+b.dataset.pos,j=i+Number(b.dataset.move);
   [draft.order[i],draft.order[j]]=[draft.order[j],draft.order[i]];draw();
   box.querySelector('[data-pos="'+j+'"]:not(:disabled)')?.focus({preventScroll:true});
  }
  if(b.id==='home-reset'){draft=preferences();draw();}
  if(b.id==='home-save'){
   if(draft.hidden.length===draft.order.length)return alert('Deja al menos una tarjeta visible.');
   S.home=draft;save();closeSheet();positions.delete('inicio');render();
  }
 };
 draw();
}

function shiftMeter(job,end){
 if(job.collision)return '<small>Revisa los turnos solapados</small>';
 const start=+new Date(job.date+'T'+job.s.start);
 const mins=Math.max(0,Math.floor((Date.now()-start)/60000));
 const percent=Math.max(0,Math.min(100,Math.floor(100*(Date.now()-start)/(end-start))));
 return `<div class="shift-meter"><progress value="${percent}" max="100" aria-label="Progreso de la jornada"></progress><small>${Math.floor(mins/60)} h ${pad(mins%60)} min trabajados · ${percent} %</small></div>`;
}
function weekMove(step){
 weekOffset=step?weekOffset+step*7:0;
 const el=$('.home-week');if(el&&me())el.outerHTML=weekPreview(me().id,addDays(todayStr(),weekOffset));
}
let touchWeek;
document.addEventListener('touchstart',e=>{
 touchWeek=e.touches.length===1&&e.target.closest('.home-week')?e.touches[0]:null;
},{passive:true});
document.addEventListener('touchend',e=>{
 if(!touchWeek)return;
 const t=e.changedTouches[0],x=t.clientX-touchWeek.clientX,y=t.clientY-touchWeek.clientY;
 touchWeek=null;
 if(Math.abs(x)>46&&Math.abs(x)>Math.abs(y)*1.6)weekMove(x<0?1:-1);
},{passive:true});
function vInicio(){
  const dt=new Date(),w=working(dt),nr=nextRelevo(dt),m=me(),td=todayStr(dt);
  const nextShifts=m?upcoming(m.id,dt,4,366):[];
  const mc=m?codeOn(m.id,td):null,ms=mc?shiftBy(mc):null;
  const day=dt.toLocaleDateString('es-ES',{weekday:'long',day:'numeric',month:'long'});
  const pref=preferences(S.home),cards={};
  let h=`<div class="home-layout ${pref.compact?'home-compact':''}"><header class="today-strip">
    <div><h1>${day}</h1>
    ${m?`<div class="today-shift">${ms?.kind==='work'?`Hoy · ${esc(ms.name)} · ${ms.start}–${ms.end}`:ms?esc(ms.name||mc):'Hoy sin turno asignado'}</div>`:''}</div>
    <time>${pad(dt.getHours())}:${pad(dt.getMinutes())}</time>
  </header>`;
  if(m)cards.week=weekPreview(m.id,addDays(td,weekOffset));
  if(S.workers.length){
    const end=w.length?Math.min(...w.map(x=>x.end)):null;
    const finish=m?myFinish(w,m):'';
    const label=!nr||nr.at===end?'Próximo relevo':'Próxima entrada del equipo';
    const target=nr?new Date(nr.date+'T'+nr.s.start).getTime():null;
    cards.relay=`<section class="card handover" aria-label="Servicio y relevo">
      <h2>${uiIcon('relay')}Servicio y relevo</h2>
      <div class="handover-track">
        <div class="handover-step">
          <small>En servicio</small>
          ${w.length?w.map(({w:worker,s,end,collision})=>`<div class="handover-row">
            <strong>${esc(wname(worker))}</strong>${collision?'<span>Solapamiento</span>':pill(s.code)}
            <span>hasta ${fmtT(end)}</span>
          </div>`).join(''):'<span>Sin vigilante en el cuadrante actual</span>'}
        </div>
        <div class="handover-step">
          ${finish||`<small>${label}</small>
          ${nr?`<button class="handover-row" data-a="showdate" data-date="${nr.date}">
            <strong>${esc(wname(nr.w))}</strong>${pill(nr.s.code)}
            <span>${nr.date===td?'':fmtD(nr.at)+' · '}${nr.s.start}–${nr.s.end}</span>
          </button>
          <div class="handover-time">Faltan <strong data-countdown="${target}">${countdown(target)}</strong></div>` :'<span>Sin próximas entradas registradas</span>'}`}
        </div>
      </div>
    </section>`;
    if(m)cards.next=clockCard('Mi próxima entrada',nextShifts[0],m.id);
  }
  if(m){
    const later=nextShifts.slice(1);
    if(later.length)cards.future=`<details class="card future" ${V.futureOpen?'open':''}><summary>${uiIcon('calendar')}Siguientes turnos</summary>
      ${later.map(u=>`<div class="wl">${pill(u.s.code)}<span>${dateShort(u.date)}</span><span class="sp"></span><span class="muted">${u.s.start}–${u.s.end}</span></div>`).join('')}</details>`;
    cards.month=personalMonth(m.id,dt);
    if(!pref.hidden.includes('fuel')){
      cards.fuel=fuelCard();
      if($('#lock').hidden)queueMicrotask(()=>requestFuel());
    }
    cards.news=homeNews(m.id,td,+dt);
  }
  if(S.workers.length){
    const jobs=homeJobs(td);
    cards.status=serviceStatus(td,+dt,jobs);
    if(!pref.hidden.includes('rest'))cards.rest=homeRest(m?.id,td,jobs);
    if(!pref.hidden.includes('team'))cards.team=homeTeam(td,w);
  }
  if(widgetVisit&&!m)return h+widgetWelcome()+'</div>';
  if(!S.workers.length){
    h+=`<section class="card onboarding welcome">
      <h2>¿Cómo quieres empezar?</h2>
      <button class="file-history" data-a="start-pdf">${uiIcon('calendar')}<span>Importar cuadrante<small>Elige un PDF y revisa los turnos antes de aplicarlos.</small></span>›</button>
      <button class="file-history" data-a="start-backup">${uiIcon('backup')}<span>Cargar copia de seguridad<small>Recupera tus datos desde un archivo JSON de Gestión Indra.</small></span>›</button>
      <button class="btn sec" data-a="team">Crear el equipo a mano</button>
      <div id="impmsg" role="status"></div>
    </section>`;
  }else if(!m){
    h+='<div class="card onboarding">Elige tu nombre para ver tus turnos y tu resumen mensual.<button class="btn" data-a="jump" data-key="perfil">Elegir mi perfil</button></div>';
  }

  if(backupDue()&&(S.workers.length||S.tasks.length||S.external?.length))cards.backup=backupStatus();
  const visible=pref.order.filter(key=>cards[key]&&!pref.hidden.includes(key));
  for(const [label,keys] of groupedHome(visible)){
    const items=keys.map(key=>cards[key]);
    if(label==='Planificación'&&cards.future&&visible.includes('next'))items.unshift(cards.future);
    if(items.length)h+='<h2 class="home-block">'+label+'</h2>'+items.join('');
  }
  if(m&&!visible.length)h+='<button class="btn sec" data-a="home-settings">Personalizar Inicio</button>';
  return h+'</div>';
}
const calendarDate=k=>typeof k==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(k)&&Number.isFinite(Date.parse(k))&&new Date(k).toISOString().slice(0,10)===k;
function validChange(c){
  return c&&typeof c.wid==='string'&&!!c.wid&&calendarDate(c.date)&&
    ['from','to'].every(key=>Object.hasOwn(c,key)&&(c[key]===null||typeof c[key]==='string'));
}
function reversible(action){
  if(!action||action.undone||!Array.isArray(action.changes)||!action.changes.length)return false;
  const seen=new Set(),active=new Set(workers().map(w=>w.id));
  return action.changes.every(c=>{
    if(!validChange(c)||!active.has(c.wid)||!enrolled(c.wid,c.date))return false;
    const key=c.wid+'|'+c.date;
    if(seen.has(key)||!S.plan[c.date.slice(0,7)]?.[c.wid])return false;
    seen.add(key);
    return codeOn(c.wid,c.date)===c.to&&(!c.from||!!shiftBy(c.from));
  });
}
function swapSet(){
  const marks=new Set(),byId=new Map(workers().map(w=>[w.id,w]));
  for(const action of S.swaps){
    if(!reversible(action))continue;
    for(const c of action.changes){
      const worker=byId.get(c.wid);
      if(!worker.reference?.[c.date.slice(0,7)]||referenceCode(worker,c.date)!==c.to)marks.add(c.wid+'|'+c.date);
    }
  }
  return marks;
}
const mondayOf=d=>{const [y,m,dd]=d.split('-').map(Number);return addDays(d,-((dow(y,m,dd)+6)%7));};
function hoursFor(wid,dates){let t=0,n=0,f=0;for(const d of dates){const r=breakdown(shiftBy(codeOn(wid,d)),d,S.config);t+=r.total;n+=r.night;f+=S.pay.festCrit==='natural'?r.festiveNat:r.festive;}return {total:n1(t/60),night:n1(n/60),festive:n1(f/60)};}

const snapshotKey='daily-snapshots';
let snapshotDay='';
async function storeSnapshot(reason=''){
  const today=todayStr();
  if(!reason&&(snapshotDay===today||(!S.workers.length&&!S.tasks.length&&!Object.keys(S.plan).length)))return true;
  const db=await dbp();
  if(!db)return false;
  return new Promise(resolve=>{
    try{
      const t=db.transaction('kv','readwrite'),kv=t.objectStore('kv');
      t.oncomplete=()=>{if(!reason)snapshotDay=today;resolve(true);};
      t.onabort=()=>resolve(false);
      const request=kv.get(snapshotKey);
      request.onsuccess=()=>{
        const snapshots=request.result||[];
        if(!reason&&snapshots.some(copy=>copy.day===today))return;
        const {history,...data}=S;
        const day=reason?today+' · '+reason+' · '+new Date().toLocaleTimeString('es-ES'):today;
        snapshots.unshift({day,data});
        kv.put(snapshots.slice(0,30),snapshotKey);
      };
    }catch{resolve(false);}
  });
}
function sameShift(old,current){
  return old&&current&&old.kind===current.kind&&
    (old.kind!=='work'||old.start===current.start&&old.end===current.end);
}
function monthRecovery(source){
  const keys=Object.keys(source.plan).filter(k=>/^\d{4}-(0[1-9]|1[0-2])$/.test(k)).sort().reverse();
  if(!keys.length)return alert('La copia no contiene meses de cuadrante.');
  sheet(`<h2>Recuperar un mes</h2>
    <p>Solo se recuperan los turnos de Indra de las fichas coincidentes y su participación ese mes. Se conservan los demás meses, otros servicios, notas y ajustes de nómina.</p>
    <label>Mes del cuadrante<select id="recover-period">${keys.map(k=>`<option value="${k}">${MES[+k.slice(5)-1]} ${k.slice(0,4)}</option>`).join('')}</select></label>
    <div id="recover-preview"></div><button class="btn" id="recover-apply">Recuperar este mes</button>`);
  const select=$('#recover-period'),apply=$('#recover-apply');
  function preview(){
    const key=select.value,[y,m]=key.split('-').map(Number);
    const plan=source.plan[key],rows=[],warnings=[];
    const compatible=code=>{
      if(!code)return true;
      const old=source.shifts.find(s=>s.code===code),current=shiftBy(code);
      return sameShift(old,current);
    };
    for(const [id,codes] of Object.entries(plan)){
      const w=workers(true).find(x=>x.id===id),old=source.workers.find(x=>x.id===id);
      if(!w||!old||w.archived||personKey(w.name)!==personKey(old.name)){
        warnings.push('Sin ficha activa coincidente · '+(old?.name||'Desconocida'));continue;
      }
      if(!Array.isArray(codes)||codes.slice(daysInMonth(y,m)).some(Boolean)||!codes.every(compatible)){
        warnings.push('Revisa los códigos y horarios de '+wname(w));continue;
      }
      const current=storedCells(y,m,id);
      const count=current.filter((c,i)=>(c||null)!==(codes[i]||null)).length;
      rows.push({id,old,codes,count,name:wname(w)});
    }
    const conflicts=editConflicts(rows.flatMap(r=>
      Array.from({length:daysInMonth(y,m)},(_,j)=>({wid:r.id,date:iso(y,m,j+1),to:included(r.old,key)?r.codes[j]||null:null}))));
    if(conflicts.length)warnings.push('Hay turnos solapados. Revisa los horarios antes de recuperar.',...conflicts);
    $('#recover-preview').innerHTML=rows.map(r=>`<div class="pay-row"><span>${esc(r.name)}</span><b>${r.count} cambios${included(r.old,key)?'':' · fuera del mes'}</b></div>`).join('')+
      warnings.map(t=>`<p class="warn">${esc(t)}</p>`).join('')+'<p class="muted">Antes de continuar se guardará una copia local.</p>';
    apply.disabled=!rows.length||!!warnings.length;
    apply.onclick=async()=>{
      if(apply.disabled||!confirm('¿Recuperar los turnos de '+MES[m-1]+' '+y+' de las fichas indicadas?'))return;
      apply.disabled=select.disabled=true;
      const next=structuredClone(S);
      next.plan[key]??={};
      for(const {id,old,codes} of rows){
        const w=next.workers.find(x=>x.id===id);
        next.plan[key][id]=codes.slice();
        w.excludedMonths=(w.excludedMonths||[]).filter(k=>k!==key);
        if(!included(old,key))w.excludedMonths.push(key);
        w.reference??={};
        w.reference[key]=structuredClone(old.reference?.[key]||{cells:codes,imported:false});
      }
      delete next.lastAction;
      try{
        await replaceState(next);
        closeSheet();
        Object.assign(V,{y,m,date:iso(y,m,1),mode:'mes',external:false,f:'all'});
        shareMonth(y,m);
        tab='cuadrante';render();$('#content-scroll').scrollTop=0;
      }catch(err){alert(err.message);apply.disabled=select.disabled=false;}
    };
  }
  select.onchange=preview;preview();
}
async function showSnapshots(){
  const copies=await idbGet('kv',snapshotKey)||[];
  sheet(`<h2>Copias automáticas</h2><p class="muted">Hasta 30 puntos locales. La copia previa a restaurar archivos incluye los PDF. Las demás conservan los PDF actuales.</p>
    ${copies.map(({day,data,files},i)=>`<div class="wl"><span class="sp"><b>${esc(day)}</b><br><small>${data.workers.length} fichas · ${Object.keys(data.plan).length} meses${files?' · '+files.length+' PDF':''}</small></span><div class="snapshot-actions">${Object.keys(data.plan).length?'<button class="btn sec sm" data-month-copy="'+i+'">Un mes</button>':''}<button class="btn sec sm" data-snapshot="${i}">Todo</button></div></div>`).join('')||'Todavía no hay copias.'}`);
  for(const b of document.querySelectorAll('[data-month-copy]'))b.onclick=()=>monthRecovery(copies[+b.dataset.monthCopy].data);
  for(const button of document.querySelectorAll('[data-snapshot]')){
    button.onclick=async()=>{
      const snapshot=copies[Number(button.dataset.snapshot)];
      if(!confirm('¿Recuperar '+snapshot.day+'? Antes se guardará el estado actual.'))return;
      button.disabled=true;
      try{
        const state=prepareState(Object.assign(fresh(),snapshot.data,{pinHash:S.pinHash,history:S.history}));
        await replaceState(state,snapshot.files);
        closeSheet();
      }catch(err){alert(err.message);button.disabled=false;}
    };
  }
}
async function replaceState(restored,files){
  const db=await dbp();
  if(!db)throw Error('No se pudo crear el punto de recuperación local.');
  const previous=await idbGet('kv',snapshotKey)||[];
  const archived=files?await idbAll('files'):undefined;
  if(files&&!archived)throw Error('No se pudieron leer los PDF actuales.');
  const {history,...data}=S;
  const before={day:todayStr()+' · Antes de restaurar · '+new Date().toLocaleTimeString('es-ES'),data,files:archived};
  const keep=files?previous.filter(c=>!c.files):previous;
  const points=[before,...keep].slice(0,30);
  restored.savedAt=Date.now();
  await new Promise((resolve,reject)=>{
    const tx=db.transaction(['files','kv'],'readwrite');
    tx.oncomplete=resolve;
    tx.onabort=()=>reject(Error('No se pudo restaurar. Revisa el espacio libre. Se mantienen los datos anteriores.'));
    try{
      const kv=tx.objectStore('kv');
      kv.put(points,snapshotKey);
      if(files){
        const store=tx.objectStore('files');store.clear();
        files.forEach(f=>store.add(f));
      }
      kv.put(restored,'state');
    }catch{tx.abort();}
  });
  S=restored;widgetVisit=null;resetFuelSession();
  positions.clear();payOpen.clear();delete V.summaryMonth;V.homeStats=false;weekOffset=0;
  PV.panel='summary';PV.auto=true;
  PV.m=new Date().getMonth()+1;PV.y=new Date().getFullYear();delete PV.summaryTop;
  shareMonth(PV.y,PV.m);
  Object.assign(V,{calendarWorker:'',sw:'',f:'all',xw:'all',mode:'mes',external:false,sy:PV.y,sm:PV.m,statsMode:'person'});
  save();lockInit();render();
}

function sectionHeader(title,actions=''){
  return `<header class="section-head"><h1>${title}</h1>${actions?'<div class="section-actions">'+actions+'</div>':''}</header>`;
}
function planningMonth(){
  if(planner?.period)return planner.period;
  if(['dia','semana'].includes(V.mode))return V.date.slice(0,7);
  return mkey(V.y,V.m);
}
function overlaps(changes,override=null){
  const found=new Set();
  for(const c of changes){
    const shift=interval(c.to,c.date,override&&c.to===override.code?override:shiftBy(c.to));
    if(!shift)continue;
    for(const job of S.external||[]){
      if(!usableJob(job)||job.owner!==c.wid)continue;
      const ext=interval(null,job.date,{...job,kind:'work'});
      if(ext&&ext[0]<shift[1]&&ext[1]>shift[0])found.add(dateShort(c.date)+' · '+job.name+' '+job.start+'–'+job.end);
    }
  }
  return [...found];
}
function editConflicts(edits,override=null){
  const pending=new Map(edits.map(c=>[c.wid+'|'+c.date,c.to]));
  const conflicts=new Set(overlaps(edits,override));
  const read=(code,date)=>interval(code,date,override&&code===override.code?override:shiftBy(code));
  for(const {wid,date,to} of edits){
    const shift=read(to,date);
    if(!shift)continue;
    for(const otherDate of [addDays(date,-1),addDays(date,1)]){
      const key=wid+'|'+otherDate;
      const other=read(pending.has(key)?pending.get(key):codeOn(wid,otherDate),otherDate);
      if(!other||other[0]>=shift[1]||other[1]<=shift[0])continue;
      const [a,b]=[date,otherDate].sort();
      const worker=S.workers.find(x=>x.id===wid);
      conflicts.add((worker?wname(worker):'Indra')+' · '+dateShort(a)+' y '+dateShort(b));
    }
  }
  return [...conflicts];
}
// Revisar las dos personas y los días vecinos sin modificar el cuadrante.
function workWarnings(edits,strict=false){
 const warnings=new Set(),pending=new Map(),seen=new Set();
 for(const c of edits){
  const key=c.wid+'|'+c.date;
  if(seen.has(key))warnings.add('Turno duplicado · '+dateShort(c.date));
  seen.add(key);pending.set(key,c.to);
 }
 for(const id of new Set(edits.map(c=>c.wid))){
  const name=wname(S.workers.find(w=>w.id===id)||{name:edits.find(c=>c.wid===id).name||'VS'});
  const external=(S.external||[]).filter(j=>j.owner===id&&usableJob(j));
  const jobs=new Map(),streaks=new Set();
  function at(date){
   if(jobs.has(date))return jobs.get(date);
   const key=id+'|'+date,code=pending.has(key)?pending.get(key):codeOn(id,date);
   const s=shiftBy(code),list=external.filter(j=>j.date===date);
   if(s?.kind==='work')list.push(s);
   const values=list.map(j=>span(date,j,addDays));
   jobs.set(date,values);return values;
  }
  for(const c of edits){
   if(c.wid!==id)continue;
   const next=addDays(c.date,1),nextKey=id+'|'+next;
   if(c.to==='V'&&(at(c.date).length||at(addDays(c.date,-1)).some(([,end])=>end>+new Date(c.date+'T00:00'))))
    warnings.add(name+' · Vacaciones con horas de trabajo · '+dateShort(c.date));
   if(shiftBy(c.to)?.kind!=='work')continue;
   if((pending.has(nextKey)?pending.get(nextKey):codeOn(id,next))==='V'&&at(c.date).some(([,end])=>end>+new Date(next+'T00:00')))
    warnings.add(name+' · Vacaciones con horas de trabajo · '+dateShort(next));
   const [start,end]=span(c.date,shiftBy(c.to),addDays);
   for(const n of [-2,-1,0,1,2]){
    const d=addDays(c.date,n);
    if(strict&&Math.abs(n)===1&&!shiftBy(pending.has(id+'|'+d)?pending.get(id+'|'+d):codeOn(id,d)))warnings.add('Día contiguo sin confirmar');
    for(const [a,b] of at(d)){
     if(a===start&&b===end)continue;
     const gap=Math.max(start-b,a-end)/3600000;
     if(gap<0)warnings.add(name+' · Solapamiento · '+dateShort(c.date));
     else if(gap<restLimit())warnings.add(name+' · '+dateShort(dayAt(Math.max(a,start)))+' · Solo '+n1(gap)+' h de descanso');
    }
   }
   let first=c.date,last=c.date,count=1;
   while(count<8&&at(addDays(first,-1)).length){first=addDays(first,-1);count++;}
   while(count<8&&at(addDays(last,1)).length){last=addDays(last,1);count++;}
   if(count>=8&&!streaks.has(c.date)){
    warnings.add(name+' · Más de 7 jornadas seguidas desde '+dateShort(first));
    for(let d=first;at(d).length;d=addDays(d,1))streaks.add(d);
   }
  }
 }
 return [...warnings];
}
function swapIdeas(a,date){
 const shift=shiftBy(codeOn(a,date));
 if(shift?.kind!=='work')return [];
 const [y,m]=date.split('-').map(Number),ideas=[];
 for(const w of monthTeam(date.slice(0,7))){
  if(w.id===a||/^por determinar/i.test(w.name))continue;
  const other=codeOn(w.id,date);
  const review=(type,day,code)=>{
   const plan=planSwap(type,a,date,w.id,day);
   if(!plan.ch.length||plan.warn.length||editConflicts(plan.ch).length||workWarnings(plan.ch,true).length)return;
   const diff=(shiftMinutes(shiftBy(code))-shiftMinutes(shift))/60;
   ideas.push({id:w.id,name:wname(w),type,day,code,diff});
  };
  if(shiftBy(other)?.kind==='work'&&other!==shift.code)review('mismo',date,other);
  if(other!=='L')continue;
  for(let n=1;n<=daysInMonth(y,m);n++){
   const day=iso(y,m,n),code=codeOn(w.id,day);
   if(day!==date&&codeOn(a,day)==='L'&&shiftBy(code)?.kind==='work')review('cruce',day,code);
  }
 }
 return ideas.sort((x,y)=>Math.abs(x.diff)-Math.abs(y.diff)||x.day.localeCompare(y.day));
}
function approveReview(issues){
 if(!issues.length)return true;
 return confirm('Revisión del cuadrante · '+issues.length+' avisos\n'+issues.slice(0,10).join('\n')+(issues.length>10?'\nY '+(issues.length-10)+' más.':'')+'\n¿Guardar igualmente?');
}
function checkSchedule(edits,override=null){
  const problems=editConflicts(edits,override);
  if(problems.length){alert('Hay turnos solapados. Corrige el horario antes de guardar.\n'+problems.join('\n'));return false;}
  return true;
}
function allowEdits(edits){
  return checkSchedule(edits)&&approveReview(riskOf(edits).issues);
}
function referenceCode(w,date){
  const key=date.slice(0,7);
  const ref=w.reference?.[key];
  return ref?ref.cells[+date.slice(-2)-1]||null:codeOn(w.id,date);
}
function seriesSheet(id=V.f,pattern=false){
  const period=planningMonth(),team=monthTeam(period);
  if(!team.length)return alert('Selecciona primero los vigilantes del mes.');
  const first=period+'-01',[y,m]=period.split('-').map(Number);
  sheet(`<h2>Copiar o repetir turnos</h2>
    <form id="series-form">
    <label>Vigilante<select id="series-who">${team.map(w=>`<option value="${esc(w.id)}" ${w.id===id?'selected':''}>${esc(wname(w))}</option>`).join('')}</select></label>
    <label>Acción<select id="series-mode"><option value="week">Copiar siete días</option><option value="pattern">Repetir secuencia</option><option value="range">Asignar a un intervalo</option></select></label>
    <label id="week-start">Primer día de origen<input id="series-source" type="date" value="${first}"></label>
    <section hidden id="series-pattern">
    <p>Toca cada turno en orden. El punto deja el día sin cambios.</p>
    <div class="cycle-buttons">${[...S.shifts.map(s=>s.code),'.'].map(code=>`<button type="button" data-cycle="${esc(code)}">${pill(code)}</button>`).join('')}</div>
    <label>Secuencia<input id="pattern" placeholder="M M T T N N L L" autocapitalize="characters"></label>
    <div class="row"><button type="button" class="btn sec sm" id="cycle-undo">Deshacer</button>
    <button type="button" class="btn sec sm" id="cycle-clear">Vaciar</button>
    <button type="button" class="btn sec sm" id="cycle-last">Última</button></div>
    <small id="cycle-count"></small>
    <label>Repetir durante<select id="cycle-length"><option value="0">Elegir fechas</option>${[1,3,6,12].map(n=>`<option value="${n}">${n} ${n===1?'mes':'meses'}</option>`).join('')}</select></label>
    </section>
    <label hidden id="series-one">Turno<select id="one-code">${S.shifts.map(s=>`<option value="${esc(s.code)}">${esc(s.code)} · ${esc(s.name)}</option>`).join('')}</select></label>
    <div class="job-pair"><label>Desde<input id="series-from" type="date" required value="${addDays(first,7)}"></label><label>Hasta<input id="series-to" type="date" required value="${addDays(first,13)}"></label></div>
    <label class="series-check"><input id="series-replace" type="checkbox"> Sustituir turnos ya asignados</label>
    <button class="btn sec">Previsualizar</button></form>
    <div id="series-result" aria-live="polite"></div><button class="btn" hidden id="series-save">Aplicar cambios</button>`);
  const mode=$('#series-mode'),start=$('#series-from'),end=$('#series-to'),source=$('#series-source'),result=$('#series-result'),apply=$('#series-save');
  let edits=[];
  const clear=()=>{apply.hidden=true;edits=[];result.textContent='';};
  $('#series-form').oninput=clear;
  const sync=()=>{if(mode.value==='week'&&start.value)end.value=addDays(start.value,6);};
  source.onchange=()=>{if(source.value)start.value=addDays(source.value,7);sync();};
  const cycle=$('#pattern'),length=$('#cycle-length');
  const tokens=()=>cycle.value.toUpperCase().split(/[\s,;]+/).filter(Boolean);
  function refreshCycle(){
    clear();
    const parts=tokens();
    $('#cycle-count').textContent=parts.length+' días · '+n1(parts.reduce((sum,c)=>sum+(shiftBy(c)?.kind==='work'?shiftMinutes(shiftBy(c)):0),0)/60)+' h por ciclo';
  }
  cycle.oninput=refreshCycle;
  for(const btn of $('#series-pattern').querySelectorAll('[data-cycle]'))btn.onclick=()=>{
    cycle.value=[...tokens(),btn.dataset.cycle].join(' ');refreshCycle();cycle.scrollLeft=cycle.scrollWidth;
  };
  $('#cycle-clear').onclick=()=>{cycle.value='';refreshCycle()};
  $('#cycle-undo').onclick=()=>{cycle.value=tokens().slice(0,-1).join(' ');refreshCycle()};
  $('#cycle-last').disabled=!Array.isArray(S.lastPattern);
  $('#cycle-last').onclick=()=>{cycle.value=S.lastPattern.join(' ');refreshCycle()};
  start.onchange=length.onchange=()=>{
    clear();sync();
    if(mode.value!=='pattern'||!start.value||!+length.value)return;
    const [yr,mo,day]=start.value.split('-').map(Number);
    const dt=new Date(yr,mo-1+Number(length.value),1);
    const ny=dt.getFullYear(),nm=dt.getMonth()+1;
    end.value=day>daysInMonth(ny,nm)?iso(ny,nm,daysInMonth(ny,nm)):addDays(iso(ny,nm,day),-1);
  };
  end.onchange=()=>{length.value='0';clear()};
  refreshCycle();
  mode.onchange=()=>{
    clear();
    length.value='0';
    const weekly=mode.value==='week';
    $('#week-start').hidden=!weekly;source.required=weekly;end.readOnly=weekly;
    $('#series-pattern').hidden=mode.value!=='pattern';$('#series-one').hidden=mode.value!=='range';
    start.value=weekly?addDays(source.value||first,7):first;
    end.value=iso(y,m,daysInMonth(y,m));sync();
  };
  if(pattern)mode.value='pattern';
  mode.onchange();
  $('#series-form').onsubmit=e=>{
    e.preventDefault();clear();sync();
    const wid=$('#series-who').value,from=start.value,to=end.value;
    if(to<from||to>addDays(from,365)){result.textContent='Selecciona entre 1 y 366 días.';return;}
    const seq=mode.value==='week'?Array.from({length:7},(_,i)=>codeOn(wid,addDays(source.value,i))||'.'):
      mode.value==='range'?[$('#one-code').value]:tokens();
    if(!seq.some(x=>x!=='.')||seq.some(x=>x!=='.'&&!shiftBy(x))){result.textContent='Revisa los códigos o elige una semana con turnos.';return;}
    let kept=0;
    for(let d=from,i=0;d<=to;d=addDays(d,1),i++){
      const target=seq[i%seq.length],old=codeOn(wid,d);
      if(target==='.'||old===target)continue;
      if(!enrolled(wid,d)){result.textContent='Fuera del cuadrante el '+dateShort(d)+'. Revisa Vigilantes por mes.';return;}
      if(old&&!$('#series-replace').checked){kept++;continue;}
      edits.push({wid,date:d,from:old,to:target});
    }
    const conflicts=editConflicts(edits),risk=edits.length?riskOf(edits):{hours:[],issues:[]};
    result.innerHTML=`<h3>${edits.length} cambios · ${kept} protegidos</h3>
      ${risk.hours.map(h=>`<p>${esc(h)}</p>`).join('')}
      ${conflicts.map(c=>`<p class="warn">Solapamiento · ${esc(c)}</p>`).join('')}
      ${risk.issues.length?`<details><summary>${risk.issues.length} avisos de planificación</summary>${risk.issues.map(i=>`<p>${esc(i)}</p>`).join('')}</details>`:''}
      <div class="series-preview">${edits.map(c=>`<div class="chg">${dateShort(c.date)} · ${esc(c.from||'—')} → ${esc(c.to)}</div>`).join('')}</div>`;
    apply.hidden=!edits.length||!!conflicts.length;
    apply.textContent='Aplicar '+edits.length+' cambios';
  };
  apply.onclick=()=>{
    if(!edits.length||!allowEdits(edits))return;
    if(edits.some(c=>!enrolled(c.wid,c.date)||codeOn(c.wid,c.date)!==c.from))return alert('Vuelve a previsualizar los cambios.');
    if(edits.some(c=>c.from)&&!confirm('¿Sustituir los turnos indicados en la vista previa?'))return;
    saveVersion('Antes de aplicar una secuencia');
    if(mode.value==='pattern')S.lastPattern=tokens();
    edits.forEach(c=>putCell(c.wid,c.date,c.to));recordEdits(edits);
    V.date=edits[0].date;[V.y,V.m]=V.date.split('-').map(Number);
    Object.assign(V,{f:'all',mode:'mes'});save();closeSheet();render();
  };
}
function openPlanner(){
  planner={period:planningMonth()};
  if(monthTeam(planningMonth()).length)monthlyEditor();
  else planningSheet();
}
function yearCounts(y,w,elapsed=false,month=0){
 return annualCount(y,d=>codeOn(w.id,d),shiftBy,new Set(S.config.holidays),todayStr(),elapsed,month);
}
function holidayComparison(year,team,elapsed=false,month=0){
 const prefix=month?mkey(year,month):String(year);
 const rows=team.map(w=>({w,...yearCounts(year,w,elapsed,month)}));
 const info=(list)=>list.length?list.map(d=>dateShort(d).slice(0,5)).join(' · '):'—';
 return `<section class="card holiday-counts"><h3>Fines de semana y festivos · ${month?MES[month-1]+' ':''}${year}</h3>
 <div class="seg"><button class="btn sm ${elapsed?'':'sec'}" data-a="fair-period" data-until="1">Hasta hoy</button>
 <button class="btn sm ${elapsed?'sec':''}" data-a="fair-period" data-until="0">${month?'Mes completo':'Año completo'}</button></div>
 <div class="fair-line"><small>Personal</small><small>Fines de semana</small><small>Festivos</small></div>
 ${rows.map(r=>`<details><summary><span class="fair-line"><span>${esc(wname(r.w))}<small>${r.known} días con datos</small></span><b>${r.known||r.weekends.length?r.weekends.length:'—'}</b><b>${r.known?r.festive.length:'—'}</b></span></summary>
 <p>Fines de semana por sábado · ${info(r.weekends)}</p><p>Festivos · ${info(r.festive)}</p></details>`).join('')}
 <small>Indra · Por fecha de inicio. Sábado y domingo del mismo fin de semana cuentan una vez. Los festivos de Ajustes se cuentan aparte, incluso si caen en fin de semana.</small>
 ${!S.config.holidays.some(d=>d.startsWith(prefix+'-'))?'<p class="warn">Sin festivos configurados para este periodo.</p>':''}</section>`;
}
const planRoles=['Noche del 24','Mañana del 24','Noche del 31','Mañana del 31'];
function holidayPlanner(initial){
 sheet(`<h2>Vacaciones y festivos</h2><div class="roster-pick"><button class="btn sec" id="hf-prev">‹</button><strong id="hf-year"></strong><button class="btn sec" id="hf-next">›</button></div>
 <div id="hf-panel"></div>`);
 let y=initial;
 if(y===new Date().getFullYear()&&monthTeam(y+'-12').some(w=>[24,31].some(d=>{
  const shift=shiftBy(codeOn(w.id,iso(y,12,d)));
  return shift?.kind==='work'&&shift.end<shift.start;
 })))y++;
 const panel=$('#hf-panel');
 function draw(){
  $('#hf-year').textContent=y;
  const team=workers().filter(w=>!/^por determinar/i.test(w.name)&&MES.some((_,i)=>included(w,mkey(y,i+1))));
  if(!team.length){panel.textContent='Sin personal para este año.';return;}
  const rows=team.map(w=>({w,...yearCounts(y,w)}));
  const names=id=>esc(wname(team.find(w=>w.id===id)));
  const options=id=>team.map(w=>`<option value="${esc(w.id)}" ${id===w.id?'selected':''}>${names(w.id)}</option>`).join('');
  const people=team.filter(w=>included(w,y+'-12'));
  const season=people.map(w=>w.id);
  const fromYear=y-1;
  function detect(year,day,night){
   return people.filter(w=>{
    const s=shiftBy(codeOn(w.id,year+'-12-'+day));
    return s?.kind==='work'&&(night?s.end<s.start&&s.end!=='00:00':s.start<'12:00'&&s.end>s.start);
   }).map(w=>w.id);
  }
  const slots=[24,24,31,31];
  const base=slots.map((day,i)=>detect(fromYear,day,i%2===0));
  const saved=S.rotations?.[fromYear];
  const picks=base.map((ids,i)=>ids.length===1?ids[0]:ids.length===0&&season.includes(saved?.[i])?saved[i]:'');
  for(const k of [1,3])if(picks[k]&&(picks[0]===picks[k]||picks[2]===picks[k]||k===3&&picks[1]===picks[k]))picks[k]='';
  const vacancy=new Map();
  for(const r of rows)for(const d of r.vacation)vacancy.set(d,[...(vacancy.get(d)||[]),r.w.id]);
  const concurrent=[...vacancy].filter(([,ids])=>ids.length>1).sort();
  panel.innerHTML=`<section class="card"><h3>Rotación de Navidad</h3>
  <small>Desde ${y} · Noche del 24 → mañana del 24 → noche del 31 → descanso en ambas fechas → mañana del 31. Con más de cinco personas se amplía el descanso.</small>
  ${season.length<5?'<p>Se necesitan al menos cinco vigilantes activos en diciembre para reservar un descanso completo.</p>':`
  <h4>Punto de partida · ${fromYear}</h4>
  <small>Comprueba las asignaciones del cuadrante anterior. Si faltan datos, elige los dos turnos de noche. Las mañanas vacías se reparten por orden de equipo.</small>
  <div class="job-pair">${planRoles.map((label,i)=>`<label>${label}<select data-seed="${i}"><option value="">${i%2?'Por orden':'Elegir'}</option>${people.map(w=>`<option value="${esc(w.id)}" ${picks[i]===w.id?'selected':''}>${names(w.id)}</option>`).join('')}</select></label>`).join('')}</div>
  <button class="btn sec" id="hf-store">Guardar referencia</button><div id="hf-cycle"></div>`}</section>
  <section class="card"><h3>Vacaciones · ${y}</h3>
  ${rows.map(r=>`<details><summary>${names(r.w.id)} · ${r.vacation.length} días</summary>
   <small>${r.vacation.filter(d=>d<=todayStr()).length} hasta hoy · ${r.w.leave?.[y]!=null?n1(r.w.leave[y]-r.vacation.length)+' por asignar':'Sin cupo en la ficha'}</small>
   <p>${r.vacation.map(d=>dateShort(d).slice(0,5)).join(' · ')||'Sin vacaciones programadas'}</p></details>`).join('')}
  <details><summary>Coincidencias · ${concurrent.length} días</summary>${concurrent.map(([d,ids])=>`<p>${dateShort(d)} · ${ids.map(names).join(', ')}</p>`).join('')}</details>
  <form id="hf-leave"><label>Vigilante<select name="who">${options(S.me)}</select></label>
  <div class="job-pair"><label>Desde<input type="date" name="from" min="${y}-01-01" max="${y}-12-31" required></label><label>Hasta<input type="date" name="to" min="${y}-01-01" max="${y}-12-31" required></label></div>
  <button class="btn sec">Revisar vacaciones</button></form><div id="hf-check"></div></section>
  <section class="card"><h3>Reparto de festivos</h3>
  <small>Por cada fecha, primero quien tiene menos festivos asignados este año. En empate, se da prioridad a quien no trabajó esa fecha el año anterior y tiene menos fines de semana.</small>
  ${[...new Set(S.config.holidays)].filter(d=>d.startsWith(y+'-')).sort().map(d=>{
   const duty=rows.filter(r=>r.festive.includes(d));
   const previous=iso(y-1,+d.slice(5,7),+d.slice(8));
   const past=r=>Number(shiftBy(codeOn(r.w.id,previous))?.kind==='work');
   const free=rows.filter(r=>shiftBy(codeOn(r.w.id,d))?.kind==='off'&&!homeJobs(d).some(j=>j.id===r.w.id&&j.start<+new Date(addDays(d,1)+'T00:00')&&j.end>+new Date(d+'T00:00')))
    .sort((a,b)=>a.festive.length-b.festive.length||past(a)-past(b)||a.weekends.length-b.weekends.length);
   return `<details><summary>${dateShort(d)} · ${duty.length} VS</summary><p>Trabajan · ${duty.map(r=>names(r.w.id)).join(', ')||'Sin asignar'}</p>
   <small>Prioridad entre libres confirmados · ${free.map(r=>names(r.w.id)+' ('+r.festive.length+')').join(', ')||'Nadie confirmado'}. Revisa el descanso para el turno concreto.</small></details>`;
  }).join('')||'<p>Añade festivos en Ajustes → Turnos y cómputo.</p>'}</section>`;
  function preview(box,edits,description,notes=[],blocked=false){
   const conflicts=editConflicts(edits),risk=riskOf(edits);
   const alerts=[...notes,...conflicts,...risk.issues];
   box.innerHTML=`<h4>${description}</h4><p>${edits.length} cambios · ${alerts.length} avisos</p>
   ${alerts.map(t=>'<p class="warn">'+esc(t)+'</p>').join('')}
   ${edits.map(c=>`<div class="chg">${names(c.wid)} · ${dateShort(c.date)} · ${esc(c.from||'—')} → ${esc(c.to)}</div>`).join('')}
   ${edits.length&&!blocked&&!conflicts.length?'<button class="btn">Confirmar cambios</button>':''}`;
   const btn=box.querySelector('button');
   if(btn)btn.onclick=()=>{
    if(edits.some(c=>codeOn(c.wid,c.date)!==c.from))return alert('El cuadrante ha cambiado. Revisa la propuesta de nuevo.');
    if(!confirm('¿Aplicar estos cambios al cuadrante? Se conservará una versión anterior.'))return;
    saveVersion(description);edits.forEach(c=>putCell(c.wid,c.date,c.to));recordEdits(edits);save();render();closeSheet();
   };
  }
  const form=$('#hf-leave');
  form.oninput=()=>$('#hf-check').replaceChildren();
  form.onsubmit=e=>{
   e.preventDefault();
   const {who:id,from,to}=Object.fromEntries(new FormData(form)),days=rangeDays(from,to);
   if(!days.length)return alert('Revisa el orden de las fechas.');
   if(!shiftBy('V')||days.some(d=>!enrolled(id,d)))return alert('Comprueba el código V y los meses activos de la ficha.');
   const r=rows.find(x=>x.w.id===id),edits=days.map(date=>({date,wid:id,from:codeOn(id,date),to:'V'})).filter(c=>c.from!=='V');
   const notes=[],limit=r.w.leave?.[y],total=r.vacation.length+edits.length;
   if(limit!=null&&total>limit)notes.push('Supera el cupo de '+limit+' días.');
   const candidates=team.filter(w=>days.every(d=>included(w,d.slice(0,7)))).map(w=>{
    const past=days.map(d=>codeOn(w.id,fromYear+d.slice(4))).filter(Boolean);
    const already=rows.find(x=>x.w.id===w.id).vacation.length;
    return {w,past:past.filter(c=>c==='V').length,known:past.length===days.length,already};
   }).sort((a,b)=>a.past-b.past||a.already-b.already);
   const coinc=edits.filter(c=>vacancy.has(c.date)).length;
   if(coinc)notes.push(coinc+' días coinciden con otras vacaciones.');
   const jobs=homeJobs(from).filter(j=>j.id===id&&j.date<from&&j.end>+new Date(from+'T00:00'));
   const overlaps=jobs.length||(S.external||[]).some(j=>j.owner===id&&usableJob(j)&&j.date>=from&&j.date<=to);
   if(overlaps)notes.push('Revisa el turno nocturno anterior o los servicios externos que coinciden.');
   const absent=edits.some(c=>shiftBy(c.from)?.kind==='absence');
   if(absent)notes.push('Ya hay otra ausencia. Corrígela antes de asignar vacaciones.');
   preview($('#hf-check'),edits,'Vacaciones · '+total+' días en total',notes,absent||!!overlaps);
   const complete=candidates.filter(r=>r.known);
   $('#hf-check').insertAdjacentHTML('afterbegin',`<section class="goal-box"><strong>Prioridad de vacaciones</strong>
    <small>Primero quienes disfrutaron menos días en estas fechas el año anterior. En empate, quienes llevan menos días asignados este año.</small>
    ${complete.map(r=>`<p>${names(r.w.id)} · ${r.past} entonces · ${r.already} este año</p>`).join('')}
    ${candidates.some(r=>!r.known)?'<small>Sin histórico completo · '+candidates.filter(r=>!r.known).map(r=>names(r.w.id)).join(', ')+'</small>':''}</section>`);
  };
  if(season.length<5)return;
  const seeds=()=>Array.from(panel.querySelectorAll('[data-seed]'),el=>el.value);
  const cycle=$('#hf-cycle');
  function project(){
   const selected=seeds();
   if(!selected[0]||!selected[2]){cycle.textContent='Falta indicar quién hizo cada noche.';return;}
   if([0,2].some(i=>base[i].length>1)){cycle.textContent='Hay varias noches asignadas en una misma fecha. Revisa el año anterior.';return;}
   if(base.some((ids,i)=>i%2===0&&ids.length&&!ids.includes(selected[i]))){cycle.textContent='Las noches no coinciden con el cuadrante de partida. Revisa los datos.';return;}
   let years;
   try{years=season.map((_,i)=>rotate(season,selected,i+1));}
   catch(e){cycle.textContent=e.message;return;}
   cycle.innerHTML=years.map(({roles,rest},i)=>`<details ${i?'':'open'}><summary>${y+i} · Propuesta</summary>
   ${roles.map((id,k)=>`<div class="pay-row"><span>${planRoles[k]}</span><b>${names(id)}</b></div>`).join('')}
   <p>Descansa · ${rest.map(names).join(', ')}</p></details>`).join('')+
   `<small>Proyección con la plantilla de ${y}. Solo se aplica el primer año, previa revisión. Los demás son orientativos.</small>
    <button class="btn sec" id="hf-preview">Revisar 24 y 31 de ${y}</button><div id="hf-result"></div>`;
   $('#hf-preview').onclick=()=>{
    const edits=[],notes=[],{roles}=years[0];
    let blocked=false;
    const day=shiftBy('D12'),night=shiftBy('N12');
    if(!day||!night||day.kind!=='work'||night.kind!=='work'||day.start!==night.end||day.end!==night.start||night.end>=night.start||!shiftBy('L'))return alert('Se necesitan los turnos complementarios D12 y N12 y el código L.');
    for(const d of [24,31]){
     const date=iso(y,12,d),i=d===24?0:2;
     const jobs=homeJobs(date),start=+new Date(date+'T00:00'),end=+new Date(addDays(date,1)+'T00:00');
     for(const id of season){
      if(years[0].rest.includes(id)&&jobs.some(j=>j.id===id&&(j.external||j.date!==date)&&j.start<end&&j.end>start)){
       blocked=true;notes.push(dateShort(date)+' · El descanso completo de '+wname(team.find(w=>w.id===id))+' coincide con otra jornada. Revisa la noche anterior y otros servicios.');
      }
      const from=codeOn(id,date),to=roles[i]===id?'N12':roles[i+1]===id?'D12':'L';
      if(shiftBy(from)?.kind==='absence'){
       if(to!=='L'){blocked=true;notes.push(dateShort(date)+' · '+wname(team.find(w=>w.id===id))+' tiene una ausencia.');}
       continue;
      }
      if(from!==to)edits.push({wid:id,date,from,to});
     }
    }
    if(workWarnings(edits).length)blocked=true;
    if(blocked)notes.push('Resuelve los conflictos antes de aplicar esta rotación.');
    preview($('#hf-result'),edits,'Rotación de Navidad · '+y,notes,blocked);
   };
   return true;
  }
  panel.querySelectorAll('[data-seed]').forEach(s=>s.onchange=project);
  $('#hf-store').onclick=()=>{
   if(!project())return;
   (S.rotations??={})[fromYear]=seeds();save();$('#hf-store').textContent='Referencia guardada';
  };
  project();
 }
 $('#hf-prev').onclick=()=>{if(y>1901){y--;draw();}};
 $('#hf-next').onclick=()=>{if(y<2190){y++;draw();}};
 draw();
}

function planningSheet(){
  const [year,month]=planningMonth().split('-').map(Number);
  const groups=[
    ['Editar turnos',[
      ['series','relay','Copiar y crear secuencias','Repetir turnos en uno o varios meses'],
      ['swap','relay','Cambio de turno','Intercambio o sustitución con registro'],
      ['whatsapp','message','Preparar WhatsApp','Compartir el cuadrante o los cambios']
    ]],
    ['Gestionar equipo',[
      ['holiday-plan','calendar','Vacaciones y festivos','Rotación de Navidad y reparto del año'],
      ...(workers().length?[['roster','person','Vigilantes por mes','Elegir quién participa sin borrar fichas']]:[]),
      ...(workers().length>1?[['order-team','relay','Ordenar vigilantes','Mover filas completas en todos los meses']]:[]),
      ['newVS','person','Añadir vigilante','Crear ficha y asignar turnos']
    ]],
    ['Comprobar cuadrante',[
      ['review','check','Cobertura y descansos','Revisar huecos y descansos del mes'],
      ['balance','person','Equidad del equipo','Comparar horas, noches y fines de semana'],
      ['substitute','shifts','Buscar sustitutos','Consultar disponibilidad y horas']
    ]]
  ];
  sheet(`<h2>Equipo y revisión</h2>${me()&&!monthTeam(planningMonth()).length?`<button class="btn sec" data-a="my-hours" data-period="${planningMonth()}">Mis horas</button><button class="btn sec" data-a="games" data-date="${planningMonth()}">Mis partidos de fútbol</button>`:''}<p class="muted">${MES[month-1]} ${year} · ${monthTeam(planningMonth()).length} VS · Cómputo de ${n1(compFor(year,month))} h</p>
    ${groups.map(([label,items])=>`<h3>${label}</h3><div class="plan-menu">${items.map(([action,icon,title,detail])=>`
      <button data-a="${action}">${uiIcon(icon)}<span><strong>${title}</strong><small>${detail}</small></span>›</button>`).join('')}</div>`).join('')}`);
}

function monthlyEditor(id=V.f,period=planningMonth()){
  planner??={stack:[],period};
  planner.period=period;
  const team=monthTeam(period),w=team.find(x=>x.id===id)||team[0];
  if(!w)return rosterSelection(...period.split('-').map(Number));

  const [y,m]=period.split('-').map(Number);
  const original=cells(y,m,w.id),draft=original.slice(),stack=[],redo=[];
  function remember(){stack.push(draft.slice());redo.length=0;}
  function timeline(){
    const states=[...stack,draft,...redo.slice().reverse()];
    if(states.length===1)return '';
    return '<h3>Historial de esta edición</h3>'+states.map((state,j)=>{
      const prior=states[j-1];
      const changed=prior?state.flatMap((c,i)=>prior[i]===c?[]:['Día '+(i+1)+' · '+(prior[i]||'—')+' → '+(c||'—')]):[];
      const title=j?changed.slice(0,2).join(', ')+(changed.length>2?' y '+(changed.length-2)+' más':''):'Al abrir el mes';
      return `<button class="btn sec sm" data-revision="${j}" ${j===stack.length?'disabled':''}>${j===stack.length?'Actual · ':''}${esc(title)}</button>`;
    }).reverse().join('');
  }
  const total=row=>monthHours(row,y,m,S.shifts,S.config).total;
  const changes=()=>draft.flatMap((to,i)=>original[i]===to?[]:[{wid:w.id,date:iso(y,m,i+1),from:original[i],to}]);
  const options=S.shifts.map(s=>`<option value="${esc(s.code)}">${esc(s.code)} · ${esc(s.name)} ${s.start?esc(s.start+'–'+s.end):''}</option>`).join('');
  const picker=(id,label,value)=>`<label>${label}<select id="${id}">${draft.map((_,j)=>`<option value="${j}" ${j===value?'selected':''}>Día ${j+1}</option>`).join('')}</select></label>`;
  sheet(`<h2>Planificación</h2>
    <div class="roster-pick"><button class="btn sec" id="prev-plan" aria-label="Mes anterior">‹</button>
    <b>${MES[m-1]} ${y}</b><button class="btn sec" id="next-plan" aria-label="Mes siguiente">›</button></div>
    <select aria-label="Vigilante" id="plan-vs">${team.map(x=>`<option value="${esc(x.id)}" ${x===w?'selected':''}>${esc(wname(x))}</option>`).join('')}</select>
    <div class="planner-actions"><button class="btn sec sm" id="plan-back">Equipo y revisión</button>
    <button class="btn sec sm" id="plan-pair">Intercambiar casillas</button>
    ${me()?'<button class="btn sec sm" id="plan-hours">Mis horas</button><button class="btn sec sm" id="plan-games">Mis partidos</button>':''}</div>
    <div class="row"><button class="btn sec sm sp" id="build-cycle">Crear secuencia</button><button class="btn sec sm sp" id="holiday-open">Vacaciones y festivos</button></div>
    <div id="brushes">${S.shifts.map(s=>`<button title="${esc(s.name)}" aria-label="${esc(s.name)}" data-brush="${esc(s.code)}">${pill(s.code)}</button>`).join('')}<button data-brush="">Borrar</button></div>
    <select aria-label="Turno para asignar" id="plan-code"><option value="" disabled selected>Toca un día o elige turno para pintar</option>${options}<option value="">Borrar turno</option></select>
    <div class="plan-days" id="plan-days"></div>
    <div class="row"><strong class="sp" id="plan-total" aria-live="polite"></strong><button class="btn sec sm" id="plan-undo">Deshacer</button><button class="btn sec sm" id="plan-redo">Rehacer</button></div>
    <button class="btn" id="plan-save">Guardar cambios</button>
    <h3>Edición rápida</h3>
    <details id="plan-copy" class="card"><summary>Copiar y repetir turnos</summary>
    <div class="job-pair">${picker('copy-start','Copiar desde',0)}${picker('copy-end','Hasta',0)}</div>
    <div class="job-pair">${picker('paste-start','Pegar desde',1)}${picker('paste-end','Hasta',draft.length-1)}</div>
    <label class="chk"><input type="checkbox" checked id="copy-empty"> Solo en días vacíos</label>
    <p class="muted" id="copy-info"></p><button class="btn" id="apply-copy">Aplicar al calendario</button></details>
    <button class="btn sec sm" id="plan-fill">Marcar huecos como libres</button>


    <details class="card"><summary>Original y cambios guardados</summary>
      <button class="btn sec sm" id="plan-base">Guardar como original de este VS</button>
      <button class="btn sec sm" id="month-base">Guardar como original de todo el equipo</button>
      ${S.lastAction?'<button class="btn sec sm" id="last-undo">Deshacer último cambio guardado</button>':''}
    </details>
    <details class="plan-log"><summary>Revisión y cambios</summary><div id="plan-summary"><div id="plan-review"></div><div id="plan-history"></div></div></details>`);
  const log=$('.plan-log'),history=$('#plan-history');
  log.ontoggle=()=>{if(log.open)history.innerHTML=timeline();};
  $('#plan-summary').onclick=e=>{
    const button=e.target.closest('[data-revision]');
    if(!button)return;
    const index=Number(button.dataset.revision);
    const states=[...stack,draft.slice(),...redo.slice().reverse()];
    stack.splice(0,stack.length,...states.slice(0,index));
    redo.splice(0,redo.length,...states.slice(index+1).reverse());
    draft.splice(0,draft.length,...states[index]);draw();
  };
  const box=$('#sheetbox'),select=$('#plan-code');
  const discard=()=>!changes().length||confirm('¿Descartar los cambios sin guardar?');
  box.allowClose=discard;
  $('#build-cycle').onclick=()=>{
    if(changes().length)return alert('Guarda o deshaz los cambios antes de crear la secuencia.');
    seriesSheet(w.id,true);
  };
  if($('#plan-hours'))$('#plan-hours').onclick=()=>{
    if(changes().length)return alert('Guarda o deshaz los turnos antes de abrir Mis horas.');
    personalHours(period);
  };
  if($('#plan-games'))$('#plan-games').onclick=()=>{
    if(changes().length)return alert('Guarda o deshaz los cambios de turnos antes de abrir los partidos.');
    footballEditor(period);
  };
  $('#plan-pair').onclick=()=>{
    if(changes().length)return alert('Guarda o deshaz los cambios antes de intercambiar casillas.');
    pairPlanner(w.id,y,m);
  };
  $('#holiday-open').onclick=()=>{
    if(changes().length)return alert('Guarda o deshaz los cambios antes de abrir el planificador.');
    holidayPlanner(y);
  };
  $('#plan-back').onclick=()=>{
    if(changes().length)return alert('Guarda o deshaz los cambios antes de abrir las herramientas.');
    planningSheet();
  };
  $('#plan-vs').onchange=e=>{if(discard())monthlyEditor(e.target.value,period);else e.target.value=w.id;};
  for(const [key,step] of [['prev',-1],['next',1]]){
    $('#'+key+'-plan').onclick=()=>{
      if(!discard())return;
      const next=new Date(y,m-1+step,1);
      shareMonth(next.getFullYear(),next.getMonth()+1);
      render();monthlyEditor(w.id,mkey(V.y,V.m));
    };
  }
  function draw(){
    const edits=changes();
    $('#plan-days').innerHTML='LMXJVSD'.split('').map(l=>'<b>'+l+'</b>').join('')+draft.map((code,i)=>{
      const s=shiftBy(code);
      return `<button data-index="${i}" aria-label="Día ${i+1}, ${esc(s?.name||code||'sin turno')}" class="${code!==original[i]?'modified':''}" style="${i===0?'grid-column:'+((dow(y,m,1)+6)%7+1):''}">${i+1}<strong style="${s?'background:'+s.color+';color:'+shiftInk(s.color):''}">${esc(code||'–')}</strong></button>`;
    }).join('');
    $('#plan-total').textContent=total(original)+' → '+total(draft)+' h · '+edits.length+(edits.length===1?' cambio':' cambios');
    copyPreview();
    $('#plan-undo').disabled=!stack.length;$('#plan-redo').disabled=!redo.length;
    $('#plan-save').disabled=!edits.length;
    $('#plan-fill').disabled=!draft.some(c=>!c)||!shiftBy('L');
    $('#plan-base').disabled=!draft.some((c,j)=>c!==referenceCode(w,iso(y,m,j+1)))&&!edits.length;
    const collisions=editConflicts(edits);
    if(collisions.length)$('#plan-save').disabled=true;
    const issues=planningIssues(w.id,y,m,(yy,mm,id)=>yy===y&&mm===m?draft:cells(yy,mm,id));
    $('.plan-log summary').textContent='Revisión · '+(issues.length+collisions.length)+' avisos · '+edits.length+' cambios';
    if(collisions.length)$('.plan-log').open=true;
    if($('.plan-log').open)$('#plan-history').innerHTML=timeline();
    $('#plan-review').innerHTML=collisions.map(c=>`<p class="warn">Solapamiento · ${esc(c)}</p>`).join('')+issues.map(i=>`<div class="chg">⚠ Día ${i.day} · ${esc(i.msg)}</div>`).join('')+
      edits.map(c=>`<div class="chg">Día ${+c.date.slice(-2)} · ${esc(c.from||'—')} → ${esc(c.to||'—')}</div>`).join('');
  }
  $('#plan-days').onclick=e=>{
    const button=e.target.closest('button');
    if(!button)return;
    if(select.selectedIndex===0){
      if(changes().length)return alert('Guarda los cambios antes de abrir un día.');
      return editCell(w.id,iso(y,m,+button.dataset.index+1));
    }
    const i=+button.dataset.index,to=select.value||null;
    if(draft[i]===to)return;
    remember();draft[i]=to;draw();
  };
  select.setCustomValidity('Elige un turno o la opción de borrar.');
  select.onchange=()=>{
    select.setCustomValidity('');
    for(const b of $('#brushes').children)b.setAttribute('aria-pressed',String(b.dataset.brush===select.value));
  };
  $('#brushes').onclick=e=>{
    const b=e.target.closest('[data-brush]');
    if(!b)return;
    select.selectedIndex=b.dataset.brush?S.shifts.findIndex(s=>s.code===b.dataset.brush)+1:select.length-1;
    select.onchange();
  };
  function copyPreview(){
    const [a,b,c,d]=['copy-start','copy-end','paste-start','paste-end'].map(id=>+$('#'+id).value);
    const pattern=draft.slice(a,b+1),pending=[];
    if(pattern.length)for(let j=c;j<=d;j++){
      const code=pattern[(j-c)%pattern.length];
      if(code&&draft[j]!==code&&(!draft[j]||!$('#copy-empty').checked))pending.push([j,code]);
    }
    $('#apply-copy').disabled=!pending.length;
    $('#copy-info').textContent=a>b||c>d?'Revisa el orden de los días.':
      'Secuencia · '+pattern.map(x=>x||'–').join(' → ')+' · '+pending.length+' cambios. Los huecos de origen no borran turnos.';
    return pending;
  }
  $('#plan-copy').onchange=e=>{
    if(e.target.id==='copy-start')$('#copy-end').value=e.target.value;
    copyPreview();
  };
  $('#apply-copy').onclick=()=>{
    const pending=copyPreview();
    if(!pending.length)return;
    const count=pending.filter(([j])=>draft[j]).length;
    if(count&&!confirm('¿Sustituir '+count+' turnos ya asignados?'))return;
    remember();
    pending.forEach(([j,code])=>draft[j]=code);
    $('#plan-copy').open=false;
    draw();
  };
  $('#plan-fill').onclick=()=>{
    const count=draft.filter(c=>!c).length;
    if(!confirm(`¿Marcar como libres los ${count} días sin turno de ${wname(w)} en ${MES[m-1]} ${y}? Comprueba que no falten turnos por cargar.`))return;
    remember();
    draft.forEach((c,j)=>{if(!c)draft[j]='L';});draw();
  };
  function replay(source,dest){
    if(!source.length)return;
    dest.push(draft.slice());draft.splice(0,draft.length,...source.pop());draw();
  }
  $('#plan-undo').onclick=()=>replay(stack,redo);
  $('#plan-redo').onclick=()=>replay(redo,stack);
  $('#plan-save').onclick=()=>commit(false);
  $('#plan-base').onclick=()=>commit(true);
  $('#month-base').onclick=()=>{
    if(changes().length)return alert('Guarda o deshaz los cambios de esta edición antes de continuar.');
    if(!confirm(`¿Usar ${MES[m-1]} ${y} como original para los ${team.length} vigilantes? Se conserva el PDF.`))return;
    saveVersion('Antes de actualizar la referencia '+period);
    for(const member of team){
      member.reference??={};
      member.reference[period]={cells:cells(y,m,member.id),imported:false};
    }
    S.lastAction={type:'version',ts:S.history[0].ts};
    save();closeSheet();render();
  };
  if($('#last-undo'))$('#last-undo').onclick=()=>{
    if(changes().length)return alert('Guarda o deshaz esta edición antes de recuperar la anterior.');
    if(undoLatest())closeSheet();
  };
  function commit(asBase){
    const edits=changes();
    if((!edits.length&&!asBase)||!allowEdits(edits))return;
    if(asBase&&!confirm(`¿Guardar el calendario de ${wname(w)} de ${MES[m-1]} ${y} como referencia? Se guardarán las ediciones y se quitarán sus marcas de cambio. El PDF se conserva.`))return;
    if(asBase&&cells(y,m,w.id).some((c,i)=>c!==original[i]))return alert('El mes ha cambiado. Vuelve a abrirlo.');
    if(edits.some(c=>codeOn(w.id,c.date)!==c.from))return alert('El cuadrante ha cambiado. Vuelve a abrir el mes.');
    saveVersion('Antes de editar '+MES[m-1]+' '+y);
    edits.forEach(c=>putCell(c.wid,c.date,c.to));
    if(edits.length)recordEdits(edits);
    if(asBase){
      w.reference??={};w.reference[period]={cells:draft.slice(),imported:false};
      S.lastAction={type:'version',ts:S.history[0].ts};
    }
    Object.assign(V,{y,m,mode:'mes',f:'all',date:iso(y,m,1)});
    box.allowClose=null;save();closeSheet();render();
    $('#content-scroll').scrollTop=0;
  };
  draw();
}
function reviewMonth(){
  const [year,month]=planningMonth().split('-').map(Number);
  const team=monthTeam(planningMonth());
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
  S.edits.unshift({ts:Date.now(),changes:edits});S.lastAction=S.edits[0];
  S.edits=S.edits.slice(0,100);
}
function messageChanges(month){
  const records=[...S.swaps,...(S.edits||[])].filter(r=>!r.undone).sort((a,b)=>b.ts-a.ts);
  const latest=new Map();
  const team=new Map(monthTeam(month).map(w=>[w.id,w]));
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
  let rows=[],generated='',previousMonth=month.value,previousKind=kind.value,copied=null;
  $('#sheetbox').allowClose=()=>draft.value===generated||draft.value===copied||confirm('¿Descartar el mensaje editado sin copiarlo?');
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
    try{const text=draft.value;await navigator.clipboard.writeText(text);copied=text;status.textContent='Mensaje copiado.';}
    catch{draft.focus();draft.select();status.textContent='Texto seleccionado. Usa la opción Copiar del dispositivo.';}
  };
  open.onclick=()=>{
    const url='https://wa.me/?text='+encodeURIComponent(draft.value.trim());
    if(url.length>7500){status.textContent='Mensaje largo. Usa Copiar y pégalo en WhatsApp.';return;}
    window.open(url,'_blank','noopener,noreferrer');
  };
  update({target:month});
}

function serviceTabs(){
  return `<nav class="job-tabs roster-nav" aria-label="Cuadrante">${['Indra','Otros servicios'].map((name,i)=>`<button data-a="job-view" data-job="${i}" aria-pressed="${!!V.external===!!i}">${name}</button>`).join('')}
    <button data-a="planning">Planificación</button><button data-a="team">Equipo</button>
    </nav>`;
}
function rosterHeader(actions=''){
 return sectionHeader('Cuadrante',actions)+serviceTabs()+`
  <div class="roster-links">
    <button data-a="jump" data-key="stats">${uiIcon('stats')}Estadísticas</button>
    <button data-a="files">${uiIcon('folder')}Archivos</button>
  </div>`;
}
function outsideConflict(x,rows,read=codeOn){
  const [a,b]=interval('external',x.date,{...x,kind:'work'});
  const hits=other=>other&&a<other[1]&&other[0]<b;
  for(const d of [-1,0,1]){
    const date=addDays(x.date,d);
    if(hits(interval(read(x.owner,date),date)))return 'Coincide con un turno de Indra';
  }
  if(rows.some(r=>usableJob(r)&&r.id!==x.id&&r.owner===x.owner&&hits(interval('external',r.date,{...r,kind:'work'}))))return 'Coincide con otro servicio';
  return '';
}
function outsideMonth(y,m,owner=S.me){
  const rows=(S.external||[]).filter(r=>usableJob(r)&&r.owner===owner);
  const cfg={...S.config,nightStart:S.pay.nightStart,nightEnd:S.pay.nightEnd};
  return rows.filter(r=>r.date.startsWith(mkey(y,m)+'-')).sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start)).map(r=>{
    const t=breakdown(r,r.date,cfg);
    return {...r,conflict:outsideConflict(r,rows),hours:t.total/60,night:t.night/60,fin:(S.pay.festCrit==='natural'?t.festiveNat:t.festive)/60};
  });
}
// Los archivos antiguos solo indicaban el mes. La ficha activa conserva sus ajustes.
function assignLegacyMonths(state){
  if(!state.me)return;
  for(const mm of Object.values(state.payM)){
    const {matches,adjustments,pFer,pRia,rateFer,rateRia,...legacy}=mm;
    if(Object.keys(legacy).length){
      mm.adjustments??={};
      mm.adjustments[state.me]={...legacy,...adjustments?.[state.me]};
      for(const field of Object.keys(legacy))delete mm[field];
    }
    if(pFer!=null||pRia!=null){
      mm.matches??={};
      mm.matches[state.me]??={pFer,pRia,rateFer,rateRia};
      for(const field of ['pFer','pRia','rateFer','rateRia'])delete mm[field];
    }
  }
}
function adjustmentsFor(key,owner=S.me){
  return S.payM[key]?.adjustments?.[owner]||{};
}
function football(key){
  const mm=S.payM[key]||{};
  const data=mm.matches?.[S.me]||{};
  return {pFer:+data.pFer||0,pRia:+data.pRia||0,rateFer:data.rateFer??70,rateRia:data.rateRia??90};
}
function footballEditor(key){
  const [y,m]=key.split('-').map(Number),f=football(key),owner=S.me;
  const plus=outsideMonth(y,m).filter(x=>!x.conflict&&x.plus>0);
  const payDate=addDays(iso(y,m,daysInMonth(y,m)),S.pay.venc?1:0);
  sheet(`<h2>Partidos · ${MES[m-1]} ${y}</h2><p>${esc(wname(me()))} · Nómina de ${MES[+payDate.slice(5,7)-1]} ${payDate.slice(0,4)}</p><form id="games">
    ${['Fer','Ria'].map(k=>`<h3>${k==='Fer'?'Ferrol':'Riazor'}</h3>
    <div class="job-pair"><label>Partidos<input type="number" inputmode="numeric" name="p${k}" min="0" max="999" step="1" value="${f['p'+k]}"></label>
    <label>€ por partido<input type="number" inputmode="decimal" name="rate${k}" required min="0" max="99999" step=".01" value="${f['rate'+k]}"></label></div>`).join('')}
    <h3 class="earned" id="game-total"></h3>
    <p class="muted">Solo se suma el plus. No registres los partidos como turnos ni añadas horas.</p>
    ${plus.length?`<p class="warn">Ya hay pluses en turnos. Comprueba que sean distintos.</p>${plus.map(x=>`<p>${dateShort(x.date)} · ${esc(x.name)} · ${eur(x.plus)}</p>`).join('')}`:''}
    <button class="btn">Guardar partidos</button></form>`);
  const form=$('#games');
  let dirty=false;
  $('#sheetbox').allowClose=()=>!dirty||confirm('¿Descartar los partidos sin guardar?');
  form.addEventListener('input',()=>{dirty=true;});
  const read=()=>Object.fromEntries([...new FormData(form)].map(([key,v])=>[key,Number(v)]));
  form.oninput=()=>{const v=read();$('#game-total').textContent='Plus bruto · '+eur(v.pFer*v.rateFer+v.pRia*v.rateRia);};
  form.oninput();
  form.onsubmit=e=>{
    e.preventDefault();
    const data=read();
    if(plus.length&&(data.pFer||data.pRia)&&!confirm('¿Confirmas que los pluses de los turnos no incluyen estos partidos?'))return;
    const mm=S.payM[key]??={};
    mm.matches??={};
    mm.matches[owner]=data;dirty=false;
    delete mm.pFer;delete mm.pRia;
    Object.assign(V,{y,m,mode:'mes',date:iso(y,m,1),external:!!V.external});
    save();closeSheet();render();
  };
}
function outsideView(){
  const {y,m}=V,owner=me();
  const head=rosterHeader(owner?'<button class="btn sm" data-a="outside-edit">+ Turno</button>':'');
  if(!owner)return head+'<div class="card">Selecciona tu ficha en Ajustes → Mi perfil para registrar tus servicios extraordinarios.</div>';

  const f=football(mkey(y,m)),count=f.pFer+f.pRia;
  const rows=outsideMonth(y,m),valid=rows.filter(x=>!x.conflict);
  const sum=k=>n1(valid.reduce((s,x)=>s+x[k],0));
  const payDate=addDays(iso(y,m,daysInMonth(y,m)),S.pay.venc?1:0).slice(0,7);
  const days=Array.from({length:daysInMonth(y,m)},(_,i)=>{
    const date=iso(y,m,i+1),matches=rows.filter(x=>x.date===date);
    return `<button data-a="${matches.length===1?'outside-edit':'outside-day'}" data-id="${esc(matches[0]?.id)}" data-date="${date}" class="${matches.length?'modified':''}" style="${i?'':'grid-column:'+((dow(y,m,1)+6)%7+1)}">${i+1}<strong>${matches.some(x=>x.conflict)?'⚠':matches.length?n1(matches.reduce((s,x)=>s+x.hours,0))+'h':'·'}</strong></button>`;
  }).join('');
  return head+`<section class="card"><div class="roster-pick"><button class="btn sec" data-a="mm" data-d="-1" aria-label="Mes anterior">‹</button><b>${MES[m-1]} ${y}</b><button class="btn sec" data-a="mm" data-d="1" aria-label="Mes siguiente">›</button></div>
  <p class="muted">${esc(wname(owner))}</p>
  <h3>Turnos por horas</h3><p class="muted">Toca un día para añadir o editar un turno.</p>
  <div class="plan-days">${[...'LMXJVSD'].map(x=>'<b>'+x+'</b>').join('')}${days}</div>
  <b>${sum('hours')} h extra · ${sum('night')} h nocturnas · ${sum('fin')} h festivas</b>
  <p class="muted">Se pagan como extras desde la primera hora. No repitas estas horas en los ajustes de nómina.</p>
  </section>
  <section class="card"><h3>Partidos de fútbol</h3>
  ${count?`<div class="pay-row"><span>Ferrol · ${f.pFer} × ${eur(f.rateFer)}</span><b>${eur(f.pFer*f.rateFer)}</b></div>
  <div class="pay-row"><span>Riazor · ${f.pRia} × ${eur(f.rateRia)}</span><b>${eur(f.pRia*f.rateRia)}</b></div>`:''}
  <button class="btn" data-a="games" data-date="${mkey(y,m)}">${count?'Editar partidos · '+eur(f.pFer*f.rateFer+f.pRia*f.rateRia):'Añadir partidos'}</button>
  <p class="muted">Solo plus económico. No añadas estos partidos al calendario.</p>
  ${PYEARS.includes(+payDate.slice(0,4))?`<button class="btn sec sm" data-a="outside-pay" data-date="${payDate}">Ver nómina de ${MES[+payDate.slice(5)-1]} ${payDate.slice(0,4)} ›</button>`:'Sin tabla para el mes de cobro.'}</section>
  ${rows.map(r=>`<button class="card job-row" data-a="outside-edit" data-id="${esc(r.id)}"><span class="sp"><b>${+r.date.slice(8)} · ${esc(r.name)}</b><small>${r.start}–${r.end}${r.end<r.start?' (+1 día)':''} · ${r.km} km · ${r.armed===true?'Con arma':'Sin arma'}</small>${r.conflict?`<small class="warn">${r.conflict}. Excluido de nómina.</small>`:''}</span><b>${n1(r.hours)} h ›</b></button>`).join('')||'<p class="muted">Sin turnos externos con horario este mes.</p>'}`;
}
function outsideEdit(id,date){
  const rows=S.external??=[],owner=S.me;
  if(!me())return;
  const old=rows.find(x=>x.owner===owner&&x.id===id);
  const x=old||{date:date||(todayStr().startsWith(mkey(V.y,V.m))?todayStr():iso(V.y,V.m,1)),start:'07:00',end:'15:00'};
  const presets=S.shifts.filter(s=>s.kind==='work'&&s.start&&s.end);
  sheet(`<h2>${old?'Editar turno':'Nuevo turno'} · Otros servicios</h2>
    <form id="job-form"><label>Servicio o centro<input required maxlength="70" id="job-name" list="job-sites" value="${esc(x.name)}" placeholder="Nombre del servicio"></label>
    <datalist id="job-sites">${[...new Set(rows.filter(r=>r.owner===owner).map(r=>r.name))].map(n=>`<option value="${esc(n)}"></option>`).join('')}</datalist>
    <label>Fecha de inicio<input required type="date" id="job-date" value="${x.date}"></label>
    <label>Horario<select id="job-preset"><option value="">Personalizado</option>${presets.map((s,i)=>`<option value="${i}" ${x.start===s.start&&x.end===s.end?'selected':''}>${esc(s.code)} · ${s.start}–${s.end}</option>`).join('')}</select></label>
    <div class="job-pair"><label>Entrada<input required type="time" id="job-start" value="${x.start}"></label><label>Salida<input required type="time" id="job-end" value="${x.end}"></label></div>
    <div class="job-pair"><label>Km a abonar<input type="number" step="0.01" min="0" inputmode="decimal" id="job-km" value="${x.km||''}"></label><label>Otro plus más (€)<input type="number" step="0.01" min="0" inputmode="decimal" id="job-plus" value="${x.plus||''}"></label></div>
    <label>Modalidad del turno<select id="job-armed"><option value="0">Sin arma</option><option value="1" ${x.armed===true?'selected':''}>Con arma</option></select></label>
    <p id="job-info" class="muted"></p><div class="row"><button class="btn sp">Guardar turno</button>${old?'<button type="button" class="btn bad" id="job-delete">Eliminar</button>':''}</div></form>`);
  const field=k=>$('#job-'+k);
  function read(){
    return {kind:'work',owner,armed:field('armed').value==='1',id:old?.id||'',name:field('name').value.trim(),date:field('date').value,start:field('start').value,end:field('end').value,km:+field('km').value,plus:+field('plus').value};
  }
  function update(){
    const r=read();
    field('info').textContent=r.end&&r.start&&r.start!==r.end?n1(shiftMinutes(r)/60)+' h extra'+(r.end<r.start?' · Termina al día siguiente':'')+' · Se asigna al mes de inicio.':'Revisa el horario.';
  }
  field('preset').onchange=e=>{
    if(e.target.value==='')return;
    const s=presets[+e.target.value];field('start').value=s.start;field('end').value=s.end;update();
  };
  for(const k of ['start','end'])field(k).oninput=()=>{field('preset').value='';update();};
  update();
  field('form').onsubmit=e=>{
    e.preventDefault();
    const r=read();
    if(!r.name||!usableJob(r))return alert('Completa el servicio y revisa el horario.');
    const conflict=outsideConflict(r,rows);
    if(conflict)return alert(conflict+'. Revisa la fecha y las horas.');
    const matches=football(r.date.slice(0,7));
    if(r.plus>0&&(matches.pFer||matches.pRia)&&(!old||old.plus!==r.plus||old.date!==r.date)&&!confirm('Este mes ya hay partidos de fútbol. ¿Confirmas que este plus es distinto?'))return;
    if(old)Object.assign(old,r);else rows.push({...r,id:uid()});
    [V.y,V.m]=r.date.split('-').map(Number);V.date=r.date;
    save();closeSheet();render();
  };
  if(old)field('delete').onclick=()=>{
    if(!confirm('¿Eliminar este turno y sus importes de la nómina?'))return;
    rows.splice(rows.indexOf(old),1);save();closeSheet();render();
  };
}
// El periodo visible se comparte sin alterar el criterio de mes vencido.
function shareMonth(y,m){
  if(!Number.isInteger(y)||!Number.isInteger(m)||m<1||m>12)return;
  const period=mkey(y,m),current=todayStr().slice(0,7);
  const day=Math.min(Number((V.date||todayStr()).slice(-2)),daysInMonth(y,m));
  Object.assign(V,{y,m,date:iso(y,m,day),summaryMonth:period===current?null:period});
  Object.assign(PV,{y,m,auto:period===current});
}
function syncPeriod(){
  if(V.mode==='dia'||V.mode==='semana'){
    V.date??=todayStr();
    [V.y,V.m]=V.date.split('-').map(Number);
  }else{
    const day=Math.min(Number((V.date||todayStr()).slice(-2)),daysInMonth(V.y,V.m));
    V.date=iso(V.y,V.m,day);
  }
}
function yearCalendar(w,y){
 const other=new Set((S.external||[]).filter(j=>j.owner===w.id&&usableJob(j)).map(j=>j.date));
 const used=new Set();
 const months=MES.map((name,i)=>{
  const m=i+1,codes=cells(y,m,w.id),first=(dow(y,m,1)+6)%7;
  const days=codes.map((code,d)=>{
   const date=iso(y,m,d+1),s=shiftBy(code),holiday=S.config.holidays.includes(date),extra=other.has(date);
   if(s)used.add(code);
   const desc=[dateShort(date),s?.name||code||'Sin turno',holiday?'Festivo':'',extra?'Otro servicio':''].filter(Boolean).join(' · ');
   return `<button data-a="year-day" data-w="${esc(w.id)}" data-date="${date}" aria-label="${esc(desc)}" title="${esc(desc)}" class="${holiday?'holiday':''} ${extra?'other':''}" ${date===todayStr()?'aria-current="date"':''}
    style="${d?'':'grid-column:'+(first+1)+';'}${s?'background:'+s.color+';color:'+shiftInk(s.color):''}">${d+1}</button>`;
  }).join('');
  return `<section class="mini-month"><button data-a="gomonth" data-m="${m}">${name} ›</button><div>${[...'LMXJVSD'].map(l=>'<small>'+l+'</small>').join('')}${days}</div></section>`;
 }).join('');
 return `<section class="year-board"><strong>${esc(wname(w))} · ${y}</strong>
 <div class="year-key">${Array.from(used,c=>pill(c)+' '+esc(shiftBy(c).name)).join(' ')} <span>◆ Festivo</span>${other.size?'<span>• Otro servicio</span>':''}</div>
 <div class="year-months">${months}</div></section>`;
}
function yearDay(id,date){
 const w=workers().find(w=>w.id===id);if(!w)return;
 const s=shiftBy(codeOn(id,date)),[y,m]=date.split('-').map(Number);
 const jobs=outsideMonth(y,m,id).filter(j=>j.date===date);
 sheet(`<h2>${dateShort(date)}</h2><p>${esc(wname(w))}${S.config.holidays.includes(date)?' · Festivo':''}</p>
 <p>${s?pill(s.code)+' '+esc(s.name)+(s.kind==='work'?' · '+s.start+'–'+s.end:''):'Sin turno registrado'}</p>
 ${jobs.map(j=>'<p>'+esc(j.name)+' · '+j.start+'–'+j.end+'</p>').join('')}
 <button class="btn" id="open-day">Abrir día en el cuadrante</button>`);
 $('#open-day').onclick=()=>{closeSheet();Object.assign(V,{date,y,m,mode:'dia',f:'all'});render();$('#content-scroll').scrollTop=0;};
}
function vCuadrante(){
  syncPeriod();
  if(V.external)return outsideView();
  const SW=swapSet(),NOW=new Set(working().map(x=>x.w.id+'|'+x.date));V.date??=todayStr();const td=todayStr();const mode=V.mode;
  const mdates=()=>[...Array(daysInMonth(V.y,V.m))].map((_,i)=>iso(V.y,V.m,i+1));
  const wk=()=>{const m0=mondayOf(V.date);return [...Array(7)].map((_,i)=>addDays(m0,i));};
  const dates=mode==='mes'?mdates():mode==='semana'?wk():mode==='dia'?[V.date]:[];
  const title=mode==='mes'?`${MES[V.m-1]} ${V.y}`:mode==='semana'?`Semana del ${dates[0].slice(8)}/${dates[0].slice(5,7)}`:mode==='dia'?V.date.split('-').reverse().join('/'):`Año ${V.y}`;
  let ws=rosterForView();if(!ws.some(w=>w.id===V.f))V.f='all';if(V.f!=='all')ws=ws.filter(w=>w.id===V.f);
  const fw=V.f!=='all'?S.workers.find(w=>w.id===V.f):null;
  let h=rosterHeader()+`<div class="qhead period-panel"><div class="row"><button class="btn sec sm" aria-label="Periodo anterior" data-a="mm" data-d="-1">‹</button><b class="sp" style="text-align:center;font-size:17px" data-a="today">${title}</b><button class="btn sec sm" aria-label="Periodo siguiente" data-a="mm" data-d="1">›</button></div>
  <div class="period-controls"><div class="seg segmented">${['dia','semana','mes','año'].map(k=>`<button class="btn ${k===mode?'':'sec'} sm" aria-pressed="${k===mode}" data-a="mode" data-m="${k}">${{dia:'Día',semana:'Sem.',mes:'Mes',año:'Año'}[k]}</button>`).join('')}</div><div class="period-actions"><button class="btn ol sm" data-a="today">Hoy</button>${S.me?`<button class="btn ${V.f===S.me?'':'sec'} sm" data-a="solome">Solo yo</button>`:''}<button class="btn sec sm" data-a="qmenu" aria-label="Opciones de vista">Vista</button></div></div>${fw?`<div class="muted" style="margin-top:6px">${esc(wname(fw))} <b data-a="clearf" style="color:var(--ac)">✕ quitar filtro</b></div>`:''}</div>`;
  if(mode==='dia'&&me()&&(V.f==='all'||V.f===S.me)){
    const [year,month]=V.date.split('-').map(Number);
    const jobs=outsideMonth(year,month).filter(x=>x.date===V.date);
    if(jobs.length)h+=`<section class="card"><b>Mis otros servicios</b>${jobs.map(x=>
      `<button class="job-row" data-a="outside-edit" data-id="${esc(x.id)}"><span>${esc(x.name)}</span><b>${x.start}–${x.end}</b></button>`).join('')}</section>`;
  }
  if(!ws.length&&workers().length)return h+`<div class="card">Sin vigilantes seleccionados para este periodo.<p><button class="btn" data-a="roster">Vigilantes por mes</button></p></div>`;
  if(!ws.length)return h+`<div class="card muted">Añade tu primer vigilante en Planificación o importa un cuadrante desde Cuadrante → Archivos.</div>`;
  if(mode==='año'){
    const w=V.f!=='all'?ws[0]:(ws.find(w=>w.id===S.me)||ws[0]);
    h+=yearCalendar(w,V.y);
    return h;
  }

  const diff=ws.flatMap(w=>dates.flatMap(date=>{
    if(!included(w,date.slice(0,7)))return [];
    const orig=referenceCode(w,date),now=codeOn(w.id,date);
    return orig===now?[]:[{w,date,orig,now}];
  }));
  if(diff.length)h+=`<details class="card changed-list"><summary>${diff.length} cambios respecto a la referencia</summary>

    <small>Se compara con la última referencia guardada o importada de cada vigilante.</small>
    ${diff.map(c=>`<div class="chg">${esc(wname(c.w))} · ${dateShort(c.date)} · ${esc(c.orig||'—')} → ${esc(c.now||'—')}</div>`).join('')}</details>`;
  if(mode==='dia'){
    h+=`<div class="card">`+ws.map(w=>{const c=codeOn(w.id,V.date),s=shiftBy(c),nt=S.notes[w.id+'|'+V.date];return `<div class="wl ${S.me===w.id?'my-row':''}" data-a="cell" data-w="${w.id}" data-date="${V.date}" style="${SW.has(w.id+'|'+V.date)?'outline:2px dashed var(--ac);outline-offset:-2px;border-radius:8px':''}"><span class="dot" style="background:${w.color}"></span><div class="sp">${esc(wname(w))}${nt?`<div class="muted">Nota · ${esc(nt)}</div>`:''}</div>${c?pill(c):'<span class="muted">—</span>'}<span class="muted">${s&&s.start?s.start+'–'+s.end:s?esc(s.name):''}</span></div>`;}).join('')+`</div>`;
  } else {
    const label=['dot','initials','name'].includes(S.rowLabel)?S.rowLabel:'auto';
    h+=`<div class="grid" data-label="${label}" tabindex="0" aria-label="Cuadrante con desplazamiento horizontal"><table class="q" style="--z:${S.zoom||1}"><tr><th class="n" scope="col" aria-label="Personal"><span class="row-name">Personal</span><span class="row-short">VS</span></th>`+dates.map(d=>{const [y,m,dd]=d.split('-').map(Number);return `<th class="${S.config.holidays.includes(d)?'holiday-cell':[0,6].includes(dow(y,m,dd))?'week-cell':''} ${d===td?'today':''}" data-a="day" data-date="${d}">${DS[dow(y,m,dd)]}<br>${dd}</th>`;}).join('')+`</tr>`;
    for(const w of ws)h+=`<tr class="${w.id===S.me?'my-row':''}"><td class="n" data-quick="${esc(w.id)}" data-a="quick" title="${esc(wname(w))}" aria-label="${esc(wname(w))}"><span class="dot" style="background:${w.color}"></span><span class="row-initials">${esc(w.name.trim().split(/\s+/).slice(0,4).map(n=>n[0]).join('').toUpperCase())}</span><span class="row-name">${esc(sname(w))}</span></td>`+dates.map(d=>{if(!included(w,d.slice(0,7)))return '<td class="inactive-day" title="Fuera del cuadrante">—</td>';const x=codeOn(w.id,d),s=shiftBy(x),[y,m,dd]=d.split('-').map(Number),we=[0,6].includes(dow(y,m,dd));return `<td class="c ${referenceCode(w,d)!==x?'altered':''} ${S.config.holidays.includes(d)?'holiday-cell':''} ${we?'we':''} ${d===td?'today':''}" data-a="cell" data-w="${w.id}" data-date="${d}">${x?`<b class="${NOW.has(w.id+'|'+d)?'now':''} ${S.noResp[w.id+'|'+d]?'nr':''}" style="color:${shiftInk(s?.color)};background:${s?s.color:'#64748b'};${SW.has(w.id+'|'+d)?'outline:2px dashed var(--tx);outline-offset:-3px':''}">${esc(x)}</b>`:''}</td>`;}).join('')+`</tr>`;
    h+=`</table></div>`;
  }
  h+=`<h2>Horas · nocturnas · festivas</h2><div class="card">`+ws.map(w=>{const hh=hoursFor(w.id,dates),iss=mode==='mes'?planningIssues(w.id,V.y,V.m):[];return `<div class="wl"><span class="dot" style="background:${w.color}"></span><b>${esc(wname(w))}</b><span class="sp"></span><span>${hh.total}h</span><span class="muted" style="font-size:12.5px">N ${hh.night} · F ${hh.festive}</span>${iss.length?`<span class="warn" data-a="iss" data-w="${w.id}">⚠${iss.length}</span>`:''}</div>`;}).join('')+`</div>`;
  const shownDates=new Set(dates),shownWorkers=new Set(ws.map(w=>w.id));
  const history=S.swaps.filter(x=>x.changes.some(c=>shownDates.has(c.date)&&shownWorkers.has(c.wid)));
  if(history.length)h+=`<details class="card"><summary>Historial de cambios de turno</summary><div>`+history.slice(0,6).map(x=>`<div class="chg" ${x.undone?'style="opacity:.5"':''}><b>${x.type==='mismo'?'Intercambio':x.type==='cruce'?'Cambio cruzado':'Sustitución'}</b> · ${new Date(x.ts).toLocaleDateString('es-ES')}${x.undone?' · deshecho':''}<br>${x.changes.map(c=>`${esc(wname(S.workers.find(w=>w.id===c.wid)||{name:'?'}))} ${c.date.slice(8)}/${c.date.slice(5,7)}: ${esc(c.from||'—')}→${esc(c.to||'—')}`).join(' · ')}${x.note?`<br><i>${esc(x.note)}</i>`:''}${x.undone?'':!reversible(x)?' · Ya no se puede deshacer':` <button class="btn sec sm" data-a="unswap" data-id="${x.id}">Deshacer</button>`}</div>`).join('')+`</div>`;
  if(history.length)h+='</details>';
  const used=new Set(['M','T','N','L','V','B','D12','N12']);ws.forEach(w=>dates.forEach(d=>{const c=codeOn(w.id,d);if(c)used.add(c);}));
  h+=`<details class="card"><summary>Colores y códigos de turno</summary><div class="sw">${S.shifts.filter(x=>used.has(x.code)).map(x=>`<b style="color:${shiftInk(x.color)};background:${x.color}">${esc(x.code)} ${esc(x.name)}</b>`).join('')}</div><div class="hint">Azul · fin de semana · Ámbar · festivo · Mantén pulsado un nombre para ver acciones</div></details>`;
  return h;
}
// ---------- estadísticas ----------
const hmm=min=>String(Math.floor(min/60)).padStart(2,'0')+':'+String(min%60).padStart(2,'0');
const n1=x=>String(r1(x)).replace('.',',');
function coverageStats(y,m){
  let h='';
  const mc=S.config.minStaff??1;
  if(mc>0){
    const cov=uncovered(y,m);
    h+=`<h2>Cobertura del servicio</h2><div class="card">`+(cov.length?`<div class="muted">Tramos con menos de ${mc} persona${mc>1?'s':''} trabajando:</div>`+cov.slice(0,20).map(c=>`<div class="wl"><b>Día ${c.day}</b><span class="sp"></span><span class="pill" style="background:#ef4444;color:#fff">${c.gaps.map(g=>hmm(g[0])+'–'+hmm(g[1]%1440)).join(' · ')}</span></div>`).join('')+(cov.length>20?`<p class="muted">…y ${cov.length-20} días más.</p>`:''):`<div>✓ Todo el mes cubierto las 24 h con al menos ${mc} persona${mc>1?'s':''}.</div>`)+`</div>`;
  }
  return h;
}
function serviceChart(y,m,team,rows){
  const months=m?[m]:MES.map((_,i)=>i+1);
  const buckets=new Map();
  const byId=new Map(rows.map(r=>[r.w.id,new Map(r.months.map(x=>[x.m,x]))]));
  let conflicts=0;
  for(const w of team)for(const month of months){
    const value=byId.get(w.id)?.get(month);
    const external=outsideMonth(y,month,w.id);
    conflicts+=external.filter(x=>x.conflict).length;
    const other=external.reduce((n,x)=>n+(x.conflict?0:x.hours),0);
    if(!value&&!other)continue;
    const key=m?w.id:month;
    const b=buckets.get(key)||{label:m?wname(w):MES[month-1],month,...monthSplit(0,0)};
    const split=monthSplit(value?.indra||0,value?.target||0,other);
    for(const field of Object.keys(split))b[field]=r1(b[field]+split[field]);
    if(team.length===1||m)b.target=value?.target;
    buckets.set(key,b);
  }
  const data=[...buckets.values()].sort((a,b)=>a.month-b.month);
  if(!data.length&&!conflicts)return '';
  const sum=monthSplit(0,0);
  for(const field of Object.keys(sum))sum[field]=r1(data.reduce((n,b)=>n+b[field],0));
  const peak=Math.max(1,...data.map(b=>b.total));
  const hours=n=>n1(n)+' h';
  return `<section class="card service-chart">
    <div class="hours-head"><span>Horas por servicio</span><strong>${hours(sum.total)}</strong></div>
    ${m&&team.length===1?hoursBar(sum):''}${hoursKey(sum)}
    <div class="hours-foot"><span>Indra · ${hours(sum.indra)}</span><b class="hours-extra">Extras totales · ${hours(sum.extra)}</b></div>
    ${m&&team.length===1?'':data.map(b=>{
      const tag=m?'div':'button';
      return `<${tag} class="service-line" ${m?'':`data-a="stats-open" data-m="${b.month}"`}>
        <span>${esc(b.label)}</span><b>${hours(b.total)}${m?'':' ›'}</b>
        ${hoursBar(b,peak)}
        <small>Indra ${hours(b.indra)}${b.target!=null?' · Cómputo '+hours(b.target):''} · Otros ${hours(b.external)}</small>
        <small class="hours-extra">Extras · ${hours(b.extra)}</small>
      </${tag}>`;
    }).join('')}
    <small>Extras de Indra por encima del cómputo mensual más otros servicios. Ya incluidas en el total.${conflicts?' Turnos excluidos por solapamiento: '+conflicts+'.':''}</small>
  </section>`;
}
function annualHours(y,w,now=new Date()){
  let active=0,fullMonths=0,fullHours=0,pastDone=0,done=0,planned=0,known=0,past=0,missing=0,extra=0;
  const month=todayStr(now).slice(0,7);
  for(let m=1;m<=12;m++){
    const key=mkey(y,m);
    if(!included(w,key))continue;
    active++;
    const target=targetFor(y,m,w.id);
    const codes=cells(y,m,w.id);
    if(codes.some(Boolean))known++;
    const before=planned,gaps=missing;
    let closed=key<month&&codes.every(code=>!!shiftBy(code));
    codes.forEach((code,j)=>{
      const s=shiftBy(code);
      if(!s){missing++;return;}
      if(s.kind!=='work'||!s.start||!s.end)return;
      const date=iso(y,m,j+1),finish=new Date((s.end<=s.start?addDays(date,1):date)+'T'+s.end);
      const h=shiftMinutes(s)/60;
      planned+=h;
      if(finish<=now)done+=h;else closed=false;
    });
    const split=monthSplit(planned-before,target);
    if(closed){past++;pastDone+=split.indra;}
    planned=before+split.indra;
    extra+=split.overtime;
    if(gaps===missing){fullMonths++;fullHours+=split.indra;}
  }
  const goal=ANNUAL_GOAL,due=goal*past/12;
  const delta=v=>(r1(v)>0?'+':'')+n1(r1(v))+' h';
  return `<section class="card annual-hours"><div class="ct">${uiIcon('clock')}<b>Jornada de Indra · ${y}</b></div>
    <div class="goal-box"><div class="goal-label"><b>${n1(done)} h realizadas</b><span>Objetivo · ${annualLabel}</span></div>
    <progress aria-label="Objetivo anual" value="${Math.min(goal,done)}" max="${goal||1}"></progress>
    <div class="goal-label"><span>${done>goal?'Por encima':'Pendientes'}</span><strong>${n1(Math.abs(goal-done))} h</strong></div></div>
    ${past?`<div class="pay-row"><span>Saldo de meses completos</span><b>${delta(pastDone-due)}</b></div>`:''}
    <div class="pay-row"><span>Planificadas · ${known} ${known===1?'mes':'meses'} con datos</span><b>${n1(planned)} h</b></div>
    <div class="pay-row"><span>Ordinarias previstas</span><b>${n1(planned-extra)} h</b></div>
    <div class="pay-row hours-extra"><span>Extras de Indra previstas</span><b>${n1(extra)} h</b></div>
    ${fullMonths?`<div class="pay-row"><span>${missing?'Saldo anual estimado':'Saldo previsto al cierre'}</span><b>${delta(fullHours*active/fullMonths-goal)}</b></div>`:''}
    ${missing&&fullMonths?`<small>Estimación según la media de los meses completos aplicada a los ${active} meses activos.</small>`:''}
    <small>Solo Indra. El objetivo anual se reparte en 12 meses para el saldo de meses completos. Las extras se calculan por separado con el cómputo de cada mes.${missing?' Hay '+missing+' días sin registrar.':''}</small></section>`;
}
function statsPage(){
  const y=V.sy,m=V.sm;
  const mode=V.statsMode||'person';
  const team=workers(true).filter(w=>!/^por determinar/i.test(w.name)&&(!w.archived||(mode==='person'&&w.id===S.me)));
  const person=mode==='person'?(team.find(w=>w.id===V.sw)||team.find(w=>w.id===S.me)||team[0]):null;
  if(person)V.sw=person.id;
  const period=m?MES[m-1]+' '+y:'Año '+y;
  let html=sectionHeader('Estadísticas',V.homeStats?'<button class="btn sec sm" data-a="back-home-stats">‹ Inicio</button>':'<button class="btn sec sm" data-a="backgrid">‹ Cuadrante</button>')+`<nav class="job-tabs stats-modes" aria-label="Estadísticas">
    ${[['person','Personal'],['team','Comparativa'],['fair','Equidad y festivos']].map(([key,title])=>`<button data-a="stats-mode" data-mode="${key}" aria-pressed="${mode===key}">${title}</button>`).join('')}</nav>
    <section class="card stats-picker">
    ${person?`<label>Vigilante<select data-a="sw">${team.map(w=>`<option value="${esc(w.id)}" ${w===person?'selected':''}>${esc(wname(w))}</option>`).join('')}</select></label>`:''}
    <div class="roster-pick"><button class="btn sec" data-a="stats-step" data-d="-1" aria-label="Periodo anterior">‹</button>
    <select aria-label="Periodo" data-a="stats-month"><option value="0">Todo ${y}</option>${MES.map((name,i)=>`<option value="${i+1}" ${i+1===m?'selected':''}>${name} ${y}</option>`).join('')}</select>
    <button class="btn sec" data-a="stats-step" data-d="1" aria-label="Periodo siguiente">›</button></div>
    <small>${mode==='fair'&&V.untilToday?'Turnos hasta hoy por fecha de inicio':'Horas planificadas'} · ${m?(person?'Cómputo de ':'Base a jornada completa de ')+n1(targetFor(y,m,person?.id))+' h':'Cómputo según cada mes'}</small></section>`;
  if(!team.length)return html+'<div class="card">Añade vigilantes desde Cuadrante → Equipo o importa un cuadrante en Cuadrante → Archivos.</div>';
  const selected=person?[person]:team;
  const rows=statsRows(y,m,selected,mode==='fair'&&V.untilToday);
  if(mode==='fair')return html+`<section class="card compare">${equityPanel(rows)}</section>`+holidayComparison(y,team,!!V.untilToday,m);

  if(person&&!m)html+=annualHours(y,person);
  html+=serviceChart(y,m,selected,rows);
  if(selected.some(w=>w.id===S.me)){
    const adj=(m?[m]:MES.map((_,j)=>j+1)).reduce((n,k)=>n+(enrolled(S.me,mkey(y,k))?+adjustmentsFor(mkey(y,k)).extraH||0:0),0);
    if(adj)html+=`<p class="card muted">Tu nómina suma ${n1(adj)} h de ajuste manual. Estas estadísticas solo incluyen turnos del cuadrante.</p>`;
  }
  if(person&&m&&!included(person,mkey(y,m)))return html+`<div class="card">${esc(wname(person))} está fuera del cuadrante de Indra de ${period}.</div>`;
  if(!rows.length)return html+`<div class="card">Sin datos de Indra para ${period}.</div>`;
  const sum=key=>rows.reduce((n,r)=>n+r[key],0);
  const metric=(title,val,cls='')=>`<div class="${cls}"><span>${title}</span><strong>${val}</strong></div>`;
  const line=(label,val)=>`<div class="pay-row"><span>${esc(label)}</span><b>${esc(val)}</b></div>`;
  const hours=n=>n1(n)+' h';
  html+=`<section class="card stats-summary"><div class="ct">${uiIcon('clock')}<b>Indra · ${person?esc(wname(person)):rows.length+' de '+team.length+' VS con datos'}</b></div>
    <div class="equity-grid">
      ${metric('Horas totales',hours(sum('total')))}${metric('Horas extra',hours(sum('extra')),'hours-extra')}
      ${metric('Nocturnas',hours(sum('nightHours')))}${metric('Festivas y fin de semana',hours(sum('festive')))}
    </div>
    ${line('Horas ordinarias',hours(sum('total')-sum('extra')))}
    ${line('Días trabajados',sum('worked'))}${line('Turnos de noche',sum('nights'))}
    ${line('Libres en Indra',sum('off'))}${line('Libres completos sin otros servicios',sum('fullOff'))}${line('Vacaciones',sum('vac'))}
    ${person&&m?line('Hasta el cómputo',hours(Math.max(0,targetFor(y,m,person.id)-sum('total')))):''}
    ${person&&!m?line('Meses con datos',rows[0].known):''}
    ${rows.some(r=>r.incomplete)?'<p class="muted">Hay días sin datos. Solo se cuentan los turnos registrados.</p>':''}</section>`;
  if(!person)return html+compareTeam(y,m,rows)+(m?coverageStats(y,m):'');
  const r=rows[0];
  const counts=new Map();
  for(const entry of r.months)for(const code of entry.codes)if(code)counts.set(code,(counts.get(code)||0)+1);
  html+=`<section class="card"><h3>Turnos y ausencias</h3>${[...counts].map(([code,n])=>line(code+' · '+(shiftBy(code)?.name||'Sin clasificar'),n)).join('')}</section>
    <section class="card"><h3>Fines de semana</h3>
    ${line('Días trabajados',r.weekWork)}${line('Días libres en Indra',r.weekOff)}
    ${line('Libres en Indra',r.free)}${line('Trabajados completos',r.both)}${line('Trabajados en parte',r.split)}${line('Sin clasificar',r.missing)}
    <small class="muted">Cada fin de semana se asigna al mes del sábado. Las vacaciones y otros permisos se muestran aparte de los días libres.</small></section>`;
  if(!m){
    html+=`<section class="card">
      ${annualRuns(y,rows)}
      <h3>Vacaciones</h3>${line('Programadas hasta hoy',r.used)}${line('Previstas después de hoy',r.vac-r.used)}
      ${person.leave?.[y]!=null?line('Por asignar',n1(person.leave[y]-r.vac)):''}</section>`;
  }
  return html;
}
function orderTeam(){
  const initial=workers(),draft=initial.slice();
  const key=mkey(V.y,V.m);
  sheet(`<h2>Orden del cuadrante</h2>
    <p class="muted">Elige una posición o usa las flechas. Cada vigilante se mueve con sus turnos en todos los meses en los que participa.</p>
    <div id="team-order"></div>
    <p class="muted" id="order-status" role="status"></p>
    <button class="btn" id="order-save" disabled>Guardar orden</button>`);
  const list=$('#team-order'),apply=$('#order-save'),box=$('#sheetbox');
  const changed=()=>draft.some((w,i)=>w!==initial[i]);
  box.allowClose=()=>!changed()||confirm('¿Descartar el nuevo orden sin guardar?');
  function draw(){
    list.innerHTML=draft.map((w,i)=>{
      const name=esc(wname(w));
      return `<div class="order-row">
        <select aria-label="Posición de ${name}" data-position="${i}">${draft.map((_,j)=>`<option value="${j}" ${j===i?'selected':''}>${j+1}º</option>`).join('')}</select>
        <span class="team-person"><strong>${name}</strong><small>${MES[V.m-1]} · ${included(w,key)?n1(monthHours(cells(V.y,V.m,w.id),V.y,V.m,S.shifts,S.config).total)+' h':'Fuera del cuadrante'}</small></span>
        ${[-1,1].map(step=>`<button class="btn sec" data-row="${i}" data-step="${step}" aria-label="${step<0?'Subir':'Bajar'} a ${name}" ${draft[i+step]?'':'disabled'}>${step<0?'↑':'↓'}</button>`).join('')}
      </div>`;
    }).join('');
    apply.disabled=!changed();
  }
  function move(from,to,step){
    if(from===to||!draft[from]||!draft[to])return;
    const [person]=draft.splice(from,1);
    draft.splice(to,0,person);
    draw();
    $('#order-status').textContent=wname(person)+' · Posición '+(to+1)+' de '+draft.length;
    const target=list.querySelector(`[data-row="${to}"][data-step="${step}"]:enabled`)||list.querySelector(`[data-position="${to}"]`);
    target.focus({preventScroll:true});
    target.closest('.order-row').scrollIntoView({block:'nearest'});
  }
  list.onchange=e=>move(+e.target.dataset.position,+e.target.value);
  list.onclick=e=>{
    const button=e.target.closest('[data-step]');
    if(button)move(+button.dataset.row,+button.dataset.row + +button.dataset.step,+button.dataset.step);
  };
  apply.onclick=()=>{
    const current=workers();
    if(current.length!==initial.length||current.some((w,i)=>w!==initial[i]))return alert('El equipo ha cambiado. Vuelve a abrir la lista.');
    // Mantener los huecos de los archivados y otros servicios. Los turnos siguen ligados al ID.
    const active=new Set(initial);
    let next=0;
    S.workers=S.workers.map(w=>active.has(w)?draft[next++]:w);
    box.allowClose=null;
    save();closeSheet();render();
  };
  draw();
}
function vPersonal(){
  const active=workers();
  const order=active.length>1?'<button class="btn sec" data-a="order-team">Ordenar vigilantes</button>':'';
  const ws=workers(true);
  const title=sectionHeader('Equipo','<button class="btn sec sm" data-a="backgrid">‹ Cuadrante</button><button class="btn sm" data-a="wedit" data-w="">+ Añadir vigilante</button>');
  const team=ws.map(w=>{
    const hours=monthHours(cells(V.y,V.m,w.id),V.y,V.m,S.shifts,S.config).total;
    const name=wname(w);
    return `<button class="card team-card" data-quick="${esc(w.id)}" data-a="wedit" data-w="${esc(w.id)}">
      <span class="team-avatar" aria-hidden="true">${esc(name.trim().split(/\s+/).slice(0,2).map(n=>n[0]).join('').toUpperCase())}</span>
      <span class="team-person"><strong>${esc(name)}</strong><small>${MES[V.m-1]} · ${included(w,mkey(V.y,V.m))?n1(hours)+' h':'Fuera del cuadrante'}</small>
      ${w.responsable?'<span class="tag">Responsable</span>':''}${w.archived?'<span class="tag">Archivado</span>':''}</span>
      <span class="team-arrow" aria-hidden="true">›</span></button>`;
  }).join('');
  return title+order+(team?'<p class="muted">Toca para editar o mantén pulsado para ver acciones rápidas.</p>':'')+(team?`<div class="team-grid">${team}</div>${ws.length>1?'<button class="btn sec sm" data-a="mergeProfiles">Unir fichas duplicadas</button>':''}`:'<div class="card empty-panel">Todavía no hay vigilantes en el equipo.</div>');
}
const service=servicePanel({state:()=>S,$,esc,uid,norm,todayStr,save,render,sheet,closeSheet,sectionHeader,uiIcon,shareFile});
function vTareas(){return service.view();}
function shiftCategories(){
  return [['work','Trabajo'],['off','Descansos'],['absence','Ausencias']].map(([kind,label])=>{
    const shifts=S.shifts.filter(s=>s.kind===kind);
    return shifts.length?`<div class="shift-category"><h3>${label}</h3><div class="shift-list">${shifts.map(s=>
      `<button class="shift-item" data-a="sedit" data-c="${esc(s.code)}"><span class="dot" style="background:${esc(s.color)}"></span><strong>${esc(s.code)}</strong><span>${esc(s.name)}</span>${kind==='work'&&s.start&&s.end?`<small>${esc(s.start)}–${esc(s.end)}</small>`:''}</button>`).join('')}</div></div>`:'';
  }).join('');
}
function vArchivos(){
  return sectionHeader('Archivos','<button class="btn sec sm" data-a="backgrid">‹ Cuadrante</button>')+`
  <div class="card"><div class="ct">${uiIcon('download')}<b>Importar cuadrante</b></div><p class="muted">Elige un PDF con texto. Verás una vista previa antes de aplicar nada.</p><input type="file" id="pdf" accept="application/pdf"><div id="impmsg" class="muted"></div><details style="margin-top:10px"><summary class="muted">Avanzado: importar JSON</summary><label style="display:block;margin-top:8px">O un cuadrante en JSON (p. ej. diciembre transcrito)</label><input type="file" id="jsonq" accept=".json,application/json"></details></div>
  <div class="card"><div class="ct">${uiIcon('upload')}<b>Exportar y compartir</b></div><label style="display:block;margin-top:6px">Qué incluir</label><select data-a="xw"><option value="all">Cuadrante completo</option>${workers().map(w=>`<option value="${w.id}" ${V.xw===w.id?'selected':''}>${esc(wname(w))}</option>`).join('')}</select>
  <p class="muted" style="margin:0 0 8px">Mes elegido en Cuadrante: <b>${MES[V.m-1]} ${V.y}</b></p><div class="row" style="flex-wrap:wrap;gap:8px"><button class="btn rd sm" data-a="pdf">PDF del mes</button><button class="btn g sm" data-a="xls">Excel del año</button><button class="btn sec sm" data-a="csv">CSV del mes</button></div></div>
  <button class="card file-history" data-a="hist">${uiIcon('backup')}<span>Versiones anteriores · ${S.history.length}<small>Recuperar turnos y fichas anteriores a un cambio</small></span>›</button>
  <div class="card"><div class="ct">${uiIcon('folder')}<b>PDF originales</b></div><div id="filelist"></div></div>
  <div class="card"><div class="ct">${uiIcon('calendar')}<b>Meses en el cuadrante</b></div>${(()=>{const ks=Object.keys(S.plan).filter(k=>Object.values(S.plan[k]||{}).some(c=>c&&c.some(Boolean))).sort();return ks.length?`<p class="muted" style="margin:0 0 6px">Quita un mes para borrar sus turnos. Se guarda una versión por si quieres recuperarlo.</p>`+ks.map(k=>{const [y,m]=k.split('-').map(Number),n=Object.values(S.plan[k]).filter(c=>c&&c.some(Boolean)).length;return `<div class="wl"><b>${MES[m-1]} ${y}</b><span class="muted">${n} vigilante${n>1?'s':''}</span><span class="sp"></span><button class="btn bad sm" data-a="mdel" data-k="${k}">Quitar</button></div>`;}).join('')+(ks.length>1?`<div style="margin-top:8px"><button class="btn sec sm" data-a="mdelall">Quitar todos los meses</button></div>`:''):'<p class="muted">No hay ningún cuadrante cargado.</p>';})()}</div>`;
}
function widgetSetup(){
  const owner=me();
  if(!owner)return sheet('<h2>Widget para iPhone</h2><p>Elige tu ficha en Ajustes → Mi perfil antes de crear el widget.</p>');
  const days={};
  for(const key of Object.keys(S.plan)){
    const [y,m]=key.split('-').map(Number);
    cells(y,m,owner.id).forEach((code,i)=>{
      if(!code)return;
      const s=shiftBy(code);
      days[iso(y,m,i+1)]={c:code,t:s?.kind==='work'&&s.start&&s.end?s.start+'–'+s.end:''};
    });
  }
  for(const key of new Set((S.external||[]).filter(r=>usableJob(r)&&r.owner===owner.id).map(r=>r.date.slice(0,7)))){
    for(const x of outsideMonth(...key.split('-').map(Number))){
      if(x.conflict)continue;
      const d=days[x.date]??={};
      (d.e??=[]).push(x.start+'–'+x.end);
      if(!d.c||d.c==='L')d.c='EXT';
    }
  }
  const dates=Object.keys(days).sort();
  if(!dates.length)return sheet('<h2>Widget para iPhone</h2><p>No hay turnos registrados para tu perfil. Añádelos en Cuadrante.</p>');
  sheet(`<h2>Widget para iPhone</h2>
    <div class="job-tabs widget-modes"><button id="week-mode">Semanal</button><button id="rolling-mode">7 días</button><button id="month-mode">Mensual</button></div>
    <div id="month-sizes" hidden><div class="job-tabs"><button id="compact-month">Mediano</button><button id="large-month">Grande</button></div></div>
    <canvas id="widget-demo" role="img" aria-label="Vista previa de tus turnos"></canvas>
    <p class="muted" id="widget-caption"></p>
    <p class="muted">Hoy en azul · Otros servicios en verde · Sin turno registrado (–). Datos del ${dateShort(dates[0])} al ${dateShort(dates.at(-1))}.</p>
    <p id="widget-check" role="status"></p>
    <label class="chk"><input type="checkbox" id="widget-image" checked> Dibujar turnos como imagen de alta resolución</label>
    <label>Al tocar el widget<select id="widget-target"><option value="web">Abrir Gestión Indra en la web</option><option value="shortcut">Abrir mediante Atajos</option></select></label>
    <p class="muted" id="shortcut-help" hidden>Crea en Atajos un atajo llamado «Gestion Indra» con la acción Abrir app. Selecciona Gestión Indra si aparece y pruébalo antes de copiar. Si no aparece, usa el enlace web.</p>
    <details id="widget-options"><summary>Opciones al tocar el widget</summary>
    <label class="chk"><input type="checkbox" id="widget-week-link"> Incluir mis próximos 7 días al tocar el widget</label>
    <p class="muted">Si el navegador se abre sin tus datos, verás tus turnos en modo consulta. Los horarios viajan en el fragmento del enlace, que puede quedar en el historial. No incluye nombres ni nóminas. No compartas el enlace.</p></details>
    <button class="btn" id="widget-copy">Copiar código del widget</button>
    <p id="widget-state" role="status"></p>
    <ol class="widget-help"><li>Instala <a href="https://apps.apple.com/es/app/scriptable/id1405459188" target="_blank" rel="noopener">Scriptable</a>. Copia el código de la vista elegida.</li>
    <li>Abre Scriptable, pulsa +, pega el código y guárdalo como «Turnos Indra». Pulsa ▶ para probarlo.</li>
    <li>Mantén pulsada la pantalla de inicio y añade un widget de Scriptable de tamaño <b id="widget-size"></b>. En Editar widget, selecciona «Turnos Indra».</li>
    <li>Para ver ambas vistas a la vez, añade dos widgets con el mismo script. En Editar widget → Parámetro escribe <b>semanal</b> en uno y <b>mensual</b> en el otro. Si lo dejas vacío se usa la vista elegida aquí.</li></ol>
    <p class="muted">La fecha avanza sola. Cuando cambies turnos o colores, vuelve a copiar el código y sustituye el anterior en Scriptable. El código contiene tus horarios personales. No lo compartas.</p>
    <details><summary>Copiar manualmente</summary><textarea id="widget-source" readonly rows="5"></textarea></details>`);
  const badges=Object.fromEntries([...new Set(Object.values(days).map(d=>d.c))].map(code=>[code,shiftBadge(code)]));
  const logo=null,png="";
  let compact=false,saved;
  try{compact=localStorage.getItem('widgetSize')==='medium';saved=localStorage.getItem('widgetMode');}catch{}
  const select=mode=>{
    try{localStorage.setItem('widgetMode',mode);
    localStorage.setItem('widgetSize',compact?'medium':'large');}catch{}
    const week=mode!=='mes';
    $('#month-sizes').hidden=week;
    $('#compact-month').setAttribute('aria-pressed',String(compact));
    $('#large-month').setAttribute('aria-pressed',String(!compact));
    $('#widget-caption').textContent=week?(mode==='semana'?'De lunes a domingo.':'Desde hoy y durante los próximos seis días.'):(compact?'Mes completo en tamaño mediano. Cada fecha lleva su turno al lado.':'Mes completo. Añade el tamaño grande en el iPhone.');

    $('#rolling-mode').setAttribute('aria-pressed',String(mode==='7dias'));
    $('#week-mode').setAttribute('aria-pressed',String(mode==='semana'));
    $('#month-mode').setAttribute('aria-pressed',String(!week));
    $('#widget-size').textContent=week||compact?'mediano':'grande';
    const shortcut=$('#widget-target').value==='shortcut';
    $('#shortcut-help').hidden=!shortcut;
    $('#widget-options').hidden=shortcut;
    const target=shortcut?'shortcut':$('#widget-week-link').checked;
    $('#widget-source').value=widgetSource(days,mode,badges,$('#widget-image').checked?'image':png,target,!week&&compact);
    $('#widget-state').textContent='';
    const count=drawPreview($('#widget-demo'),days,mode,badges,logo,!week&&compact);
    $('#widget-check').textContent=wname(owner)+' · '+(count?count+' días con datos en esta vista':'Sin turnos en estas fechas. Revisa Mi perfil y el cuadrante antes de copiar.');

  };
  $('#compact-month').onclick=()=>{compact=true;select('mes');};
  $('#large-month').onclick=()=>{compact=false;select('mes');};
  $('#week-mode').onclick=()=>select('semana');
  $('#rolling-mode').onclick=()=>select('7dias');
  $('#month-mode').onclick=()=>select('mes');
  $('#widget-copy').onclick=async()=>{
    const source=$('#widget-source'),status=$('#widget-state');
    try{await navigator.clipboard.writeText(source.value);status.textContent='Copiado. Pégalo en Scriptable.';}
    catch{source.parentElement.open=true;source.focus();source.select();status.textContent='Selecciona todo el código y toca Copiar.';}
  };
  $('#widget-target').onchange=$('#widget-image').onchange=$('#widget-week-link').onchange=()=>$('.widget-modes [aria-pressed=true]').click();
  select(['mes','7dias','semana'].includes(saved)?saved:'semana');
}
async function checkVersion(button){
 const msg=$('#version-message');
 button.disabled=true;msg.textContent='Comprobando la versión publicada…';
 try{
  const response=await fetch('./sw.js?check='+Date.now(),{cache:'no-store'});
  if(!response.ok)throw Error();
  const version=Number((await response.text()).match(/gs-v(\d+)/)?.[1]);
  if(!version||version<release)throw Error();
  if(version===release){msg.textContent='Estás al día · v'+release;return;}
  msg.textContent='Disponible la versión '+version;
  button.textContent='Actualizar a la versión '+version;
  button.removeAttribute('data-a');
  button.onclick=async()=>{
   button.disabled=true;
   try{
    if(!await storeSnapshot('Antes de actualizar')&&!STORE.ls)throw Error();
    if('serviceWorker' in navigator){
     const registration=await navigator.serviceWorker.getRegistration();
     if(registration)await registration.update();
    }
    location.replace('./?v='+version);
   }catch{button.disabled=false;msg.textContent='No se pudo completar la actualización. Se conservan tus datos.';}
  };
 }catch{msg.textContent='No se pudo consultar la versión. Revisa la conexión e inténtalo de nuevo.';}
 finally{button.disabled=false;}
}
function vAjustes(){
  const group=(id,icon,label,detail,content)=>`
    <details class="settings-group" data-group="${id}" ${V.settings===id?'open':''}>
      <summary>${uiIcon(icon)}<span>${label}<small>${detail}</small></span></summary>
      ${content}
    </details>`;
  return sectionHeader('Ajustes')+`
  ${backupStatus()}
  ${group('perfil','person','Mi perfil e Inicio',me()?'Apariencia, tarjetas y vehículo':'Apariencia y tarjetas de Inicio',`
  <button class="file-history" data-a="home-settings">${uiIcon('shifts')}<span>Personalizar Inicio</span>›</button>
  ${me()?'<button class="file-history" data-a="fuel-settings">'+uiIcon('pump')+'<span>Waylet, estación y coche</span>›</button>':''}
  <div class="card"><div class="ct">${uiIcon('person')}<b>Perfil</b></div><label>¿Quién soy yo?</label><select data-a="me"><option value="">—</option>${workers(true).map(w=>`<option value="${w.id}" ${S.me===w.id?'selected':''}>${esc(wname(w))}</option>`).join('')}</select>
  ${me()?`<label class="chk"><input type="checkbox" data-a="pcb" data-k="resp" ${S.pay.resp?'checked':''}> Soy responsable de equipo</label>`:''}
  <small>Al cambiar de ficha se recuperan sus ajustes personales de nómina. Revísalos en Nómina → Convenio la primera vez.</small>
  <label>Nombre del servicio</label><input data-a="svc" value="${esc(S.services.find(s=>s.id===S.service).name)}">
  <label><input type="checkbox" data-a="hide" ${S.hide?'checked':''}> Mostrar solo iniciales (privacidad)</label></div>
  <div class="card"><label>Vigilantes en el cuadrante<select data-a="row-label">${[['auto','Automático · punto en móvil'],['dot','Punto de color'],['initials','Iniciales'],['name','Nombre']].map(([k,v])=>`<option value="${k}" ${(S.rowLabel||'auto')===k?'selected':''}>${v}</option>`).join('')}</select></label><small>En las vistas de semana y mes. Pulsa el punto para identificar al vigilante.</small></div>
  <div class="card"><label>Apariencia<select data-a="appearance">${[['auto','Sistema'],['light','Claro'],['dark','Oscuro']].map(([value,label])=>`<option value="${value}" ${(S.appearance||'auto')===value?'selected':''}>${label}</option>`).join('')}</select></label></div>
  `)}
  ${group('turnos','shifts','Turnos y cómputo','Horarios, festivos y cobertura',`
  <div class="card"><div class="ct">${uiIcon('clock')}<b>Cómputo de horas</b></div><p>${hoursSettings(new Date().getFullYear())}</p><p class="muted" style="margin:4px 0">Nocturnidad fija: 22:00–06:00.</p><label>Mínimo de personas por hora (cobertura; 0 = no avisar)</label><input type="number" min="0" max="9" data-a="minst" value="${S.config.minStaff??1}"><label>Descanso mínimo entre turnos (horas)<input type="number" min="0" max="24" step="0.5" data-a="restLimit" value="${restLimit()}"></label>
  <label><input type="checkbox" data-a="we" ${S.config.weekendIsFestive?'checked':''}> Sábados y domingos cuentan como festivos</label>
  <label style="display:block;margin-top:10px">Festivos (AAAA-MM-DD, separados por comas)</label><textarea data-a="hol" rows="3">${esc(S.config.holidays.join(', '))}</textarea>
  <p class="muted">Un turno es festivo si empieza en sábado, domingo o festivo (criterio comprobado con tu cuadrante de 2027).</p></div>
  <div class="card"><div class="ct">${uiIcon('shifts')}<b>Tipos de turno</b></div>${shiftCategories()}<button class="btn sec sm" data-a="sedit" data-c="">+ Nuevo tipo de turno</button></div>
  `)}
  ${group('avisos','calendar','Widget y calendario','Turnos y avisos en el iPhone',`
  <div class="card"><div class="ct">${uiIcon('calendar')}<b>Widget para iPhone</b></div>
  <p class="muted">Consulta tus turnos del mes o de lunes a domingo con Scriptable.</p>
  <button class="btn" data-a="widget-setup">Preparar widget</button></div>
  <div class="card"><div class="ct">${uiIcon('bell')}<b>Avisos en el Calendario de Apple</b></div><p class="muted">Exporta tus turnos y avisos en formato .ics. Impórtalos en un calendario dedicado a los turnos y añade el widget Calendario del iPhone.</p>
  <label>Quién (por defecto, tú)</label><select data-a="calendarWorker"><option value="">Yo</option>${workers().map(w=>`<option value="${w.id}" ${V.calendarWorker===w.id?'selected':''}>${esc(wname(w))}</option>`).join('')}</select>
  <div class="row"><div class="sp"><label>Primer aviso</label><select data-a="al1">${[[0,'Sin aviso'],[30,'30 min antes'],[60,'1 h antes'],[120,'2 h antes'],[720,'12 h antes'],[1440,'1 día antes']].map(([v,l])=>`<option value="${v}" ${S.alarm1===v?'selected':''}>${l}</option>`).join('')}</select></div><div class="sp"><label>Segundo aviso</label><select data-a="al2">${[[0,'Sin aviso'],[30,'30 min antes'],[60,'1 h antes'],[120,'2 h antes'],[720,'12 h antes'],[1440,'1 día antes']].map(([v,l])=>`<option value="${v}" ${S.alarm2===v?'selected':''}>${l}</option>`).join('')}</select></div></div>
  <label><input type="checkbox" data-a="ics-external" ${S.icsExternal?'checked':''}> Incluir otros servicios sin solapamientos</label>
  <label><input type="checkbox" data-a="itk" ${S.icsTasks?'checked':''}> Incluir tareas pendientes del vigilante y tareas comunes con fecha límite</label><div style="height:8px"></div><button class="btn pu sm" data-a="ics">Crear archivo de calendario (.ics)</button><details class="widget-help"><summary>Configurar el widget del iPhone</summary><p class="muted">Importa el archivo en Calendario. Mantén pulsada la pantalla de inicio y toca Editar → Añadir widget → Calendario. Elige la vista de próximos eventos.</p></details>
  <p class="muted">La exportación es una copia puntual. Tras un cambio, revisa los eventos antiguos para evitar duplicados.</p></div>
  `)}
  ${group('copias','lock','Seguridad y aplicación','Copias locales, PIN y versión',`
  <section class="card safe-area">
    <div class="ct">${uiIcon('backup')}<b>Recuperación de datos</b></div>
      <button class="btn sec" data-a="snapshots">Copias locales de este dispositivo</button>
      <label class="btn sec restore-one">Recuperar solo un mes<input type="file" id="restore-month" accept=".json,application/json" hidden></label>
    <small>Las copias nuevas se guardan sin contraseña. Las antiguas cifradas requieren su clave original.</small>
  </section>
  <div class="card" id="stcard"><div class="ct">${uiIcon('storage')}<b>Almacenamiento</b></div><p class="muted" style="margin:6px 0 0">${STORE.ls===false&&STORE.idb===false?'<span class="err">⚠ Este navegador no permite guardar datos: se perderán al cerrar.</span>':'✓ Datos guardados en este dispositivo.'}${(navigator.standalone||matchMedia('(display-mode: standalone)').matches)?'':' <span class="warn">Instálala en la pantalla de inicio: en una pestaña de Safari, iOS puede borrar los datos tras 7 días sin abrirla.</span>'}</p></div>
  <section class="card safe-area"><div class="ct">${uiIcon('lock')}<b>Bloqueo de la aplicación</b></div>
    ${S.pinHash?`<label>Bloquear tras un periodo de inactividad<select data-a="lock-delay">${[1,5,15,30].map(n=>`<option value="${n}" ${(S.lockMinutes||5)===n?'selected':''}>${n} min</option>`).join('')}</select></label><button class="btn" data-a="lock-now">Bloquear ahora</button>`:''}
    <button class="btn sec" data-a="pin">${S.pinHash?'Cambiar o quitar código':'Activar código de acceso'}</button>
    <small>El código bloquea la pantalla de la app. Los datos locales siguen sin cifrar. El PIN no protege el archivo JSON.</small></section>
  <section class="card safe-area"><div class="ct">${uiIcon('download')}<b>Gestión Indra · v${release}</b></div>
    <p>Mejoras al exportar CSV, editar mensajes y gestionar tareas periódicas.</p>
    <button class="btn sec" data-a="check-update">Buscar actualizaciones</button><p id="version-message" role="status"></p></section>
  <details class="card reset-data"><summary>Restablecer aplicación</summary><button class="btn bad sm" data-a="wipe">Borrar todos los datos</button></details>
  `)}`;
}
document.addEventListener('toggle',event=>{
  const group=event.target;
  if(group.isConnected&&group.matches?.('.future'))V.futureOpen=group.open;
  if(!group.isConnected||!group.matches?.('.settings-group'))return;
  if(group.open){
    V.settings=group.dataset.group;
    document.querySelectorAll('.settings-group[open]').forEach(other=>{if(other!==group)other.open=false;});
    group.querySelector('summary').scrollIntoView({block:'nearest'});
  }else if(V.settings===group.dataset.group)V.settings=null;
},true);

// ---------- acciones ----------
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-t]:not(input),[data-a]');

  if(e.target.closest('#tabs button'))return navigateTab(e.target.closest('#tabs button').dataset.t);
  if(!t)return;const a=t.dataset.a;
  if(a==='fuel-settings')return fuelSettings();
  if(a?.startsWith('price-')){
    const value=t.dataset.value;
    if(a==='price-unit')Object.assign(chart,{unit:value,page:0,selected:null});
    if(a==='price-net')chart.net=!chart.net;
    if(a==='price-page')Object.assign(chart,{page:Math.max(0,chart.page+Number(value)),selected:null});
    if(a==='price-point')chart.selected=value;
    const plot=$('.price-trend');
    if(plot){
      plot.outerHTML=fuelTrend(travel());
      if(e.detail===0)document.querySelector('.price-trend [data-a="'+a+'"]'+(value?'[data-value="'+value+'"]':''))?.focus({preventScroll:true});
    }
    return;
  }
  if(a==='fuel-log')return fuelLog();
  if(a==='fuel-update')return requestFuel(true);
  if(a==='check-update')return checkVersion(t);
  if(a==='holiday-plan')return holidayPlanner(+planningMonth().slice(0,4));
  if(a==='fair-period'){V.untilToday=t.dataset.until==='1';render();return;}
  if(a==='home-week')return weekMove(+t.dataset.step);
  if(a==='home-settings')return homeSettings();
  if(a==='home-record'){
    const record=S.tasks.find(x=>x.id===t.dataset.id);
    if(record)service.openIncident(record);
    return;
  }
  if(a==='year-day')return yearDay(t.dataset.w,t.dataset.date);
  if(a==='confirm-special'){
    const select=$('#view [data-k=special]');
    if(select){select.value=t.dataset.count;select.dispatchEvent(new Event('change',{bubbles:true}));}
    return;
  }
  if(a==='pay-section')return showPayroll(t.dataset.panel);
  if(a==='annual-month'){
    PV.panel='summary';
    return payPeriod(PV.y,+t.dataset.month);
  }
  if(a==='start-pdf'||a==='start-backup')return $('#'+a).click();
  if(a==='find-action')return findActions();
  if(a==='jump')return jumpTo(t.dataset.key);
  if(a==='series')return seriesSheet();
  if(a==='widget-setup')return widgetSetup();
  if(a==='month-target'){
    const {period,limit}=t.dataset;
    const table=S.config.hoursByMonth??={};
    if(+limit)table[period]=+limit;else delete table[period];
    save();render();
    if(!$('#sheet').hidden)planningSheet();
    return;
  }
  if(a==='hours-year')return editTarget(+t.dataset.year);
  if(a==='roster')return rosterSelection(...planningMonth().split('-').map(Number));
  if(a==='back-home-stats'){V.homeStats=false;return navigateTab('inicio');}
  if(a==='annual-hours'){
    Object.assign(V,{sy:+t.dataset.year,sm:0,sw:S.me,homeStats:true,statsMode:'person'});
    navigateTab('stats');$('#content-scroll').scrollTop=0;return;
  }
  if(a==='summary-period'){
    const [y,m]=(V.summaryMonth||todayStr().slice(0,7)).split('-').map(Number);
    const date=new Date(y,m-1+Number(t.dataset.d),1);
    const key=mkey(date.getFullYear(),date.getMonth()+1);
    shareMonth(...(+t.dataset.d?key:todayStr().slice(0,7)).split('-').map(Number));
    render();return;
  }
  if(a==='job-view'){
    if(!!V.external===(t.dataset.job==='1'))return;
    [V.y,V.m]=planningMonth().split('-').map(Number);
    Object.assign(V,{external:t.dataset.job==='1',mode:'mes',date:iso(V.y,V.m,1)});
    render();return;
  }
  if(a==='outside-edit')return outsideEdit(t.dataset.id,t.dataset.date);
  if(a==='outside-day'){
    const matches=outsideMonth(V.y,V.m).filter(x=>x.date===t.dataset.date);
    if(!matches.length)return outsideEdit(null,t.dataset.date);
    return sheet('<h2>Turnos del día</h2>'+matches.map(x=>`<button class="card job-row" data-a="outside-edit" data-id="${esc(x.id)}">${esc(x.name)} · ${x.start}–${x.end}</button>`).join('')+`<button class="btn" data-a="outside-edit" data-date="${t.dataset.date}">+ Turno</button>`);
  }
  if(a==='show-jobs'){
    [V.y,V.m]=t.dataset.date.split('-').map(Number);
    Object.assign(V,{date:iso(V.y,V.m,1),mode:'mes',external:true});
    tab='cuadrante';render();$('#content-scroll').scrollTop=0;return;
  }
  if(a==='my-hours')return personalHours(t.dataset.period);
  if(a==='games')return footballEditor(t.dataset.date);
  if(a==='outside-pay'){PV.panel='summary';tab='nomina';payPeriod(...t.dataset.date.split('-').map(Number));return;}
  if(a==='mergeProfiles')return mergeSheet();
  if(a==='alerts')return showAlerts();
  if(a==='quick')return quickPerson(t.dataset.quick);
  if(a==='compare')return compareVersions();
  if(a==='overdue'){closeSheet();tab='tareas';service.overdue();render();$('#content-scroll').scrollTop=0;return;}
  if(a==='mm'){const d=+t.dataset.d;if(V.mode==='mes'){V.m+=d;if(V.m>12){V.m=1;V.y++;}if(V.m<1){V.m=12;V.y--;}}else if(V.mode==='semana')V.date=addDays(V.date,7*d);else if(V.mode==='dia')V.date=addDays(V.date,d);else V.y+=d;render();}
  else if(a==='order-team')orderTeam();
  else if(a==='files'||a==='team')return jumpTo(a);
  else if(a==='backgrid'){navigateTab('cuadrante');}
  else if(a==='snapshots')showSnapshots();
  else if(a==='showdate'){
    V.date=t.dataset.date;
    [V.y,V.m]=V.date.split('-').map(Number);
    V.external=false;V.f='all';V.mode='dia';tab='cuadrante';render();$('#content-scroll').scrollTo(0,0);
  }
  else if(a==='paymonth'){payPeriod(...t.dataset.date.split('-').map(Number));}
  else if(a==='clearf'){V.f='all';render();}
  else if(a==='substitute')substituteSheet(t.dataset.date,t.dataset.w);
  else if(a==='planning')openPlanner();
  else if(a==='monthlyEdit')monthlyEditor();
  else if(a==='newVS'){
    [V.y,V.m]=planningMonth().split('-').map(Number);
    editWorker(null,true);
  }
  else if(a==='balance'){
    const period=planningMonth(),[y,m]=period.split('-').map(Number);
    const rows=statsRows(y,m,monthTeam(period));
    sheet(`<h2>Equidad · ${MES[m-1]} ${y}</h2><section class="compare">${equityPanel(rows)}</section>`+
      rows.map(r=>`<div class="pay-row"><span>${esc(wname(r.w))}</span><b>${n1(r.total)} h · ${r.nights} noches</b></div>`).join(''));
  }
  else if(a==='review')reviewMonth();
  else if(a==='whatsapp')messageSheet();
  else if(a==='qmenu'){sheet(`<h2>Opciones de vista</h2><label>Ver solo a</label><select data-a="filt"><option value="all">Todos los vigilantes</option>${rosterForView().map(w=>`<option value="${w.id}" ${V.f===w.id?'selected':''}>${esc(wname(w))}</option>`).join('')}</select><label>Ir a la fecha</label><input type="date" id="gdate" value="${V.date||todayStr()}"><label>Tamaño del cuadrante</label><div class="row"><button class="btn sec sm sp" data-a="zoom" data-d="-1">A− menor</button><button class="btn sec sm sp" data-a="zoom" data-d="1">A+ mayor</button></div><br><button class="btn sec" data-a="close">Cerrar</button>`);}
  else if(a==='bk')exportBackup(); else if(a==='lock-now')lockInit(); else if(a==='solome'){V.f=V.f===S.me?'all':S.me;render();} else if(a==='pgoinicio'){tab='inicio';render();$('#content-scroll').scrollTo(0,0);} else if(a==='pvenc'){S.pay.venc=t.dataset.v==='1';save();render();}
  else if(a==='phide'){PV.hide=!PV.hide;render();}
  else if(a==='pm'){const d=new Date(PV.y,PV.m-1+Number(t.dataset.d),1);payPeriod(d.getFullYear(),d.getMonth()+1);}
  else if(a==='gonomina'||a==='paynow'){tab='nomina';currentPay(true);}
  else if(a==='today'){const t=new Date();V.y=t.getFullYear();V.m=t.getMonth()+1;V.date=todayStr();render(true);}
  else if(a==='mode'){V.mode=t.dataset.m;render();}
  else if(a==='stats-mode'){V.statsMode=t.dataset.mode;render();$('#content-scroll').scrollTop=0;}
  else if(a==='stats-step'){
    if(!V.sm)V.sy+=+t.dataset.d;
    else{
      const d=new Date(V.sy,V.sm-1+Number(t.dataset.d),1);
      V.sm=d.getMonth()+1;V.sy=d.getFullYear();
    }
    if(V.sm)shareMonth(V.sy,V.sm);render();
  }
  else if(a==='stats-open'){V.sm=+t.dataset.m;shareMonth(V.sy,V.sm);render();$('#content-scroll').scrollTop=0;}
  else if(a==='gomonth'){V.m=+t.dataset.m;V.mode='mes';render();}
  else if(a==='cell')editCell(t.dataset.w,t.dataset.date);
  else if(a==='day'){V.date=t.dataset.date;V.mode='dia';render();}
  else if(a==='iss'){const w=S.workers.find(x=>x.id===t.dataset.w);sheet(`<h2>${esc(wname(w))}</h2>`+planningIssues(w.id,V.y,V.m).map(i=>`<div class="chg">Día ${i.day}: ${esc(i.msg)}</div>`).join('')+`<br><button class="btn sec" data-a="close">Cerrar</button>`);}
  else if(a==='close'){if(canDismiss())closeSheet();}
  else if(a==='wedit')editWorker(t.dataset.w);
  else if(a==='sedit')editShift(t.dataset.c);
  else if(a==='csv')exportCSV(); else if(a==='ics')exportICS(); else if(a==='pdf')exportPDF(); else if(a==='xls')exportXLSX();
  else if(a==='swap')swapSheet(); else if(a==='swapfrom')swapSheet(t.dataset.w,t.dataset.date);
  else if(a==='unswap')undoSwap(t.dataset.id);
  else if(a==='zoom'){const Z=[0.8,1,1.3,1.6,2,2.5];let i=Z.indexOf(S.zoom);if(i<0)i=1;i=Math.max(0,Math.min(Z.length-1,i+ +t.dataset.d));S.zoom=Z[i];save();render();}
  else if(['fopen','fshare','freimp','fdel'].includes(a))idbGet('files',t.dataset.id).then(f=>{if(!f)return;
    if(a==='fshare')shareFile(f.blob,f.name);
    else if(a==='fopen'){const l=document.createElement('a');l.href=URL.createObjectURL(f.blob);l.target='_blank';l.rel='noopener';l.click();}
    else if(a==='freimp'){tab='archivos';importPDF(new File([f.blob],f.name,{type:f.type}));}
    else if(confirm('¿Eliminar este PDF guardado? Los turnos ya cargados se quitan aparte, en «Meses en el cuadrante».'))idbDel('files',f.id).then(loadFiles);});
  else if(a==='mdel'||a==='mdelall'){const ks=a==='mdel'?[t.dataset.k]:Object.keys(S.plan);const txt=a==='mdel'?(()=>{const [y,m]=ks[0].split('-').map(Number);return `${MES[m-1]} ${y}`;})():'todos los meses';if(confirm(`¿Quitar el cuadrante de ${txt}? Se borrarán sus turnos.`)){saveVersion(`Antes de quitar ${txt}`);S.lastAction={type:'version',ts:S.history[0].ts};ks.forEach(k=>{delete S.plan[k];for(const w of S.workers)if(w.reference)delete w.reference[k];});save();render();}}
  else if(a==='hist')showHistory(); else if(a==='pin')setPin();
  else if(a==='wipe'){if(confirm('¿Borrar TODOS los datos de este dispositivo?')&&confirm('Esta acción no se puede deshacer. ¿Seguro?')){localStorage.removeItem(KEY);idbDel('kv','state');idbDel('kv',snapshotKey);idbAll('files').then(a=>(a||[]).forEach(f=>idbDel('files',f.id)));S=fresh();render();}}
});
document.addEventListener('change',e=>{
  const t=e.target,a=t.dataset.a;
  if(t.id==='start-pdf'||t.id==='start-backup'){
    const file=t.files[0];t.value='';
    if(!file)return;
    if(t.id==='start-backup')return restoreBackup(file);
    if(tab!=='inicio'||S.workers.length)return;
    return importPDF(file);
  }
  if(a==='row-label'){S.rowLabel=t.value;save();return;}
  if(a==='restLimit'||a==='minst'){
    if(t.value&&t.checkValidity()){S.config[a==='minst'?'minStaff':'minRest']=Number(t.value);save();updateBell();}
    else t.reportValidity();
    return;
  }
  if(['pmm','pc'].includes(a)&&!t.reportValidity())return;
  if(a==='duty'&&t.id==='duty-basis'&&me()){
    S.pay.duty??={};
    (S.pay.duty[S.me]??={}).byHour=t.value==='hour';
    save();render();return;
  }
  if(a==='payyear')return payPeriod(Number(t.value),PV.m);
  if(a==='payperiod'){
    if(!PYEARS.includes(PV.y)){shareMonth(PV.y,Number(t.value));render();return;}
    return payPeriod(PV.y,Number(t.value));
  }
  if(a==='lock-delay'){S.lockMinutes=Number(t.value);save();return;}
  if(a==='ics-external'){S.icsExternal=t.checked;save();return;}
  if(a==='appearance'){S.appearance=t.value;save();render();}
  else if(a==='pcb'){if(t.dataset.k==='resp')setResponsible(me(),t.checked);else S.pay[t.dataset.k]=t.checked;save();render();} else if(a==='pc'){const k=t.dataset.k;S.pay[k]=t.dataset.n?+t.value:t.value;save();render();} else if(a==='pmm'){{const kk=wkey(PV.y,PV.m,t.dataset.k);if(!S.me||!t.validity.valid){t.reportValidity();return;}
    const mm=S.payM[kk]??={};mm.adjustments??={};
    if(t.dataset.k==='special'&&t.value==='auto'){delete adjustmentsFor(kk).special;save();render();return;}
    mm.adjustments[S.me]=Object.assign(adjustmentsFor(kk),{[t.dataset.k]:t.dataset.k==='plusName'?t.value.trim():t.value===''?0:+t.value});};save();render();} else if(a==='nr'){const k=t.dataset.k;if(t.checked)S.noResp[k]=true;else delete S.noResp[k];save();render();}
  else if(a==='filt'){V.f=t.value;closeSheet();render();} else if(t.id==='gdate'&&t.value){V.date=t.value;[V.y,V.m]=t.value.split('-').map(Number);closeSheet();render();} else if(a==='stats-month'){V.sm=+t.value;if(V.sm)shareMonth(V.sy,V.sm);render();} else if(a==='sw'){V.sw=t.value;render();} else if(a==='calendarWorker'){V.calendarWorker=t.value;} else if(a==='xw'){V.xw=t.value;} else if(a==='al1'){S.alarm1=+t.value;save();} else if(a==='al2'){S.alarm2=+t.value;save();} else if(a==='itk'){S.icsTasks=t.checked;save();} else if(a==='me'){selectProfile(t.value||null);save();render();} else if(a==='hide'){S.hide=t.checked;save();render();}
  else if(a==='svc'){S.services.find(s=>s.id===S.service).name=t.value;save();render();}
  else if(a==='ns'){S.config.nightStart=t.value;save();} else if(a==='ne'){S.config.nightEnd=t.value;save();} else if(a==='we'){S.config.weekendIsFestive=t.checked;save();}
  else if(a==='hol'){S.config.holidays=t.value.split(/[,\s]+/).filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x));save();updateBell();}
  else if(a==='tdone'){const k=S.tasks.find(x=>x.id===t.dataset.t);if(k)service.complete(k,t.checked);}
  else if(t.id==='pdf'&&t.files[0]){const f=t.files[0];t.value='';importPDF(f);}
  else if(t.id==='jsonq'&&t.files[0]){const file=t.files[0];t.value='';file.text().then(x=>{try{previewImport(JSON.parse(x),file.name);}catch{alert('JSON no válido.');}});}
  else if(t.id==='restore-month'&&t.files[0]){const file=t.files[0];t.value='';restoreBackup(file,null,false,true);}

});
function editCell(wid,date){
  if(!enrolled(wid,date))return alert('Vigilante fuera del cuadrante de este mes.');
  const w=S.workers.find(x=>x.id===wid),[y,m,d]=date.split('-').map(Number),cur=cells(y,m,wid)[d-1];

  sheet(`<h2>Planificación · ${d} ${MES[m-1]}</h2><p><b>${esc(wname(w))}</b></p><div class="sw">${S.shifts.map(s=>`<b style="background:${s.color};${s.code===cur?'outline:3px solid var(--tx)':''}" data-c="${esc(s.code)}">${esc(s.code)}</b>`).join('')}<b style="background:#475569" data-c="">Vacío</b></div>
  ${shiftBy(cur)?.kind==='work'?`<button class="btn sm" data-a="substitute" data-w="${esc(wid)}" data-date="${date}">Buscar sustituto</button>`:''}
  <button class="btn sec" data-a="swapfrom" data-w="${wid}" data-date="${date}">Cambio de turno…</button>
  ${S.pay.resp&&wid===S.me&&cur&&shiftBy(cur)?.kind==='work'?`<label class="chk" style="margin-top:10px;font-size:15px;color:var(--tx)"><input type="checkbox" data-a="nr" data-k="${wid}|${date}" ${S.noResp[wid+'|'+date]?'checked':''}> Este turno NO es como responsable de equipo</label>`:''}
  <label style="display:block;margin-top:10px">Nota del día</label><textarea id="nt" rows="2">${esc(S.notes[wid+'|'+date]||'')}</textarea>`);
  $('#sheetbox').querySelectorAll('b[data-c]').forEach(b=>b.onclick=()=>{const to=b.dataset.c||null;if(!allowEdits([{wid,date,to}]))return;if(cur!==to)saveVersion("Antes de editar una casilla");recordEdits([{wid,date,from:cur,to}]);setCell(y,m,wid,d,to);save();closeSheet();render();});

  $('#nt').onchange=e=>{const k=wid+'|'+date;if(e.target.value)S.notes[k]=e.target.value;else delete S.notes[k];save();};
}
function editWorker(id,assign=false){
  const w=S.workers.find(x=>x.id===id)||{name:'',color:COLORS[S.workers.length%COLORS.length],responsable:false,notes:''};
  const next=id?upcoming(id,new Date(),1,366)[0]:null;
  sheet(`<h2>${id?'Ficha individual':'Nuevo vigilante'}</h2><label>Nombre</label><input id="wn" value="${esc(w.name)}"><label>Teléfono<input type="tel" id="phone" autocomplete="off" placeholder="+34 600 000 000" value="${esc(w.phone||'')}"></label>
  ${w.importAliases?.length?`<p class="muted">Variantes del cuadrante · ${w.importAliases.map(esc).join(' · ')}</p><label><input id="forget-aliases" type="checkbox"> Olvidar variantes al guardar</label>`:''}
  <div class="row contacts" id="contact-links">${phoneLinks(w.phone||'')}</div>
  ${next?`<p>Próximo turno · ${fmtD(next.start)} · ${next.s.start}–${next.s.end}</p>`:''}
  <label>Días de vacaciones disponibles en ${V.y}<input id="leave" type="number" step="0.5" min="0" max="366" value="${w.leave?.[V.y]??''}"></label>
  <label>Color</label><input type="color" id="wc" value="${w.color}"><label><input type="checkbox" id="wr" ${w.responsable?'checked':''}> Responsable de equipo</label><label style="display:block;margin-top:10px">Anotaciones</label><textarea id="wt" rows="3">${esc(w.notes||'')}</textarea>
  ${id?`<p class="muted">Para quitar o recuperar meses sin borrar la ficha, entra en Cuadrante → Planificación → Equipo y revisión → Vigilantes por mes.</p><p class="muted">Año ${V.y}: ${[...Array(12)].reduce((t,_,i)=>t+monthHours(cells(V.y,i+1,id),V.y,i+1,S.shifts,S.config).total,0)} h planificadas</p>`:''}
  <div class="row"><button class="btn" id="ws">${assign?'Guardar y asignar turnos':'Guardar'}</button>${id?`<button class="btn sec" id="wa">${w.archived?'Reactivar':'Archivar'}</button><button class="btn bad" id="wd">Eliminar ficha completa</button>`:''}<button class="btn sec" data-a="close">Cerrar</button></div>`);
  $('#phone').oninput=()=>{$('#contact-links').innerHTML=phoneLinks($('#phone').value);};
  $('#ws').onclick=()=>{
    if(!$('#leave').reportValidity())return;
    const n=fullName($('#wn').value);if(!n)return;
    if((!id||personKey(n)!==personKey(w.name))&&workers(true).some(other=>other.id!==id&&personKey(other.name)===personKey(n)))return alert('Ya existe una ficha con ese nombre. Revisa Cuadrante → Equipo antes de crear otra.');
    const o=id?w:{id:uid(),service:S.service};o.phone=$('#phone').value.trim();
    if($('#forget-aliases')?.checked)delete o.importAliases;
    o.leave??={};
    if($('#leave').value==='')delete o.leave[V.y];
    else o.leave[V.y]=Number($('#leave').value);
    Object.assign(o,{name:n,color:$('#wc').value,notes:$('#wt').value});setResponsible(o,$('#wr').checked);if(!id)S.workers.push(o);
    if(assign)Object.assign(V,{f:'all'});
    const period=planningMonth();
    save();closeSheet();render();
    if(assign)monthlyEditor(o.id,period);
  };
  if(id){$('#wa').onclick=()=>{w.archived=!w.archived;if(w.archived&&V.calendarWorker===id)V.calendarWorker='';save();closeSheet();render();};$('#wd').onclick=()=>{if(confirm('Para quitar solo un mes usa Cuadrante → Planificación → Equipo y revisión → Vigilantes por mes. Eliminar la ficha borra todos sus turnos de todos los años. ¿Eliminar?')){if(S.me===id)selectProfile(null);S.external=(S.external||[]).filter(x=>x.owner!==id);S.workers=S.workers.filter(x=>x.id!==id);for(const k in S.plan)delete S.plan[k][id];if(V.calendarWorker===id)V.calendarWorker='';save();closeSheet();render();}};}
}
function editShift(code){
  const s=shiftBy(code)||{code:'',name:'',start:'',end:'',color:'#64748b',kind:'work'};
  sheet(`<h2>${code?'Turno '+esc(code):'Nuevo turno'}</h2><label>Código</label><input id="sc" value="${esc(s.code)}"><label>Nombre</label><input id="sn" value="${esc(s.name)}"><label>Tipo</label><select id="sk"><option value="work" ${s.kind==='work'?'selected':''}>Trabajo</option><option value="off" ${s.kind==='off'?'selected':''}>Libre</option><option value="absence" ${s.kind==='absence'?'selected':''}>Ausencia (vacaciones, baja…)</option></select><div class="row"><div class="sp"><label>Inicio</label><input id="s1" type="time" value="${s.start||''}"></div><div class="sp"><label>Fin</label><input id="s2" type="time" value="${s.end||''}"></div></div><label>Color</label><input type="color" id="sl" value="${s.color}">
  <div class="row"><button class="btn" id="ssv">Guardar</button>${code?'<button class="btn bad" id="sdl">Eliminar</button>':''}<button class="btn sec" data-a="close">Cerrar</button></div>`);
  function changeCode(next){
    const replace=value=>value===code?next:value;
    function update(plan,team){
      for(const month of Object.values(plan))for(const id of Object.keys(month))month[id]=month[id].map(replace);
      for(const person of team)for(const ref of Object.values(person.reference||{})){
        if(Array.isArray(ref?.cells))ref.cells=ref.cells.map(replace);
      }
    }
    const history=S.history.map(entry=>{
      const plan=JSON.parse(entry.plan),team=JSON.parse(entry.workers);
      update(plan,team);
      const shifts=entry.shifts?.map(s=>({...s,code:replace(s.code)}));
      return {...entry,shifts,plan:JSON.stringify(plan),workers:JSON.stringify(team)};
    });
    const current=structuredClone({plan:S.plan,workers:S.workers,swaps:S.swaps,edits:S.edits,lastAction:S.lastAction});
    update(current.plan,current.workers);
    for(const action of [...current.swaps,...(current.edits||[]),current.lastAction]){
      for(const item of action?.changes||[]){
        item.from=replace(item.from);
        item.to=replace(item.to);
      }
    }
    if(Array.isArray(S.lastPattern))S.lastPattern=S.lastPattern.map(replace);
    Object.assign(S,current,{history});
  }
  const reserved=['L','V'].includes(code);
  if(reserved)$('#sc').readOnly=true;
  $('#ssv').onclick=()=>{
    const c=$('#sc').value.trim().toUpperCase(),kind=$('#sk').value;
    const start=$('#s1').value,end=$('#s2').value;
    if(!c)return alert('Introduce el código del turno.');
    if(c!==code&&shiftBy(c))return alert('Ya existe ese código.');
    if((c==='L'&&kind!=='off')||(c==='V'&&kind!=='absence'))return alert('L se utiliza para libres y V para vacaciones.');
    if(kind==='work'&&(!start||!end||start===end))return alert('Indica una hora de inicio y otra de fin distintas.');
    if(code&&!sameShift(s,{kind,start,end})){
      const assigned=[];
      for(const [month,plan] of Object.entries(S.plan))for(const [wid,row] of Object.entries(plan)){
        row.forEach((value,i)=>{if(value===code)assigned.push({wid,date:month+'-'+pad(i+1),to:code});});
      }
      if(!checkSchedule(assigned.filter(c=>enrolled(c.wid,c.date)),{code,kind,start,end}))return;
      if(assigned.length&&!confirm('Este cambio afecta a '+assigned.length+' casillas, también de meses anteriores. Para conservar los horarios anteriores crea otro código. ¿Cambiar todas?'))return;
    }
    if(code&&c!==code){
      try{changeCode(c);}catch{return alert('No se pudo actualizar el historial. Revisa las versiones guardadas.');}
    }
    Object.assign(s,{code:c,name:$('#sn').value.trim()||c,kind,color:$('#sl').value,start:kind==='work'?start:undefined,end:kind==='work'?end:undefined});
    if(!code)S.shifts.push(s);
    save();closeSheet();render();
  };
  if(code)$('#sdl').onclick=()=>{
    if(reserved)return alert('Este código se necesita para registrar libres o vacaciones.');
    const used=Object.values(S.plan).some(month=>Object.values(month).some(row=>row.includes(code)));
    if(used)return alert('El turno sigue asignado en un cuadrante. Sustituye sus casillas antes de eliminarlo.');
    if(confirm('¿Eliminar este tipo de turno?')){if(S.lastPattern?.includes(code))delete S.lastPattern;S.shifts=S.shifts.filter(x=>x.code!==code);save();closeSheet();render();}
  };
}

// ---------- importación ----------
async function archiveRoster(file,name){
  try{
    const existing=await idbAll('files');
    if(!existing)throw Error();
    const bytes=new Uint8Array(await file.arrayBuffer());
    for(const entry of existing){
      if(entry.blob.size!==file.size)continue;
      const saved=new Uint8Array(await entry.blob.arrayBuffer());
      if(bytes.every((v,i)=>v===saved[i]))return;
    }
    const ok=await idbPut('files',{id:uid(),name,ts:Date.now(),size:file.size,type:file.type||'application/pdf',blob:file});
    if(!ok)throw Error();
  }catch{alert('Se aplicó el cuadrante, pero no se pudo archivar el PDF. Conserva el archivo original.');}
}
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
    if(!res.months.length){msg.innerHTML='<span class="err">No se ha reconocido ningún mes. Comprueba que el PDF incluya el mes, el año y los turnos en texto seleccionable.</span>';return;}
    msg.textContent='';previewImport(res,file.name,file);
  }catch(err){msg.innerHTML=`<span class="err">Error al leer el PDF: ${esc(err.message||err)}</span>`;}
}
function mergedProfiles(keep,duplicate){
  const next=structuredClone(S),a=next.workers.find(w=>w.id===keep),b=next.workers.find(w=>w.id===duplicate);
  if(!a||!b||a===b||a.archived||a.service!==S.service||b.service!==S.service)throw Error('Elige dos fichas distintas y conserva una activa.');
  let count=0;
  a.reference={...b.reference,...a.reference};
  // Unir fichas nunca debe reactivar jornadas excluidas del cómputo.
  const excluded=new Set(a.excludedMonths||[]);
  for(const [month,plan] of Object.entries(next.plan)){
    if(included(a,month)!==included(b,month)){
      const [active,hidden]=included(a,month)?[plan[keep],plan[duplicate]]:[plan[duplicate],plan[keep]];
      if(active?.some(Boolean)){
        if(hidden?.some((code,i)=>code&&active[i]!==code))
          throw Error('Hay turnos fuera del cómputo en '+month+'. Revisa la participación de ambas fichas antes de unir.');
        excluded.delete(month);
      }else if(hidden?.some(Boolean))excluded.add(month);
    }
    if(!plan[duplicate])continue;
    const dest=plan[keep]??=[];
    plan[duplicate].forEach((code,i)=>{
      if(!code)return;
      if(dest[i]&&dest[i]!==code)throw Error('Turnos incompatibles el '+dateShort(month+'-'+pad(i+1))+'. Revisa el cuadrante antes de unir.');
      if(!dest[i])count++;
      dest[i]=code;
    });
    delete plan[duplicate];
  }
  a.excludedMonths=[...excluded];
  for(const key of ['notes','noResp']){
    const map=next[key]||{};
    for(const k of Object.keys(map).filter(k=>k.startsWith(duplicate+'|'))){
      const target=keep+k.slice(duplicate.length);
      if(key==='notes'&&map[target]&&map[target]!==map[k])map[target]+='\n'+map[k];
      else map[target]=map[target]||map[k];
      delete map[k];
    }
  }
  const combine=(left={},right={},label)=>{
    for(const [k,v] of Object.entries(right)){
      if(left[k]!=null&&left[k]!==v)throw Error('Hay datos distintos en '+label+' ('+k+'). Revísalos antes de unir.');
      left[k]=v;
    }
    return left;
  };
  const firstPay=keep===next.me?paySettings(next.pay):a.payProfile;
  const secondPay=duplicate===next.me?paySettings(next.pay):b.payProfile;
  if(firstPay&&secondPay&&personalFields.some(k=>firstPay[k]!==secondPay[k]))
    throw Error('Las fichas tienen ajustes de nómina distintos. Revísalos en Convenio antes de unirlas.');
  if(next.me===duplicate||next.me===keep)delete a.payProfile;
  else if(secondPay)a.payProfile=secondPay;
  a.annualGoal={...b.annualGoal,...a.annualGoal};
  a.leave=combine(a.leave,b.leave,'vacaciones');
  const notices=[];
  if(b.travel){
    const first=travelConfig(a.travel||b.travel),other=travelConfig(b.travel),rows=new Map();
    if(a.travel?.discount==null)first.discount=other.discount;
    else if(b.travel.discount!=null&&first.discount!==other.discount)
      notices.push('Descuentos Waylet distintos. Se conservará el de la primera ficha ('+litPrice(first.discount)+').');
    for(const entry of [...first.logs,...other.logs]){
      const prev=rows.get(entry.id);
      if(prev&&['date','litres','price','discount','label'].some(k=>prev[k]!==entry[k]))
        throw Error('Hay dos versiones del repostaje del '+entry.date+'. Revisa las dos fichas antes de unir.');
      rows.set(entry.id,entry);
    }
    if(!first.station&&other.station){
      for(const key of ['station','municipality','label','fuel','quote'])first[key]=other[key];
    }
    const history={...first.priceHistory};
    for(const [key,item] of Object.entries(other.priceHistory)){
      const previous=history[key];
      if(!previous){history[key]=item;continue;}
      const [older,newer]=item.checked>previous.checked?[previous,item]:[item,previous];
      history[key]={...newer,points:mergePrices(older.points,newer.points,todayStr())};
    }
    a.travel={...first,priceHistory:history,logs:[...rows.values()]};
  }
  for(const [year,slots] of Object.entries(next.rotations||{})){
    if(slots.includes(keep)&&slots.includes(duplicate))throw Error('Revisa la rotación de Navidad de '+year+'. Ambas fichas tienen turno.');
    next.rotations[year]=slots.map(id=>id===duplicate?keep:id);
  }
  const duties=next.pay.duty;
  if(duties?.[duplicate]){
    const target=duties[keep]??={};
    const {days,adjust,categories,...settings}=duties[duplicate];
    for(const [key,source] of Object.entries({days,adjust,categories})){
      if(source)target[key]=combine(target[key],source,'modalidades de servicio');
    }
    combine(target,settings,'configuración de peligrosidad');
    delete duties[duplicate];
  }
  if(next.receipts?.[duplicate]){
    const dest=next.receipts[keep]??={};
    for(const [month,item] of Object.entries(next.receipts[duplicate]))dest[month]=combine(dest[month],item,'nómina de '+month);
    delete next.receipts[duplicate];
  }
  if(a.phone&&b.phone&&a.phone!==b.phone)b.notes=[b.notes,'Otro teléfono · '+b.phone].filter(Boolean).join('\n');
  a.phone=a.phone||b.phone||'';
  a.notes=[...new Set([a.notes,b.notes].filter(Boolean))].join('\n');
  const role=firstPay?.resp??secondPay?.resp??!!(a.responsable||b.responsable);
  if(!!a.responsable!==!!b.responsable)
    notices.push('Las fichas difieren en el cargo. Se conservará la configuración '+(role?'con':'sin')+' plus de responsable.');
  a.responsable=role;
  a.importAliases=[...new Set([...(a.importAliases||[]),...(b.importAliases||[]),b.name])].filter(s=>personKey(s)!==personKey(a.name));
  for(const task of next.tasks)if(task.owner===duplicate){task.owner=keep;task.assignedName=a.name;}
  for(const log of [...next.swaps,...(next.edits||[])])for(const c of log.changes)if(c.wid===duplicate)c.wid=keep;
  delete next.lastAction;
  const combined=(next.external||[]).filter(row=>usableJob(row)&&[keep,duplicate].includes(row.owner));
  const readMerged=(_,date)=>included(a,date.slice(0,7))?next.plan[date.slice(0,7)]?.[keep]?.[+date.slice(-2)-1]:null;
  for(const [key,plan] of Object.entries(next.plan)){
    if(!included(a,key))continue;
    for(const [i,code] of (plan[keep]||[]).entries()){
      const date=key+'-'+pad(i+1),dayAfter=addDays(date,1);
      const shift=interval(code,date),after=interval(readMerged(keep,dayAfter),dayAfter);
      if(shift&&after&&shift[1]>after[0])throw Error('Turnos de Indra solapados el '+dateShort(date)+' y el día siguiente. Revisa las fichas antes de unir.');
    }
  }
  for(const row of combined){
    const others=combined.filter(x=>x.owner!==row.owner).map(x=>({...x,owner:row.owner}));
    const collision=outsideConflict(row,others,readMerged);
    if(collision)throw Error('Revisa '+dateShort(row.date)+' antes de unir. '+collision+'.');
  }
  for(const row of combined)row.owner=keep;
  for(const [key,month] of Object.entries(next.payM)){
    for(const field of ['matches','adjustments']){
      const records=month[field],source=records?.[duplicate];
      if(!source)continue;
      const dest=records[keep]||{};
      if(Object.keys(source).some(k=>dest[k]!=null&&source[k]!=null&&dest[k]!==source[k]))
        throw Error('Hay '+(field==='matches'?'partidos':'ajustes de nómina')+' distintos en '+key+'. Revisa ambas fichas antes de unirlas.');
      records[keep]={...source,...dest};
      delete records[duplicate];
    }
  }
  if(next.me===duplicate)next.me=keep;
  next.workers=next.workers.filter(w=>w.id!==duplicate);
  return {next,count,notices};
}
function mergeSheet(){
  const team=workers(true);
  const opts=active=>team.map((w,i)=>active&&w.archived?'':`<option value="${esc(w.id)}">${i+1} · ${esc(wname(w))} · ${Object.values(S.plan).reduce((n,p)=>n+(p[w.id]||[]).filter(Boolean).length,0)} días</option>`).join('');
  sheet(`<h2>Unir fichas duplicadas</h2>
    <p>Usa esta opción solo si ambas fichas pertenecen al mismo vigilante. Se conservará el primer nombre y se trasladarán los turnos, notas y datos de la otra ficha.</p>
    <label>Conservar<select id="keep"><option value="">Elige la ficha completa</option>${opts(true)}</select></label>
    <label>Unir con la anterior<select id="duplicate"><option value="">Elige la ficha duplicada</option>${opts(false)}</select></label>
    <p id="merge-info" role="status"></p><button class="btn" disabled id="merge-now">Unir fichas</button> <button class="btn sec" data-a="close">Cancelar</button>`);
  const keep=$('#keep'),other=$('#duplicate'),info=$('#merge-info'),button=$('#merge-now');
  keep.onchange=other.onchange=()=>{
    button.disabled=true;info.textContent='';
    if(!keep.value||!other.value)return;
    try{
      const {count,notices}=mergedProfiles(keep.value,other.value);
      info.textContent=count+(count===1?' día adicional.':' días adicionales.')+' '+[...notices,'Se guardará una copia local antes de unir.'].join(' ');
      button.disabled=false;
    }catch(error){info.textContent=error.message;}
  };
  button.onclick=async()=>{
    if(button.disabled||!confirm(info.textContent+'\n¿Confirmas que las dos fichas son de la misma persona?'))return;
    keep.disabled=other.disabled=button.disabled=true;
    try{
      const {next}=mergedProfiles(keep.value,other.value);
      const {history,...data}=S;
      const copies=await idbGet('kv',snapshotKey)||[];
      const saved=await idbPut('kv',[{day:todayStr()+' · Antes de unir fichas · '+new Date().toLocaleTimeString('es-ES'),data},...copies].slice(0,30),snapshotKey);
      if(!saved)throw Error('No se pudo guardar la copia. Las fichas siguen separadas.');
      if(!button.isConnected||$('#sheet').hidden)return;
      S=next;resetFuelSession();
      for(const field of ['f','sw','calendarWorker','xw'])if(V[field]===other.value)V[field]=keep.value;
      save();closeSheet();render();
    }catch(error){info.textContent=error.message;button.disabled=false;}
    finally{keep.disabled=other.disabled=false;}
  };
}
function reconcilePeople(res,assignments){
  const months=new Map();
  for(const source of res.months){
    const key=mkey(source.year,source.month);
    if(!months.has(key))months.set(key,{...source,workers:[],warnings:[]});
    const month=months.get(key);
    month.warnings.push(...(source.warnings||[]));
    for(const row of source.workers){
      const person=assignments.get(row);
      if(!person)continue;
      const previous=month.workers.find(w=>w.profileId===person.id);
      if(!previous){
        month.workers.push({...row,name:person.name,profileId:person.id,rename:person.rename,aliases:person.aliases,cells:[...row.cells]});
        continue;
      }
      row.cells.forEach((code,i)=>{
        if(!code)return;
        if(previous.cells[i]&&previous.cells[i]!==code)throw new Error('Dos turnos distintos para '+person.name+' el '+(i+1)+'/'+source.month+'. Comprueba las fichas antes de continuar.');
        previous.cells[i]=code;
      });
      month.warnings.push('Filas repetidas de '+person.name+' agrupadas.');
    }
  }
  const result=[...months.values()].filter(m=>m.workers.some(w=>w.cells.some(Boolean)));
  if(!result.length)throw new Error('Selecciona al menos una persona con turnos.');
  return {...res,months:result};
}
function reviewPeople(res,fname,file){
  const all=workers(true),team=workers(),groups=new Map();
  for(const month of res.months){
    const seen=new Map();
    for(const row of month.workers){
      const name=fullName(row.name),key=personKey(name);
      const n=(seen.get(key)||0)+1;seen.set(key,n);
      const match=matchPerson(name,all);
      const short=!match.selected&&(key.split(' ').length===1||match.candidates.length>1);
      const groupKey=JSON.stringify([key,n,short?mkey(month.year,month.month):'']);
      if(!groups.has(groupKey))groups.set(groupKey,{name,match,rows:[],month:month.month,year:month.year,n});
      groups.get(groupKey).rows.push(row);
    }
  }
  const list=[...groups.values()];
  // Una misma carga puede contener meses con nombres abreviados y completos.
  const related=list.map(({name},i)=>list.map((other,j)=>({other,j})).filter(({other,j})=>
    i!==j&&(other.name.length>name.length||other.name.length===name.length&&j<i)&&matchPerson(name,[other]).candidates.length));
  sheet(`<h2>Revisar equipo</h2>
    <p class="muted">Comprueba los nombres antes de cargar los turnos. Puedes corregir cualquier coincidencia.${list.some(g=>/^PA\d+$/i.test(g.name))?' Las filas PA sin nombre deben asignarse a una ficha u omitirse.':''}</p>
    <div id="link-totals" role="status"></div><div class="link-list">
    ${list.map(({name,match,rows,month,year,n},i)=>{
      const {selected,candidates}=match;
      const suggest=candidates.filter(w=>!w.archived);
      const ordered=[...suggest,...team.filter(w=>!suggest.includes(w))];
      const first=!all.length&&n===1&&!related[i].length;
      const choice=/^PA\d+$/i.test(name)?'':selected?'id:'+selected.id:first?'new':'';
      const compact=!!selected&&!!choice;
      return `<div class="link-person" data-state="${choice?'linked':'pending'}">
        <div class="link-top"><div class="link-text">
        <strong class="link-title"></strong><small class="link-source"></small></div>
        <button type="button" class="btn sec sm link-toggle" aria-expanded="${!compact}">${compact?'Cambiar':'Listo'}</button></div>
        <div class="link-form" ${compact?'hidden':''}>
        ${!selected&&suggest.length?`<div class="link-picks">${suggest.map(w=>`<button type="button" class="btn ol sm" data-suggest="${esc(w.id)}">${esc(w.name)}${team.filter(x=>personKey(x.name)===personKey(w.name)).length>1?' · ficha '+(team.indexOf(w)+1):''}</button>`).join('')}</div>`:''}
        ${!suggest.length&&candidates.length?'<p class="warn">Ficha archivada. Reactívala en Cuadrante → Equipo.</p>':''}
        <select data-person="${i}" aria-label="Ficha de ${esc(name)}">
          <option value="">Elegir ficha…</option>
          ${ordered.map(w=>`<option value="id:${esc(w.id)}" ${choice==='id:'+w.id?'selected':''}>${suggest.includes(w)?'★ ':''}${esc(w.name)}${team.filter(x=>personKey(x.name)===personKey(w.name)).length>1?' · ficha '+(team.indexOf(w)+1):''}</option>`).join('')}
          ${related[i].map(({other,j})=>`<option value="row:${j}">Misma ficha que ${esc(other.name)} · ${MES[other.month-1]}</option>`).join('')}
          <option value="new" ${choice==='new'?'selected':''}>+ Crear ficha nueva</option>
          <option value="skip">Omitir esta fila</option>
        </select>
        <label class="new-name">Nombre completo<input value="${esc(name)}" autocomplete="off"></label>
        <label class="remember"><input type="checkbox"> Recordar este nombre en otros meses</label>
        <label class="extend"><input type="checkbox"> Completar la ficha con el nombre del archivo</label>
        </div>
      </div>`;
    }).join('')}
    </div><details class="count-check"><summary>Comprobar el número de vigilantes</summary><label>Vigilantes distintos del archivo<input type="number" min="1" step="1" id="expected-size" placeholder="Ej. 4"></label></details>
    <p id="person-result" role="status"></p>
    <button class="btn" id="review-next">Ver turnos</button> <button class="btn sec" data-a="close">Cancelar</button>`);
  const fields=[...document.querySelectorAll('[data-person]')],expected=$('#expected-size'),result=$('#person-result');
  function readNames(){
    const mapping=new Map(),people=new Map(),added=new Map();
    let pending=0,error='';
    fields.forEach((field,i)=>{
      const {rows,name,match,month,year,n}=list[i],form=field.parentElement,box=form.parentElement;
      const value=field.value,target=team.find(w=>'id:'+w.id===value);
      const remember=box.querySelector('.remember'),newField=box.querySelector('.new-name');
      const extend=box.querySelector('.extend');
      extend.hidden=!target||match.candidates.length!==1||match.candidates[0]!==target||personKey(name).split(' ').length<=personKey(target.name).split(' ').length||!personKey(target.name).split(' ').every(t=>personKey(name).split(' ').includes(t));
      const enrich=!extend.hidden&&extend.querySelector('input').checked;
      const title=target?(enrich?name:target.name):value==='new'?newField.querySelector('input').value:value==='skip'?'Fila omitida':value?field.selectedOptions[0].text:name;
      box.querySelector('.link-title').textContent=title;
      const source=rows.length>1?rows.length+' meses':MES[month-1]+' '+year;
      const tag=target?'✓ Ficha existente':value==='new'?'Nueva ficha':value==='skip'?'Omitida':value?'Vinculada':match.candidates.length>1?'Elige entre varias fichas':'Elige una ficha';
      box.querySelector('.link-source').textContent=[tag,source,n>1?'Fila '+n:'',title!==name?'Archivo · '+name:''].filter(Boolean).join(' · ');
      box.dataset.state=!value?'pending':value==='new'?'new':value==='skip'?'skip':'linked';
      newField.hidden=value!=='new';
      remember.hidden=!target||match.candidates.length>1||personKey(name)===personKey(target.name)||(target.importAliases||[]).some(a=>personKey(a)===personKey(name));
      if(!value){pending++;return;}
      if(value==='skip'||value.startsWith('row:'))return;
      let person=target;
      if(value==='new'){
        const full=fullName(newField.querySelector('input').value);
        const key=personKey(full);
        if(!key){pending++;return;}
        const same=matchPerson(full,all);
        if(same.selected||all.some(w=>personKey(w.name)===key)){
          error='Ya existe una ficha para '+full+'. Selecciónala o reactívala en Cuadrante → Equipo.';return;
        }
        const equivalent=matchPerson(full,[...added.values()]).selected;
        if(!equivalent)added.set(key,{name:full,id:uid()});
        person=equivalent||added.get(key);
      }
      if(!person){pending++;return;}
      if(!people.has(person.id))people.set(person.id,{name:person.name,id:person.id,aliases:[]});
      const link=people.get(person.id);
      if(enrich){
        if(link.rename&&personKey(link.rename)!==personKey(name))error='Hay dos nombres para completar la misma ficha. Marca solo uno.';
        link.name=name;link.rename=name;
      }
      if(!remember.hidden&&remember.querySelector('input').checked)link.aliases.push(name);
      rows.forEach(row=>mapping.set(row,link));
    });
    fields.forEach((field,i)=>{
      if(!field.value.startsWith('row:'))return;
      let j=i;
      while(fields[j].value.startsWith('row:'))j=Number(fields[j].value.slice(4));
      const link=mapping.get(list[j].rows[0]);
      if(!link){error='Asigna primero la ficha de '+list[j].name+'.';return;}
      list[i].rows.forEach(row=>mapping.set(row,link));
    });
    $('#link-totals').innerHTML=`<span><b>${people.size-added.size}</b> Existentes</span><span><b>${added.size}</b> Nuevas</span><span><b>${pending}</b> Por revisar</span>`;
    const mismatch=expected.value&&Number(expected.value)!==people.size;
    result.textContent=error||[people.size+(people.size===1?' vigilante':' vigilantes'),added.size+(added.size===1?' alta':' altas'),(team.length+added.size)+(team.length+added.size===1?' ficha activa tras importar':' fichas activas tras importar'),pending?pending+' por asignar':'',mismatch?'Revisa la cantidad indicada':''].filter(Boolean).join(' · ');
    $('#review-next').disabled=!!(error||mismatch||(!people.size&&!pending));
    $('#review-next').textContent=pending?'Revisar pendientes':'Ver turnos';
    return mapping;
  }
  fields.forEach(field=>{
    const form=field.parentElement,box=form.parentElement,toggle=box.querySelector('.link-toggle');
    const expand=open=>{form.hidden=!open;toggle.textContent=open?'Listo':'Cambiar';toggle.setAttribute('aria-expanded',String(open));};
    toggle.onclick=()=>{if(!field.value){expand(true);field.focus();return;}expand(form.hidden);};
    field.onchange=()=>{
      form.querySelector('.extend input').checked=false;
      form.querySelector('.remember input').checked=list[+field.dataset.person].match.candidates.length===1&&field.value==='id:'+list[+field.dataset.person].match.candidates[0].id;
      readNames();
    };
    form.querySelector('.extend input').onchange=readNames;
    form.querySelector('.new-name input').oninput=readNames;
    form.querySelectorAll('[data-suggest]').forEach(button=>button.onclick=()=>{
      field.value='id:'+button.dataset.suggest;field.onchange();
      if(form.querySelector('.extend').hidden)expand(false);
    });
  });
  expected.oninput=readNames;
  readNames();
  $('#review-next').onclick=()=>{
    try{
      const missing=fields.find(field=>!field.value||field.value==='new'&&!field.parentElement.querySelector('.new-name input').value.trim());
      if(missing){
        const box=missing.closest('.link-person');
        if(missing.parentElement.hidden)box.querySelector('.link-toggle').click();
        box.scrollIntoView({block:'center'});return;
      }
      const data=reconcilePeople(res,readNames());
      if($('#review-next').disabled)return;
      previewImport(data,fname,file,true);
      $('#review-back').onclick=plannerBack;
    }catch(error){result.textContent=error.message;}
  };
}
// Una opción por ficha, aunque el archivo incluya varios meses.
function importProfiles(res){
  const names=new Map();
  for(const month of res.months)for(const w of month.workers){
    const name=w.rename||w.name;
    if(!/^POR DETERMINAR\b|^PA\d+$/i.test(norm(name)))names.set(w.profileId,name);
  }
  const options=[...names].map(([id,name],i)=>{
    const duplicate=[...names.values()].filter(n=>personKey(n)===personKey(name)).length>1;
    return `<option value="${esc(id)}">${esc(tcase(name))}${duplicate?' · ficha '+(i+1):''}${id===S.me?' · perfil actual':''}</option>`;
  });
  const others=workers().filter(w=>!names.has(w.id)&&!/^POR DETERMINAR\b|^PA\d+$/i.test(norm(w.name)));
  if(others.length)options.push(`<optgroup label="Otras fichas del equipo">${others.map(w=>`<option value="${esc(w.id)}">${esc(wname(w))}${w.id===S.me?' · perfil actual':''}</option>`).join('')}</optgroup>`);
  if(!options.length)return '<p class="warn">Solo hay puestos sin asignar. Podrás elegir tu perfil en Ajustes cuando tengas una ficha.</p>';
  return `<section class="card" id="import-profile"><div class="ct">${uiIcon('person')}<b>Mi perfil</b></div>
    <label>¿Quién eres?<select id="import-me" required><option value="">Elige tu nombre…</option>${options.join('')}</select></label>
    <div id="import-personal" hidden>
      <label>¿Eres responsable de equipo?<select required id="import-role">
        <option value="">Elige una opción…</option><option value="yes">Sí, soy responsable</option><option value="no">No</option>
      </select></label>
      <small>La respuesta actualiza tu ficha y el plus de responsable en tu nómina.</small>
      ${wayletField(0)}<small class="warn" role="status" id="discount-error"></small>
    </div></section>`;
}
function previewImport(res,fname,file,reviewed=false){
  if(!Array.isArray(res.months)||!res.months.length||res.months.some(m=>
    !Number.isInteger(m.year)||m.year<1900||m.year>2200||!Number.isInteger(m.month)||m.month<1||m.month>12||
    !Array.isArray(m.workers)||!m.workers.some(w=>w.cells?.some(Boolean))||
    m.workers.some(w=>typeof w.name!=='string'||!w.name.trim()||!Array.isArray(w.cells)||!Array.isArray(w.doubtful)||!Array.isArray(w.reported)||
      w.cells.slice(daysInMonth(m.year,m.month)).some(Boolean)||w.cells.some(c=>c!=null&&typeof c!=='string'))))throw new Error('El cuadrante no contiene meses y filas válidos.');
  res.skipped??=[];
  if(!reviewed)return reviewPeople(res,fname,file);
  const known=new Set(S.shifts.map(s=>s.code)),unknown=new Set(),newNames=new Set(),changes=[],discrepancies=[];let nuevas=0,dudosas=0,okTot=0,rows=0;
  for(const m of res.months)for(const w of m.workers){
    const ex=workers().find(x=>x.id===w.profileId);if(!ex)newNames.add(w.name);
    const existing=ex?storedCells(m.year,m.month,ex.id):[];
    const reference=ex?.reference?.[mkey(m.year,m.month)];
    const original=Array.isArray(reference?.cells)?reference.cells:null;
    w.cells.forEach((c,i)=>{
      if(!c||i>=daysInMonth(m.year,m.month))return;
      if(!known.has(c))unknown.add(c);
      const old=existing[i];
      if(c===old)return;
      // Comparar por día evita que una revisión del PDF deshaga otros cambios.
      const manual=original?(original[i]||null)!==(old||null)||(!reference.imported&&!!old)||reference.kept?.includes(i+1):!!old;
      if(old||manual)changes.push({y:m.year,m:m.month,wid:ex.id,name:ex.name,d:i+1,from:old,to:c,on:!manual});
      else nuevas++;
    });
    dudosas+=w.doubtful.filter(d=>d.why!=='Casilla vacía').length;
    // validación contra los totales que declara el propio PDF
    if(w.reported.length){
      rows++;
      const cfg=w.appTotals?S.config:{...S.config,nightEnd:'07:00'};
      const h=monthHours(w.cells,m.year,m.month,S.shifts,cfg);
      const totals=w.appTotals?[h.total,h.night,h.festive]:[h.total,null,h.night];
      if(totals.every((v,j)=>v==null||j>=w.reported.length||Math.abs(v-w.reported[j])<0.011))okTot++;
      else discrepancies.push(w.name+' · '+MES[m.month-1]+' '+m.year+' · '+totals.map((v,j)=>{
        if(v==null||j>=w.reported.length||Math.abs(v-w.reported[j])<0.011)return '';
        const label=!j?'Total':w.appTotals&&j===2?'Festivas':'Nocturnas';
        return label+' '+n1(v)+' h (archivo '+n1(w.reported[j])+' h)';
      }).filter(Boolean).join(' · '));
    }
  }
  const onlyExisting=!nuevas&&!newNames.size&&!res.months.some(m=>m.workers.some(w=>{
    const existing=workers().find(x=>x.id===w.profileId);
    return w.rename&&w.rename!==existing?.name||w.aliases?.some(alias=>!existing?.importAliases?.includes(alias));
  }));
  const repeated=onlyExisting&&!changes.length;
  window.__imp={res,changes,onlyExisting,unknown:[...unknown],newNames:[...newNames],fname,file};
  sheet(`<h2>Vista previa</h2>${importProfiles(res)}${repeated?'<p class="card">Todos los turnos detectados ya están guardados. Se conservarán el cuadrante y sus cambios.</p>':''}<p><b>${res.months.length} ${res.months.length===1?'mes':'meses'}</b> (${MES[res.months[0].month-1]} ${res.months[0].year} – ${MES[res.months.at(-1).month-1]} ${res.months.at(-1).year}) · ${new Set(res.months.flatMap(m=>m.workers.map(w=>w.profileId))).size} vigilantes</p>
  ${res.skipped.length?`<p class="muted">Páginas omitidas: ${res.skipped.map(s=>esc('p.'+s.page+' · '+(s.reason||'Formato sin reconocer'))).join(', ')}.</p>`:''}
  ${rows?`<p>${okTot===rows?'✓':'⚠'} Horas verificadas en <b>${okTot} de ${rows}</b> filas.</p>`:'<p class="muted">El archivo no incluye totales de horas para comparar.</p>'}
  ${discrepancies.length?`<details class="card" open><summary>Revisar diferencias de horas</summary>${discrepancies.map(x=>`<p class="warn">${esc(x)}</p>`).join('')}</details>`:''}
  <p>${dudosas?`<span class="warn">⚠ ${dudosas} casillas dudosas</span>`:'✓ 0 casillas dudosas'}</p>
  ${[...new Set(res.months.flatMap(m=>m.workers.map(w=>w.rename).filter(Boolean)))].map(n=>`<p>Se completará el nombre de la ficha · ${esc(n)}</p>`).join('')}
  ${newNames.size?`<p>Se crearán ${newNames.size} perfiles: ${[...newNames].map(n=>esc(tcase(n))).join(', ')}</p>`:''}
  ${unknown.size?`<p class="warn">Códigos nuevos: ${[...unknown].map(esc).join(', ')}. Se crearán como «ausencia» gris; edítalos en Ajustes → Turnos y cómputo.</p>`:''}
  ${res.months.some(m=>m.workers.some(w=>!enrolled(w.profileId,mkey(m.year,m.month))))?'<p class="warn">Hay vigilantes desmarcados en esos meses. Sus turnos se guardarán sin activarlos. Puedes recuperarlos en Planificación → Equipo y revisión → Vigilantes por mes.</p>':''}
  <details><summary>Ver cuadrante leído por mes</summary>
  ${res.months.map(m=>`<details><summary>${MES[m.month-1]} ${m.year} · ${m.workers.length} filas</summary>
  ${(m.warnings||[]).map(w=>`<div class="warn">${esc(w)}</div>`).join('')}
  <div style="overflow:auto"><table><thead><tr><th>Vigilante</th>${Array.from({length:daysInMonth(m.year,m.month)},(_,i)=>`<th>${i+1}</th>`).join('')}</tr></thead>
  <tbody>${m.workers.map(w=>`<tr><th>${esc(w.name)}</th>${Array.from({length:daysInMonth(m.year,m.month)},(_,i)=>`<td>${esc(w.cells[i]||'—')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
  ${m.workers.flatMap(w=>w.doubtful.filter(d=>d.why!=='Casilla vacía').map(d=>`<div class="warn">${esc(w.name)} · día ${esc(d.day)} · ${esc(d.why)}</div>`)).join('')}</details>`).join('')}</details>
  <p>Casillas nuevas: ${nuevas} · <b>Cambios sobre lo existente: ${changes.length}</b></p>
  ${changes.some(c=>!c.on)?'<p class="muted">Se conservan tus cambios manuales. Marca solo las casillas que quieras sustituir por las del archivo.</p>':''}
  ${changes.length?`<div style="max-height:30vh;overflow:auto">${changes.map((c,i)=>`<label class="chg" style="display:block;color:var(--tx)"><input type="checkbox" ${c.on?'checked':''} data-ci="${i}"> ${esc(c.name)} · ${c.d}/${c.m}/${c.y}: ${esc(c.from||'Vacío')} → <b>${esc(c.to)}</b></label>`).join('')}</div>`:''}
  <div class="row" style="margin-top:12px"><button class="btn" id="imok">${repeated?'Conservar y cerrar':'Aplicar'}</button><button class="btn sec" id="review-back">Volver a fichas</button><button class="btn sec" data-a="close">Cancelar</button></div>`);
  const who=$('#import-me'),role=$('#import-role'),discount=$('#import-profile [name=discount]');
  const showAction=()=>{
    const keep=onlyExisting&&!changes.some(c=>c.on);
    $('#imok').textContent=keep?(who?'Guardar perfil':'Conservar y cerrar'):'Aplicar';
    const invalid=who&&wayletAmount(discount)===null;
    if(who)$('#discount-error').textContent=invalid?discount.validationMessage:'';
    $('#imok').disabled=!!who&&(!who.value||!role.value||invalid);
  };
  if(who){
    who.onchange=()=>{
      const person=workers().find(w=>w.id===who.value);
      $('#import-personal').hidden=!who.value;
      role.value='';
      discount.value=travelConfig(person?.travel).discount.toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:3});
      wayletAmount(discount);showAction();
    };
    role.onchange=discount.oninput=showAction;
  }
  $('#sheetbox').querySelectorAll('[data-ci]').forEach(c=>c.onchange=()=>{changes[+c.dataset.ci].on=c.checked;showAction();});
  showAction();
  $('#imok').onclick=()=>{if($('#imok').disabled)return;$('#imok').disabled=true;applyImport();};
}
async function applyImport(){

  const pending=window.__imp;
  if(!pending)return;
  const {res,changes,unknown,fname,file,onlyExisting}=pending;
  const who=$('#import-me'),role=$('#import-role'),field=$('#import-profile [name=discount]');
  const id=who?.value,resp=role?.value,discount=field?wayletAmount(field):null;
  if(who&&(!id||!['yes','no'].includes(resp)||discount===null))return;
  function applyProfile(){
    if(!id)return;
    const person=workers().find(w=>w.id===id);
    if(!person)return;
    selectProfile(id);
    setResponsible(person,resp==='yes');
    person.travel={...person.travel,discount};
  }
  if(onlyExisting&&!changes.some(c=>c.on)){applyProfile();save();delete window.__imp;if(file)archiveRoster(file,fname);closeSheet();render();return;}
  const skip=new Set(changes.filter(c=>!c.on).map(c=>`${c.wid}|${c.y}|${c.m}|${c.d}`));
  const incoming=res.months.flatMap(m=>m.workers.flatMap(w=>w.cells.flatMap((to,j)=>to&&!skip.has(`${w.profileId}|${m.year}|${m.month}|${j+1}`)&&enrolled(w.profileId,mkey(m.year,m.month))&&j<daysInMonth(m.year,m.month)?[{wid:w.profileId,date:iso(m.year,m.month,j+1),to,name:w.name}]:[])));
  const changed=incoming.filter(c=>codeOn(c.wid,c.date)!==c.to);
  if(!checkSchedule(changed)){$('#imok').disabled=false;return;}
  const review=workWarnings(changed);
  const pendingCells=new Map(incoming.map(c=>[c.wid+'|'+c.date,c.to]));
  const ids=new Set([...workers().map(w=>w.id),...incoming.map(c=>c.wid)]);
  const proposed=(y,m)=>Object.fromEntries([...ids].map(id=>[id,cells(y,m,id).map((code,i)=>pendingCells.get(id+'|'+iso(y,m,i+1))??code)]));
  for(const {year:y,month:m} of res.months){
   const gaps=coverage(proposed(y,m),proposed(...prevYM(y,m)),y,m,S.shifts,S.config.minStaff??1);
   if(gaps.length){
    const first=gaps[0];
    review.push(gapMessage(first.day,m,y,...first.gaps[0])+' · '+gaps.length+' días con huecos en '+MES[m-1]);
   }
  }
  if(!approveReview([...new Set(review)])){$('#imok').disabled=false;return;}
  const options=$('#sheetbox').querySelectorAll('[data-ci],#import-profile select,#import-profile input');
  options.forEach(c=>c.disabled=true);
  const saved=await storeSnapshot('Antes de importar');
  options.forEach(c=>c.disabled=false);
  if(window.__imp!==pending||!$('#lock').hidden){if(window.__imp===pending)$('#imok').disabled=false;return;}
  if(!saved&&!confirm('No se pudo guardar la copia local. ¿Continuar sin ella?')){$('#imok').disabled=false;return;}
  delete window.__imp;
  if(file)archiveRoster(file,fname);
  saveVersion(`Antes de importar ${fname}`);
  const acceptedCodes=new Set(res.months.flatMap(m=>m.workers.flatMap(w=>w.cells.filter((c,i)=>!skip.has(`${w.profileId}|${m.year}|${m.month}|${i+1}`)))));
  unknown.filter(c=>acceptedCodes.has(c)).forEach(c=>S.shifts.push({code:c,name:c,color:'#94a3b8',kind:'absence'}));
  for(const m of res.months)for(const w of m.workers){
    let ex=workers().find(x=>x.id===w.profileId);
    if(!ex){ex={id:w.profileId,service:S.service,name:w.name,color:COLORS[S.workers.length%COLORS.length],responsable:false,notes:norm(w.name)==='POR DETERMINAR'?'Puesto sin asignar':''};S.workers.push(ex);}
    ex.reference??={};
    const key=mkey(m.year,m.month),previous=ex.reference[key];
    const prior=storedCells(m.year,m.month,ex.id);
    // Las casillas sin lectura o descartadas en la vista previa no cambian la referencia.
    const kept=[];
    const reference=prior.map((code,i)=>{
      const incoming=w.cells[i],ignored=skip.has(`${ex.id}|${m.year}|${m.month}|${i+1}`);
      if(incoming&&!ignored)return incoming;
      if(ignored||previous?.kept?.includes(i+1)||(!previous?.imported&&code))kept.push(i+1);
      return previous?previous.cells[i]||null:code;
    });
    ex.reference[key]={imported:true,cells:reference,kept};
    if(w.rename&&ex.name!==w.rename){
      ex.importAliases=[...new Set([...(ex.importAliases||[]),ex.name])];
      ex.name=w.rename;
    }
    if(w.aliases?.length)ex.importAliases=[...new Set([...(ex.importAliases||[]),...w.aliases])];
    w.cells.forEach((c,i)=>{if(i<daysInMonth(m.year,m.month)&&c&&!skip.has(`${ex.id}|${m.year}|${m.month}|${i+1}`))setCell(m.year,m.month,ex.id,i+1,c);});
  }
  applyProfile();
  recordEdits(changes.filter(c=>c.on).map(c=>({wid:c.wid,date:iso(c.y,c.m,c.d),from:c.from,to:c.to})));
  S.lastAction={type:'version',ts:S.history[0].ts};
  const nowD=new Date(),cur=res.months.find(m=>m.year===nowD.getFullYear()&&m.month===nowD.getMonth()+1),first=cur||res.months[0];V.y=first.year;V.m=first.month;V.date=iso(V.y,V.m,1);V.mode='mes';V.external=false;V.f='all';save();closeSheet();tab='cuadrante';render();$('#content-scroll').scrollTop=0;
}
function showHistory(){sheet(`<h2>Versiones anteriores</h2>${S.history.length?'<button class="btn sm" data-a="compare">Comparar versiones</button>':''}`+(S.history.length?S.history.map((h,i)=>`<div class="wl"><div class="sp">${esc(h.desc)}<div class="muted">${new Date(h.ts).toLocaleString('es-ES')}</div></div><button class="btn sec sm" data-r="${i}">Restaurar</button></div>`).join(''):'<p class="muted">Aún no hay versiones.</p>')+`<br><button class="btn sec" data-a="close">Cerrar</button>`);
  $('#sheetbox').querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{
    if(restoreVersion(S.history[+b.dataset.r])){closeSheet();render();}
  });
}

// ---------- exportar ----------
async function backupDigest(data){
  const bytes=new TextEncoder().encode(JSON.stringify(data));
  const result=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(result),v=>v.toString(16).padStart(2,'0')).join('');
}
async function exportBackup(previous=null){
  sheet(`<h2>Guardar copia</h2><p>El archivo JSON contiene datos personales y los PDF incluidos. Cualquiera que tenga el archivo podrá leerlos. Guárdalo en una carpeta privada.</p>
    <p role="status" id="backup-status">Preparando archivo…</p>
    <button class="btn" id="backup-save" disabled>Guardar archivo</button>`);
  const msg=$('#backup-status'),button=$('#backup-save');
  try{
    const copy=previous?{...previous,pinHash:null}:await backup();
    if(!button.isConnected)return;
    const payload=structuredClone(copy);
    if(globalThis.crypto?.subtle)payload.integrity=await backupDigest(payload);
    if(!button.isConnected)return;
    const blob=new Blob([JSON.stringify(payload)],{type:'application/json'});
    const name='gestion-indra-'+(previous?'convertida-':'')+todayStr()+'.json';
    msg.textContent=copy.workers.length+' fichas · '+Object.keys(copy.plan).length+' meses · '+(copy.pdfs?.length||0)+' PDF';
    button.disabled=false;
    button.onclick=async()=>{
      button.disabled=true;
      try{
        if(!await shareFile(blob,name)||!button.isConnected)return;
        if(!previous){S.lastBackup=copy.lastBackup;save();}
        closeSheet();render();
      }catch{msg.textContent='No se pudo guardar el archivo. Vuelve a intentarlo.';}
      finally{button.disabled=false;}
    };
  }catch(err){msg.textContent='No se pudo crear la copia. '+err.message;}
}
function openLegacyBackup(file,one=false){
  sheet(`<h2>Copia antigua cifrada</h2>
    <form id="secret-form">
      <p>Esta copia necesita su contraseña original. Puedes guardar una versión sin contraseña sin cambiar los datos del dispositivo.</p>
      <label>Contraseña original<input id="pass" type="password" required autocomplete="current-password"></label>
      <p role="status"></p><button class="btn">${one?'Elegir mes':'Restaurar copia'}</button>
      <button class="btn sec" value="convert">Guardar sin contraseña</button>
    </form>`);
  const form=$('#secret-form'),msg=form.querySelector('p[role]');
  form.onsubmit=async e=>{
    e.preventDefault();
    const convert=e.submitter?.value==='convert';
    const buttons=form.querySelectorAll('button');
    buttons.forEach(b=>b.disabled=true);
    msg.textContent='Verificando…';
    try{
      const data=await unseal(file,$('#pass').value);
      if(!form.isConnected||!$('#lock').hidden)return;
      closeSheet();
      await restoreBackup(null,data,convert,one);
    }catch{msg.textContent='Contraseña incorrecta o archivo dañado. Tus datos siguen intactos.';}
    finally{buttons.forEach(b=>b.disabled=false);}
  };
}
async function backup(){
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
    const copy={...S,pinHash:null,lastBackup:Date.now(),pdfs};
    return copy;
}
async function restoreBackup(file,decoded=null,convert=false,one=false){
  try{
    let input=decoded;
    if(!input){
      const raw=await file.text();
      try{input=JSON.parse(raw);}
      catch{throw Error('Elige un archivo JSON de Gestión Indra completo. Se conservan tus datos.');}
    }
    if(!input||typeof input!=='object'||Array.isArray(input))throw Error('El archivo no es una copia válida.');
    if(!decoded&&input.format==='indra-aes-v1')return openLegacyBackup(input,one);
    const {integrity,...payload}=input;
    if('integrity' in input&&integrity!==await backupDigest(payload))throw Error('El archivo cambió o está dañado. Se conservan tus datos.');
    const {pdfs,...state}=payload;
    if(state.v!==1||!Array.isArray(state.workers)||!state.plan||typeof state.plan!=='object')throw new Error('El archivo no es una copia válida.');
    const restored=Object.assign(fresh(),state);
    const record=value=>value&&typeof value==='object'&&!Array.isArray(value);
    const validTime=t=>typeof t==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t);
    const validMonth=k=>/^\d{4}-(0[1-9]|1[0-2])$/.test(k);
    const duplicateIds=rows=>{
      const ids=rows.map(r=>r?.id).filter(Boolean);
      return new Set(ids).size!==ids.length;
    };
    function validRoster(plan,team,strict=false){
      const ids=new Set(team?.map?.(w=>w?.id)),codes=new Set(restored.shifts.map(s=>s.code));
      return record(plan)&&Array.isArray(team)&&!duplicateIds(team)&&
        team.every(w=>typeof w?.id==='string'&&w.id&&typeof w.name==='string'&&
          (w.excludedMonths==null||Array.isArray(w.excludedMonths)&&w.excludedMonths.every(validMonth))&&
          validTable(w.reference,(ref,k)=>validMonth(k)&&Array.isArray(ref?.cells)&&
            ref.cells.every(c=>c==null||typeof c==='string')&&
            (ref.kept==null||Array.isArray(ref.kept)&&ref.kept.every(day=>Number.isInteger(day)&&day>0&&day<=31))))&&
        Object.entries(plan).every(([key,month])=>validMonth(key)&&record(month)&&
          Object.entries(month).every(([id,row])=>Array.isArray(row)&&
            (!strict||ids.has(id)||!row.some(Boolean))&&!row.slice(daysInMonth(...key.split('-').map(Number))).some(Boolean)&&
            row.every(code=>code==null||typeof code==='string'&&(!strict||!code||codes.has(code)))));
    }
    function validDuty(d){
      const day=calendarDate;
      const flags=(table,valid)=>table==null||record(table)&&Object.entries(table).every(([key,v])=>valid(key)&&typeof v==='boolean');
      return record(d)&&(d.from==null||d.from===''||day(d.from))&&(d.byHour==null||typeof d.byHour==='boolean')&&
        flags(d.days,day)&&flags(d.adjust,validMonth)&&
        (d.categories==null||record(d.categories)&&Object.entries(d.categories).every(([k,v])=>validMonth(k)&&Object.hasOwn(PCATS,v)));
    }
    const bounded=(v,max=Number.MAX_SAFE_INTEGER)=>v==null||
      (typeof v==='number'||typeof v==='string'&&v.trim()!=='')&&Number.isFinite(+v)&&+v>=0&&+v<=max;
    const validTable=(obj,check)=>obj==null||record(obj)&&Object.entries(obj).every(([k,v])=>check(v,k));
    const validAdjust=o=>record(o)&&['extraH','special','km','locomotion','plus','ded','hForm','hRad','hAer','hFil','hRadA','d1','d2','d3','d4','d5'].every(k=>bounded(o[k]))&&
      (o.special==null||Number.isInteger(+o.special)&&+o.special<=2);
    const validGames=o=>record(o)&&['pFer','pRia'].every(k=>o[k]==null||bounded(o[k])&&Number.isInteger(+o[k]))&&bounded(o.rateFer)&&bounded(o.rateRia);
    const validFlags=p=>['venc','resp'].every(k=>!Object.hasOwn(p,k)||typeof p[k]==='boolean');
    const validProfile=p=>p==null||record(p)&&validFlags(p)&&bounded(p.jornada,100)&&+p.jornada>=1&&
      bounded(p.irpfFix,47)&&typeof p.resp==='boolean'&&['hora','pct'].includes(p.respMode)&&
      Object.hasOwn(PCATS,p.cat)&&typeof p.ingreso==='string'&&validDuty({from:p.ingreso})&&
      ['pgMar','pgJul','pgNav'].every(k=>['int','pro'].includes(p[k]));
    const validLog=x=>Array.isArray(x?.changes)&&x.changes.every(validChange);
    const hours=v=>bounded(v,744)&&+v>0;
    if(restored.workers.some(w=>!validTravel(w?.travel))||!validTable(restored.rotations,v=>Array.isArray(v)&&v.length===4&&v.every(id=>typeof id==='string')))throw Error('Revisa los repostajes y la rotación de Navidad en la copia.');
    if(!record(restored.config)||!validTable(restored.config.hoursByMonth,(v,k)=>validMonth(k)&&hours(v))||
      !validTable(restored.config.hoursByYear,(v,k)=>/^\d{4}$/.test(k)&&hours(v))||
      (restored.config.holidays!=null&&!Array.isArray(restored.config.holidays))||
      (restored.lastPattern!=null&&(!Array.isArray(restored.lastPattern)||restored.lastPattern.some(c=>typeof c!=='string')))||
      restored.workers.some(w=>!validTable(w?.annualGoal,(v,k)=>/^\d{4}$/.test(k)&&bounded(v,8784)&&+v>0))||
      (restored.pay?.jornada!=null&&(!bounded(restored.pay.jornada,100)||+restored.pay.jornada<1))||
      !validTable(restored.payM,(mm,k)=>validMonth(k)&&validAdjust(mm)&&validGames(mm)&&validTable(mm.matches,validGames)&&validTable(mm.adjustments,validAdjust)))
      throw Error('Revisa los cómputos, las secuencias o los conceptos de nómina de la copia. No se han sustituido tus datos.');
    if(!record(state.plan)||!record(restored.config)||!Array.isArray(restored.services)||
      !restored.services.some(s=>s?.id===restored.service)||!Array.isArray(restored.shifts)||
      !Array.isArray(restored.tasks)||!Array.isArray(restored.external||[])||
      restored.services.some(s=>!s?.id||typeof s.name!=='string')||duplicateIds(restored.services)||
      restored.shifts.some(s=>!s?.code||typeof s.code!=='string'||!['work','absence','off'].includes(s.kind)||(s.kind==='work'&&(!validTime(s.start)||!validTime(s.end)||s.start===s.end)))||
      new Set(restored.shifts.map(s=>s.code)).size!==restored.shifts.length||
      !Array.isArray(restored.history)||!Array.isArray(restored.swaps)||duplicateIds(restored.swaps)||!restored.swaps.every(validLog)||
      restored.tasks.some(t=>!t?.id||typeof t.title!=='string'||(t.sub!=null&&(!Array.isArray(t.sub)||t.sub.some(item=>typeof item?.t!=='string')))||
        (t.photos!=null&&!Array.isArray(t.photos))||['date','due'].some(k=>t[k]!=null&&typeof t[k]!=='string'))||duplicateIds(restored.tasks)||
      !record(restored.payM)||Object.values(restored.payM).some(mm=>!record(mm))||
      !record(restored.pay)||!validFlags(restored.pay)||(restored.pay.cat!=null&&!Object.hasOwn(PCATS,restored.pay.cat))||
      (restored.pay.duty!=null&&(!record(restored.pay.duty)||!Object.values(restored.pay.duty).every(validDuty)))||
      !record(restored.noResp)||!record(restored.notes)||
      !validRoster(state.plan,restored.workers,true)||restored.workers.some(w=>!validProfile(w.payProfile)||w.responsable!=null&&typeof w.responsable!=='boolean')||duplicateIds(restored.external||[])||
      (restored.me!=null&&restored.me!==''&&!restored.workers.some(w=>w.id===restored.me))||
      (restored.edits!=null&&(!Array.isArray(restored.edits)||!restored.edits.every(validLog)))||
      (restored.lastAction!=null&&(restored.lastAction.type==='version'?!Number.isFinite(restored.lastAction.ts):!validLog(restored.lastAction)))||
      restored.history.some(h=>!h||h.shifts!=null&&(!Array.isArray(h.shifts)||h.shifts.some(s=>!s?.code))||!validRoster(JSON.parse(h.plan),JSON.parse(h.workers)))||
      (restored.external||[]).some(job=>!job?.id||!restored.workers.some(w=>w.id===job.owner)||!usableJob(job)||!bounded(job.km)||!bounded(job.plus)||job.armed!=null&&typeof job.armed!=='boolean'))
      throw new Error('Hay datos incompletos o repetidos. Se conserva la información actual.');
    prepareState(restored);
    if(pdfs!=null&&(!Array.isArray(pdfs)||duplicateIds(pdfs)))throw Error('Archivo de documentos no válido.');
    const files=pdfs?.map(({id,name,ts,data})=>{
      if(typeof id!=='string'||typeof name!=='string'||typeof data!=='string'||!Number.isFinite(ts))throw new Error('El archivo contiene un PDF no válido.');
      const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
      if(!new TextDecoder().decode(bytes.subarray(0,1024)).includes('%PDF-'))throw Error('No se reconoce la cabecera de un PDF.');
      const blob=new Blob([bytes],{type:'application/pdf'});
      return {id,name,ts,type:blob.type,size:blob.size,blob};
    });
    if(convert)return exportBackup(payload);
    if(one)return monthRecovery(restored);
    const stamp=new Date(restored.lastBackup);
    const date=Number.isFinite(restored.lastBackup)&&restored.lastBackup>0&&Number.isFinite(+stamp)
      ?stamp.toLocaleString('es-ES',{dateStyle:'medium',timeStyle:'short'}):'Fecha desconocida';
    const months=Object.keys(restored.plan).length;
    const summary=[`Cargar copia · ${date}`,`${restored.workers.length} fichas · ${months} ${months===1?'mes':'meses'}`,
      files?`Se sustituirán los PDF actuales por los de la copia (${files.length}).`:'Se conservarán los PDF actuales.',
      'Se guardará una copia local antes del cambio.','¿Sustituir los datos de este dispositivo?'];
    if(!confirm(summary.join('\n')))return;
    restored.pinHash=S.pinHash;
    await replaceState(restored,files);
    const notice=document.createElement('div');
    notice.className='restore-notice';notice.setAttribute('role','status');
    notice.textContent='Copia cargada correctamente';
    document.body.append(notice);setTimeout(()=>notice.remove(),3500);
  }catch(e){alert('No se pudo restaurar la copia: '+e.message);}
}
async function shareFile(blob,name){
  try{const f=new File([blob],name,{type:blob.type});if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:name});return true;}}catch(e){if(e&&e.name==='AbortError')return false;}
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),8000);return true;
}
const download=(name,txt,type)=>shareFile(new Blob([txt],{type}),name);
const xScope=(year=false)=>(V.xw&&V.xw!=='all'?workers(true).filter(w=>w.id===V.xw):workers()).filter(w=>year?MES.some((_,i)=>included(w,mkey(V.y,i+1))):included(w,mkey(V.y,V.m)));
function csvField(value){
  const text=String(value);
  return '"'+text.replace(/"/g,'""')+'"';
}
function exportCSV(){if(!xScope().length)return alert('Sin vigilantes seleccionados para este mes.');const n=daysInMonth(V.y,V.m);const rows=[['Vigilante',...[...Array(n)].map((_,i)=>i+1),'Horas','Nocturnas','Festivas']];xScope().forEach(w=>{const c=cells(V.y,V.m,w.id),h=monthHours(c,V.y,V.m,S.shifts,S.config);rows.push([w.name,...c.map(x=>x||''),h.total,h.night,h.festive]);});download(`cuadrante-${mkey(V.y,V.m)}.csv`,'\ufeff'+rows.map(r=>r.map(csvField).join(';')).join('\r\n'),'text/csv;charset=utf-8');}
function exportXLSX(){
  if(!window.XLSX){alert('No se cargó el módulo de Excel.');return;}
  const ws=xScope(true),wb=XLSX.utils.book_new(),months=Object.keys(S.plan).filter(k=>k.startsWith(V.y+'-')).sort();
  if(!ws.length||!months.some(key=>ws.some(w=>included(w,key)&&S.plan[key][w.id]?.some(Boolean)))){alert('No hay turnos para la selección de '+V.y);return;}
  const resumen=[['Vigilante',...MES.map(m=>m.slice(0,3)),'Total año']];
  ws.forEach(w=>{const r=[w.name];let tot=0;for(let m=1;m<=12;m++){const h=monthHours(cells(V.y,m,w.id),V.y,m,S.shifts,S.config).total;r.push(h||'');tot+=h;}r.push(tot);resumen.push(r);});
  XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(resumen),'Resumen anual');
  months.forEach(k=>{const m=+k.split('-')[1],n=daysInMonth(V.y,m);const rows=[['Vigilante',...[...Array(n)].map((_,i)=>i+1),'Horas','Nocturnas','Festivas']];
    ws.filter(w=>included(w,k)).forEach(w=>{const c=cells(V.y,m,w.id),h=monthHours(c,V.y,m,S.shifts,S.config);rows.push([w.name,...c.map(x=>x||''),h.total,h.night,h.festive]);});
    XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(rows),MES[m-1]);});
  const out=XLSX.write(wb,{bookType:'xlsx',type:'array'});
  shareFile(new Blob([out],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),`cuadrante-${V.y}.xlsx`);
}
const hex=c=>{const n=parseInt((c||'#64748b').slice(1),16);return [n>>16&255,n>>8&255,n&255];};
function exportPDF(){
  const J=window.jspdf&&window.jspdf.jsPDF;if(!J){alert('No se cargó el módulo de PDF.');return;}
  if(!xScope().length)return alert('Sin vigilantes seleccionados para este mes.');
  const SWAPS=swapSet();
  const ws=xScope(),y=V.y,m=V.m,n=daysInMonth(y,m),doc=new J({orientation:'landscape',unit:'mm',format:'a4'});
  const x0=10,nameW=52,hW=30,cw=(297-20-nameW-hW)/n,rh=8;let yy=18;
  const head=()=>{doc.setFont('helvetica','bold');doc.setFontSize(14);doc.setTextColor(20);doc.text(`${S.services.find(s=>s.id===S.service).name} · ${MES[m-1]} ${y}`,x0,12);yy=18;
    doc.setFontSize(7);doc.setTextColor(60);for(let d=1;d<=n;d++){const cx=x0+nameW+(d-1)*cw+cw/2,we=[0,6].includes(dow(y,m,d));if(we){doc.setFillColor(230,232,238);doc.rect(x0+nameW+(d-1)*cw,yy-1,cw,rh+1,'F');}doc.text(DS[dow(y,m,d)],cx,yy+2.5,{align:'center'});doc.text(String(d),cx,yy+5.5,{align:'center'});}
    doc.text('Horas  Noct.  Fest.',x0+nameW+n*cw+2,yy+4);yy+=rh+1;};
  head();
  for(const w of ws){if(yy>186){doc.addPage();head();}
    const c=cells(y,m,w.id),h=monthHours(c,y,m,S.shifts,S.config);doc.setFont('helvetica','bold');doc.setFontSize(7.5);doc.setTextColor(20);
    const [r,g,b]=hex(w.color);doc.setFillColor(r,g,b);doc.circle(x0+2,yy+rh/2,1.4,'F');const width=doc.getTextWidth(w.name);
    if(width>nameW-7)doc.setFontSize(7.5*(nameW-7)/width);
    doc.text(w.name,x0+5,yy+rh/2+1);doc.setFontSize(7.5);
    c.forEach((code,i)=>{const x=x0+nameW+i*cw;if(code){const s=shiftBy(code),[r2,g2,b2]=hex(s?s.color:'#64748b');doc.setFillColor(r2,g2,b2);doc.roundedRect(x+0.3,yy+0.5,cw-0.6,rh-1,0.8,0.8,'F');doc.setTextColor(255);doc.setFontSize(code.length>2?5:6.5);doc.setFont('helvetica','bold');doc.text(code,x+cw/2,yy+rh/2+1,{align:'center'});}
      if(SWAPS.has(w.id+'|'+iso(y,m,i+1))){doc.setDrawColor(20);doc.setLineDashPattern([0.6,0.6],0);doc.rect(x+0.3,yy+0.5,cw-0.6,rh-1);doc.setLineDashPattern([],0);}});
    doc.setTextColor(20);doc.setFont('helvetica','normal');doc.setFontSize(7);doc.text(`${n1(h.total)}   ${n1(h.night)}   ${n1(h.festive)}`,x0+nameW+n*cw+2,yy+rh/2+1);
    doc.setDrawColor(220);doc.line(x0,yy+rh,x0+nameW+n*cw+hW,yy+rh);yy+=rh;}
  yy+=6;doc.setFontSize(7);let lx=x0;const used=new Set();ws.forEach(w=>cells(y,m,w.id).forEach(c=>c&&used.add(c)));
  S.shifts.filter(s=>used.has(s.code)).forEach(s=>{const [r,g,b]=hex(s.color);doc.setFillColor(r,g,b);doc.rect(lx,yy-2.5,4,4,'F');doc.setTextColor(30);const t=`${s.code} ${s.name}${s.start?` ${s.start}-${s.end}`:''}`;doc.text(t,lx+5.5,yy+0.7);lx+=doc.getTextWidth(t)+11;if(lx>250){lx=x0;yy+=6;}});
  doc.setTextColor(120);doc.text('Recuadro discontinuo = turno modificado por un cambio registrado',x0,yy+8);
  shareFile(doc.output('blob'),`cuadrante-${mkey(y,m)}.pdf`);
}

function icsEsc(t){return String(t||'').replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\r\n?|\n/g,'\\n');}
function calendarText(lines){
  const encoder=new TextEncoder();
  return lines.map(line=>{
    let out='',length=0;
    for(const char of line){
      const size=encoder.encode(char).length;
      if(length+size>75){out+='\r\n ';length=1;}
      out+=char;length+=size;
    }
    return out;
  }).join('\r\n')+'\r\n';
}
function exportICS(){
  const wid=V.calendarWorker||S.me;const w=S.workers.find(x=>x.id===wid);if(!w){alert('Elige primero tu nombre en Ajustes → Mi perfil (o un vigilante en «Quién»).');return;}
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
  if(S.icsExternal){
    const periods=new Set((S.external||[]).filter(r=>usableJob(r)&&r.owner===wid).map(r=>r.date.slice(0,7)));
    for(const period of periods){
      const [year,month]=period.split('-').map(Number);
      for(const job of outsideMonth(year,month,wid)){
        if(job.conflict)continue;
        const [start,end]=interval(null,job.date,job);
        ne++;
        L.push('BEGIN:VEVENT',`UID:externo-${encodeURIComponent(job.id)}@gestion-servicio`,`DTSTAMP:${stamp}`,`SEQUENCE:${seq}`,
          `DTSTART;TZID=Europe/Madrid:${f(start)}`,`DTEND;TZID=Europe/Madrid:${f(end)}`,
          `SUMMARY:${icsEsc('EXT · '+job.name)}`);
        al.forEach(min=>L.push(...alarm(min,'Otro servicio '+job.start+'–'+job.end)));
        L.push('END:VEVENT');
      }
    }
  }
  if(S.icsTasks)S.tasks.forEach(t=>{
    if(t.done||recordKind(t)!=='Tareas'||(t.owner?t.owner!==wid:!!t.assignedName))return;
    // datetime-local expresa hora de Madrid, incluso al exportar desde otra zona.
    const match=typeof t.due==='string'&&t.due.match(/^(\d{4}-\d\d-\d\d)T([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d(?:\.\d+)?)?$/);
    if(!match||!calendarDate(match[1]))return;
    const st=Date.parse(t.due.slice(0,16)+':00Z')/60000;
    ne++;
    L.push('BEGIN:VEVENT',`UID:tarea-${t.id}@gestion-servicio`,`DTSTAMP:${stamp}`,`SEQUENCE:${seq}`,`DTSTART;TZID=Europe/Madrid:${f(st)}`,`DTEND;TZID=Europe/Madrid:${f(st+30)}`,`SUMMARY:${icsEsc('Tarea: '+t.title)}`,...alarm(0,t.title),'END:VEVENT');});
  L.push('END:VCALENDAR');if(!ne){alert('No hay turnos que exportar.');return;}
  shareFile(new Blob([calendarText(L)],{type:'text/calendar'}),`turnos-${w.name.split(' ')[0].toLowerCase()}.ics`);
}


// ---------- nómina ----------
const PV={panel:'summary',y:null,m:null,hide:false,auto:true};
const raiseLabel=y=>'+'+INC[y].toLocaleString('es-ES')+' %';
function payPeriod(y,m,auto=false){
  if(!auto&&(!PYEARS.includes(y)||m<1||m>12))return;
  shareMonth(y,m);
  Object.assign(PV,{y,m,auto});
  render();$('#content-scroll').scrollTop=0;
}
function currentPay(force=false){
  const n=new Date(),y=n.getFullYear(),m=n.getMonth()+1;
  if(force||(tab==='nomina'&&PV.auto&&(y!==PV.y||m!==PV.m)&&
      !document.activeElement?.matches('input,textarea,select')))payPeriod(y,m,true);
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&$('#sheet').hidden)currentPay();});
setInterval(()=>{if(!document.hidden&&$('#sheet').hidden)currentPay();},30000);
const r1=n=>Math.round((n+Number.EPSILON)*100)/100;
const defaultHours=y=>y>=2027?148.5:162;
const compFor=(y,m)=>+(m&&S.config.hoursByMonth?.[mkey(y,m)])||+S.config.hoursByYear?.[y]||defaultHours(y);
function monthTarget(y,m){
  const key=mkey(y,m),value=compFor(y,m),manual=!!S.config.hoursByMonth?.[key];
  return `<div class="salary-source"><span>Tipo de cómputo</span>
    <div class="seg" role="group" aria-label="Tipo de cómputo">
    ${[162,148.5].map(h=>`<button class="btn ${value===h?'':'sec'} sm" data-a="month-target" data-period="${key}" data-limit="${h}" aria-pressed="${value===h}">${n1(h)} h</button>`).join('')}</div></div>
    <div class="work-period"><span>Mes trabajado · ${MES[m-1]} ${y} · ${n1(value)} h</span>
    ${manual?`<button data-a="month-target" data-period="${key}" data-limit="0">Usar base anual (${n1(compFor(y))} h)</button>`:''}</div>`;
}
function hoursSettings(year){
  return `<button class="btn sec sm" data-a="hours-year" data-year="${year}">Base de ${year} · ${n1(compFor(year))} h/mes ›</button>`;
}
function editTarget(y){
  sheet(`<h2>Cómputo mensual</h2>
    <div class="roster-pick"><button class="btn sec" id="year-less" aria-label="Año anterior">‹</button><b>${y}</b><button class="btn sec" id="year-more" aria-label="Año siguiente">›</button></div>
    <label>Horas al mes a jornada completa<input type="number" step="0.01" min="0.01" max="744" inputmode="decimal" required id="target-hours" value="${compFor(y)}"></label>
    <div class="row">${[162,148.5].map(n=>`<button class="btn sec sm" data-hours="${n}">${n1(n)} h</button>`).join('')}</div>
    <p class="muted">Se aplica a los meses de ${y} en modo automático. Los meses ajustados a mano conservan su valor. El porcentaje de jornada se aplica en tu resumen y nómina.</p>
    <div class="row"><button class="btn" id="target-save">Guardar ${y}</button><button class="btn sec" id="target-reset">Restablecer ${n1(defaultHours(y))} h</button></div>`);
  const input=$('#target-hours');
  document.querySelectorAll('[data-hours]').forEach(b=>b.onclick=()=>input.value=b.dataset.hours);
  function commit(reset){
    if(!reset&&!input.reportValidity())return;
    S.config.hoursByYear??={};
    if(reset)delete S.config.hoursByYear[y];else S.config.hoursByYear[y]=+input.value;
    save();closeSheet();render();
  }
  $('#target-save').onclick=()=>commit(false);
  $('#target-reset').onclick=()=>commit(true);
  for(const [id,d] of [['less',-1],['more',1]])$('#year-'+id).onclick=()=>{
    if(+input.value===compFor(y)||confirm('¿Cambiar de año sin guardar?'))editTarget(y+d);
  };
}

const nightPlus=(h,n)=>n>=4?Math.min(8,h):n;
const armedOn=(manual,from,date)=>manual?manual==='vigarma':!!from&&date>=from;
function payInputs(y,m){
  const w=me();if(!w)return null;
  const c=cells(y,m,w.id),P=S.pay,ncfg={...S.config,nightStart:P.nightStart,nightEnd:P.nightEnd};
  const localJobs=[],duty=P.duty?.[w.id]||{};
  const period=mkey(y,m),choice=duty.categories?.[period];
  const manual=Object.hasOwn(PCATS,choice)?choice:null;
  const auto=date=>armedOn(manual,duty.from,date);
  const standard=Object.hasOwn(PCATS,P.cat)?P.cat:'vig';

  let payableNight=0,tot=0,night=0,fin=0,resp=0,nores=0,worked=0;
  c.forEach((code,i)=>{const s=shiftBy(code);if(!s||s.kind!=='work')return;const date=iso(y,m,i+1),b=breakdown(s,date,ncfg),h=b.total/60;
    localJobs.push({local:true,armed:duty.days?.[date]??auto(date),name:'Indra',date,start:s.start,end:s.end,hours:h,night:nightPlus(h,b.night/60),fin:(P.festCrit==='natural'?b.festiveNat:b.festive)/60,resp:S.noResp[w.id+'|'+date]?0:h});
    worked++;tot+=h;night+=b.night/60;payableNight+=nightPlus(h,b.night/60);fin+=(P.festCrit==='natural'?b.festiveNat:b.festive)/60;
    if(S.noResp[w.id+'|'+date])nores+=h;else resp+=h;});
  const mm=adjustmentsFor(mkey(y,m));
  const rows=outsideMonth(y,m),sites=new Map();
  const realNight=rows.reduce((n,x)=>n+(x.conflict?0:x.night),0);
  for(const x of rows){
    if(x.conflict)continue;
    const key=norm(x.name);
    if(!sites.has(key))sites.set(key,{name:x.name,armedHours:0,hours:0,night:0,fin:0,km:0,plus:0});
    const g=sites.get(key);if(x.armed===true)g.armedHours+=x.hours;
    for(const k of ['hours','night','fin','km','plus'])g[k]+=k==='night'?nightPlus(x.hours,x.night):x[k];
  }
  const outside=[...sites.values()],sum=k=>outside.reduce((n,x)=>n+x[k],0);
  const indraJobs=localJobs.slice();
  const extra=enrolled(w.id,period)?+mm.extraH||0:0;
  if(extra>0)indraJobs.push({hours:extra,armed:duty.adjust?.[mkey(y,m)]??auto(iso(y,m,daysInMonth(y,m)))});
  const reference=manual||standard;
  const isVS=['vig','vigarma'].includes(reference);
  const anyArmed=indraJobs.some(j=>j.armed);
  const mixed=isVS&&anyArmed&&indraJobs.some(j=>!j.armed);
  const allArmed=indraJobs.length?anyArmed&&!mixed:auto(iso(y,m,1));
  const category=isVS?(allArmed?'vigarma':'vig'):reference;
  return {w,duty,category,mixed,manual,indraJobs,tot,night,payableNight,localJobs,jobs:rows.filter(x=>!x.conflict),fin,resp,nores,worked,extra,mm,outside,conflicts:rows.filter(x=>x.conflict),ext:sum('hours'),extNight:realNight,extPaidNight:sum('night'),extFin:sum('fin')};
}
const prevYM=(y,m)=>m===1?[y-1,12]:[y,m-1];
const wkey=(y,m,k)=>{const P=S.pay;if(P.venc&&['extraH','special','pFer','pRia','locomotion','km','d1','d2','d3','d4','d5','hForm','hRad','hAer','hFil','hRadA'].includes(k)){const [wy,wm]=prevYM(y,m);return mkey(wy,wm);}return mkey(y,m);};
function payCalc(y,m){
  const i0=payInputs(y,m);if(!i0)return {noMe:true};
  if(y<2026||y>2030||S.pay.venc&&y===2026&&m===1)return {range:true,i:i0};
  const P=S.pay,[wy,wm]=P.venc?prevYM(y,m):[y,m],i=P.venc?payInputs(wy,wm):i0,mm=i.mm,mc=i0.mm,hTot=r1(i.tot+i.extra),respOn=!!P.resp&&i.resp>0;
  // Un turno que termina justo cuando empieza el siguiente sí es válido.
  const collisions=new Set();
  for(const job of i.localJobs){
    const next=addDays(job.date,1),prev=addDays(job.date,-1);
    const start=interval(codeOn(i.w.id,job.date),job.date);
    const before=interval(codeOn(i.w.id,prev),prev),after=interval(codeOn(i.w.id,next),next);
    if(before&&before[1]>start[0])collisions.add(prev);
    if(after&&start[1]>after[0])collisions.add(job.date);
  }
  if(collisions.size)return {collisions:[...collisions]};
  const otros=[];if(+mc.plus>0)otros.push({name:mc.plusName||'Otro plus',type:'dev',mode:'fijo',amt:+mc.plus,ss:true,irpf:true});if(+mc.ded>0)otros.push({name:'Otro descuento',type:'ded',amt:+mc.ded});
  const inp={indraJobs:i.indraJobs,byHour:!!i.duty.byHour,hTot,hNoct:r1(i.payableNight),hFin:Math.min(r1(i.fin),hTot),respOn,respH:respOn?r1(i.resp):0,...football(mkey(wy,wm)),otros};
  const comp=compFor(wy,wm);
  // La categoría de Indra fija la modalidad de sus turnos. Las horas externas se calculan por separado.
  const params={...P,cat:i.category==='vigarma'?'vig':i.category,computo:comp,otros:[]};
  inp.kmRate=+P.kmRate||KM[wy-2026]||KM[y-2026];
  inp.special=wm===12?(mm.special==null?specialNights(i,wm).length:Math.min(2,+mm.special||0)):0;
  inp.d6=+mm.km||0;
  for(const k of ['d1','d2','d3','d4','d5','hForm','hRad','hAer','hFil','hRadA'])inp[k]=+mm[k]||0;
  inp.workYear=wy;
  if(P.venc&&PYEARS.includes(wy))inp.workRate=payroll(params,wy,wm-1,{}).hourRate;
  if(+mm.locomotion>0)otros.push({name:'Locomoción en importe fijo',type:'dev',amt:+mm.locomotion,ss:true,irpf:true});
  const base=payroll(params,y,m-1,inp);
  const R=i.ext?payroll(params,y,m-1,{...inp,outside:i.outside}):base;
  function overtimeRows(){
    const round=n=>Math.round(n*100)/100;
    const items=(base.split||splitIndra(i.indraJobs,base.ordH)).parts.filter(x=>x.hours>0);
    const estimate=(h,extraArmed)=>payroll(params,y,m-1,{...inp,outside:i.outside,hTot:h,extraArmed});
    let previous=estimate(R.ordH,0),running=0,armed=0;
    for(const [index,item] of items.entries()){
      running=round(running+item.hours);
      if(item.job.armed)armed=round(armed+item.hours);
      const current=index===items.length-1?R:estimate(R.ordH+running,armed);
      item.gross=round(current.dev-previous.dev);
      item.net=round(current.liq-previous.liq);
      previous=current;
    }
    return items;
  }
  function projection(year){
    if(year===y)return R;
    const workYear=year+(wy-y);
    if(!PYEARS.includes(workYear))return null;
    const settings={...params,computo:compFor(workYear,wm)};
    const workRate=P.venc&&PYEARS.includes(workYear)?payroll(settings,workYear,wm-1,{}).hourRate:null;
    return payroll(settings,year,m-1,{...inp,outside:i.outside,workYear,workRate,kmRate:+P.kmRate||KM[workYear-2026]||KM[year-2026]});
  }
  const hasData=!!(i.worked||cells(wy,wm,i.w.id).some(c=>c==='V')||i.extra||i.ext||R.lines.some(l=>l.football)||+mc.plus||+mc.ded||inp.special||
    ['km','locomotion','hForm','hRad','hAer','hFil','hRadA','d1','d2','d3','d4','d5'].some(k=>+mm[k]>0));
  return {R,hasData,projection,base,i,i0,overtimeRows,hTot:r1(hTot+i.ext),wy,wm,mc};
}
const mny=n=>PV.hide?'•••• €':eur(n);
const hourFields=[['hForm','Formación fuera de jornada'],['hRad','Radioscopia'],['hAer','Aeropuerto'],['hRadA','Radioscopia aeroportuaria'],['hFil','Filtro de rotación']];
function personalHours(key){
  const [y,m]=key.split('-').map(Number),i=payInputs(y,m);
  if(!i)return;
  const owner=i.w.id,d=i.duty,mm=i.mm;
  const field=([k,label])=>`<label>${label} (h)<input type="number" step="0.01" min="0" max="${k==='extraH'?i.extra:Math.max(744,+mm[k]||0)}" inputmode="decimal" name="${k}" value="${+mm[k]||''}" placeholder="0"></label>`;
  sheet(`<h2>Mis horas · ${MES[m-1]} ${y}</h2>
    <form id="personal-hours">
    <strong>${esc(wname(i.w))}</strong>
    <p>Mes trabajado · ${MES[m-1]} ${y} · ${n1(i.tot)} h en Indra</p>
    <label class="category-picker">Categoría profesional en Indra · ${MES[m-1]}
      <select name="category" data-period="${key}">
      <option value="auto">Automático según fecha</option>
      ${Object.entries(PCATS).map(([v,c])=>`<option value="${v}" ${i.manual===v?'selected':''}>${esc(c.name)}</option>`).join('')}</select>
    </label>
    <div id="auto-date"><label>Indra con arma desde<input name="from" type="date" value="${esc(d.from||'')}"></label>
    <small>Cuenta desde el turno que empieza ese día. Se aplica a todos los meses en automático, incluidas las horas extra. Deja la fecha vacía si aún no la conoces.</small></div>
    <div id="manual-duty" hidden><p>La categoría manual solo se aplica a este mes y tiene prioridad sobre la fecha.</p>
    <button class="btn sec sm" type="button" id="use-duty-date">Usar fecha de inicio</button></div>
    <div id="duty-preview" aria-live="polite"></div>
    <small>Otros servicios · ${n1(i.ext)} h. Su modalidad se elige en cada turno externo.</small>
    <details id="exceptions"><summary>Excepciones por turno · ${i.indraJobs.filter(j=>j.date?d.days?.[j.date]!=null:d.adjust?.[key]!=null).length}</summary>
    <small>Una excepción tiene prioridad sobre la categoría del mes.</small>
    ${i.indraJobs.map(job=>{
      const day=job.date||key,v=job.date?d.days?.[day]:d.adjust?.[key];
      return `<label class="duty-choice"><span>${job.date?dateShort(day)+' · '+job.start+'–'+job.end:'Ajuste anterior'}</span>
      <select data-exception="${day}"><option value="auto">Según mes</option>
      <option value="0" ${v===false?'selected':''}>Sin arma</option><option value="1" ${v===true?'selected':''}>Con arma</option></select></label>`;
    }).join('')||'<p>Sin turnos de Indra.</p>'}</details>
    ${i.extra?`<section class="card"><strong>Ajuste anterior</strong><p>Si ya has añadido estos turnos al calendario, reduce el ajuste para evitar duplicados.</p>${field(['extraH','Horas pendientes de pasar al calendario'])}</section>`:''}
    <details id="extra-fields" ${hourFields.some(([k])=>+mm[k]>0)?'open':''}><summary>Formación y horas con plus</summary>
    ${field(hourFields[0])}<p class="muted">Las siguientes horas solo generan un plus. No se suman otra vez al turno.</p>
    <div class="job-pair">${hourFields.slice(1).map(field).join('')}</div></details>
    <button class="btn" type="submit">Guardar</button></form>`);
  const form=$('#personal-hours'),box=$('#sheetbox'),el=k=>form.elements.namedItem(k);
  let dirty=false;
  box.allowClose=()=>!dirty||confirm('¿Descartar cambios de Mis horas?');
  const update=()=>{
    const cat=el('category').value;
    $('#auto-date').hidden=cat!=='auto';
    $('#manual-duty').hidden=cat==='auto';
    const manual=cat==='auto'?null:cat,from=el('from').value;
    const controls=[...form.querySelectorAll('[data-exception]')];
    const count=controls.filter(c=>c.value!=='auto').length;
    $('#exceptions summary').textContent='Excepciones por turno · '+count;
    const isVS=['vig','vigarma'].includes(manual||S.pay.cat);
    $('#exceptions').hidden=!isVS;
    const preview=$('#duty-preview');
    preview.hidden=!isVS;
    if(!isVS)return;
    const jobs=i.indraJobs.map((job,index)=>{
      const value=controls[index].value;
      const armed=value==='auto'?armedOn(manual,from,job.date||iso(y,m,daysInMonth(y,m))):value==='1';
      return {armed,hours:job.date?job.hours:+el('extraH').value||0};
    });
    const split=splitIndra(jobs,targetFor(y,m,owner));
    const overrides=Object.keys(d.categories||{}).filter(k=>k!==key&&k>=from.slice(0,7)).sort();
    const row=(name,total,armed)=>`<tr><th>${name}</th><td>${n1(armed)} h</td><td>${n1(total-armed)} h</td></tr>`;
    preview.innerHTML=`<table><thead><tr><th>Indra</th><th>Con arma</th><th>Sin arma</th></tr></thead>
      <tbody>${row('Ordinarias',split.regular,split.regularArmed)}${row('Extras',split.extra,split.extraArmed)}</tbody></table>
      ${!jobs.length?'<small>Sin turnos de Indra en este mes. Puedes guardar la fecha igualmente.</small>':''}
      ${count?'<small>Se mantienen las excepciones por turno.</small>':''}
      ${!manual&&from&&overrides.length?'<small class="warn">Se mantienen las categorías manuales de '+overrides.map(k=>esc(k)).join(', ')+'.</small>':''}`;
  };
  $('#use-duty-date').onclick=()=>{el('category').value='auto';dirty=true;update();el('from').focus();};
  form.oninput=form.onchange=()=>{dirty=true;update();};
  update();
  form.onsubmit=e=>{
    e.preventDefault();
    if(S.me!==owner||!me())return alert('Ha cambiado tu perfil. Vuelve a abrir Mis horas.');
    S.pay.duty??={};
    const duty=S.pay.duty[owner]??={};
    duty.categories??={};
    if(el('category').value==='auto'){
      delete duty.categories[key];
      duty.from=el('from').value;delete duty.legacy;
    }else duty.categories[key]=el('category').value;
    for(const choice of form.querySelectorAll('[data-exception]')){
      const day=choice.dataset.exception,group=day===key?'adjust':'days';
      duty[group]??={};
      if(choice.value==='auto')delete duty[group][day];else duty[group][day]=choice.value==='1';
    }
    const month=S.payM[key]??={};
    month.adjustments??={};
    const data=month.adjustments[owner]??={};
    for(const [k] of [...hourFields,['extraH']])if(el(k))data[k]=+el(k).value;
    dirty=false;save();plannerBack();render();
  };
}
function dutyPanel(i,R,y,m){
  const d=i.duty,s=R.split;
  const external=i.outside.reduce((n,g)=>n+g.armedHours,0);
  const line=(name,total,armed)=>`<tr><th>${name}</th><td>${n1(armed)} h</td><td>${n1(total-armed)} h</td></tr>`;
  const ordinary=R.lines.filter(l=>l.id==='peli'||l.armedOrd).reduce((n,l)=>n+l.amt,0);
  const additional=R.lines.filter(l=>l.armedExtra).reduce((n,l)=>n+l.amt,0);
  return `<details id="duty"><summary>Peligrosidad · ${mny(ordinary+additional)}</summary>
    <table><thead><tr><th>Servicio</th><th>Con arma</th><th>Sin arma</th></tr></thead><tbody>
    ${line('Indra · cómputo',s.regular,s.regularArmed)}
    ${line('Indra · extras',s.extra,s.extraArmed)}
    ${line('Otros servicios',i.ext,external)}
    ${line('Total',s.regular+s.extra+i.ext,s.regularArmed+s.extraArmed+external)}
    </tbody></table>
    <label>Si todo el cómputo se cubre con arma<select id="duty-basis" data-a="duty">
      <option value="month">Cuantía mensual</option><option value="hour" ${d.byHour?'selected':''}>Por horas realizadas</option>
    </select></label>
    <p class="muted">Estimación según el art. 43 y el anexo 2. En meses mixtos se aplica el mayor entre el mínimo y las horas ordinarias con arma. Las extras con arma llevan el complemento una sola vez.</p>
    <div class="pay-row"><span>Tarifa por hora</span><b>${mny(R.armedRate)}</b></div>
    <div class="pay-row"><span>Ordinarias · ${R.monthly?'mensual':'mínimo o importe por horas'}</span><b>${mny(ordinary)}</b></div>
    <div class="pay-row"><span>Extras de Indra y externas</span><b>${mny(additional)}</b></div>
    </details>`;
}
const payrollPanels={summary:'Resumen',breakdown:'Desglose',supplements:'Pluses',agreement:'Convenio'};
function showPayroll(panel){
  if(panel!=='annual'&&!Object.hasOwn(payrollPanels,panel))return;
  const input=document.activeElement;
  if(input?.matches('#view input')&&!input.reportValidity())return;
  input?.blur();
  const area=$('#content-scroll');
  if(PV.panel==='summary')PV.summaryTop={period:mkey(PV.y,PV.m),top:area.scrollTop};
  PV.panel=panel;
  render();
  area.scrollTop=panel==='summary'&&PV.summaryTop?.period===mkey(PV.y,PV.m)?PV.summaryTop.top:0;
  $('.pay-sections [aria-current]')?.focus({preventScroll:true});
}
// El cambio de un campo puede reconstruir el formulario antes del clic.
document.addEventListener('mousedown',e=>{
  if(e.target.closest('[data-a="pay-section"]')&&document.activeElement?.matches('#view input'))e.preventDefault();
});
function specialNights(i,wm){
  if(wm!==12)return [];
  const jobs=[...i.localJobs,...i.jobs];
  return [24,31].filter(day=>jobs.some(j=>+j.date.slice(-2)===day&&j.end<j.start&&j.end!=='00:00'));
}
function vNomina(){
  const {y,m}=PV,P=S.pay;
  let h=sectionHeader('Mi nómina',`<button class="btn sec sm" data-a="phide">${PV.hide?'Mostrar importes':'Ocultar importes'}</button>`)+`
    <nav class="pay-sections" aria-label="Apartados de nómina">
      ${Object.entries(payrollPanels).map(([id,label])=>`<button data-a="pay-section" data-panel="${id}" ${(PV.panel==='annual'?'summary':PV.panel)===id?'aria-current="page"':''}>${label}</button>`).join('')}
    </nav>
    <section class="card salary-period">
      <div class="salary-pickers">
        <label>Mes de nómina<select data-a="payperiod">${PMES.map((name,i)=>`<option value="${i+1}" ${m===i+1?'selected':''}>${name}</option>`).join('')}</select></label>
        <label>Año del convenio<select data-a="payyear">
          ${PYEARS.includes(y)?'':`<option selected disabled>${y} · Sin tabla</option>`}
          ${PYEARS.map(yr=>`<option value="${yr}" ${yr===y?'selected':''}>${yr} · ${raiseLabel(yr)}</option>`).join('')}
        </select></label>
      </div>
      <div class="salary-nav">
        <button class="btn sec sm" aria-label="Mes anterior" data-a="pm" data-d="-1" ${!PYEARS.includes(y)||y===2026&&m===1?'disabled':''}>‹</button>
        ${PV.auto?'<strong>Mes actual · Automático</strong>':'<button class="btn ol sm" data-a="paynow">Volver al mes actual</button>'}
        <button class="btn sec sm" aria-label="Mes siguiente" data-a="pm" data-d="1" ${!PYEARS.includes(y)||y===2030&&m===12?'disabled':''}>›</button>
      </div>

    </section>`;
  const workPeriod=P.venc?prevYM(y,m):[y,m];
  const switches=`<section class="card pay-switches"><div class="salary-source"><span>Tipo de cobro</span><div class="seg" role="group" aria-label="Tipo de cobro"><button class="btn ${P.venc?'sec':''} sm" data-a="pvenc" data-v="0" aria-pressed="${!P.venc}">Mensual</button><button class="btn ${P.venc?'':'sec'} sm" data-a="pvenc" data-v="1" aria-pressed="${!!P.venc}">Mes vencido</button></div></div>${monthTarget(...workPeriod)}</section>`;
  const back='<button class="btn sec pay-back" data-a="pay-section" data-panel="summary">‹ Volver al resumen</button>';
  const C=payCalc(y,m);
  if(PV.panel==='annual'&&!C.noMe){
    return h+`<section class="card" id="pay-annual"><h3>Resumen anual · ${y}</h3>${annualView()}</section>`+back;
  }
  const annualLink='<button class="btn sec annual-link" data-a="pay-section" data-panel="annual">Resumen anual · '+y+' ›</button>';
  if(!C.R&&!C.noMe&&PYEARS.includes(y))h+=switches+annualLink;
  if(C.noMe)return h+`<div class="card onboarding">Elige tu ficha para calcular la nómina a partir de tu cuadrante.<button class="btn" data-a="jump" data-key="perfil">Elegir mi perfil</button></div>`;
  if(C.collisions)return h+`<div class="card warn">Hay turnos de Indra que se solapan con el día siguiente. Revisa en Planificación los turnos del ${C.collisions.map(dateShort).join(', ')}. El cálculo queda pendiente para evitar sumar horas dos veces.</div>`;
  if(C.range)return h+`<div class="card muted">${y===2026&&m===1?'Mes vencido requiere las tarifas de diciembre de 2025, que no están disponibles. Selecciona Mensual para consultar enero.':'Las tablas del convenio van de 2026 a 2030.'}</div>`;
  const {R,i,hTot,wy,wm,mc}=C,mm=i.mm,noData=!C.hasData;
  const suggested=specialNights(i,wm);
  if(m===12&&P.venc&&PV.panel==='summary'&&specialNights(C.i0,12).length)
    h+=`<p class="card">Mes vencido · Las noches especiales de diciembre se liquidan en enero de ${y+1}${y===2030?' (fuera de las tablas disponibles)':''}.</p>`;
  if(wm===12&&PV.panel==='summary'&&suggested.length!==+(mm.special??suggested.length))
    h+='<p class="card warn">El ajuste de noches especiales difiere del cuadrante. Revísalo en Pluses.</p>';
  const {base}=C,rate=KM[wy-2026]||KM[y-2026];
  const row=(label,value,cls='')=>`<div class="pay-row ${cls}"><span>${esc(label)}</span><b>${esc(value)}</b></div>`;
  const income=l=>row(PV.hide?l.label.split(' (')[0]:l.label,mny(l.amt),'earned');
  const deduct=l=>row(l.label,'−'+mny(l.amt),'withheld');
  const cents=v=>Math.round(v*100)/100;
  const bonus=R.lines.find(l=>l.separatePay);
  const bonusTax=taxAmount(bonus?.irpfAmt||0,R.tipo);
  const extraNet=cents((bonus?.amt||0)-bonusTax);
  const items=base.otH?C.overtimeRows():[];
  const adicional=cents(items.reduce((sum,r)=>sum+r.net,0));
  const monthlyNet=cents(R.liq-extraNet-adicional);
  const extraGross=cents(items.reduce((sum,r)=>sum+r.gross,0));
  const salaryGross=cents(R.dev-(bonus?.amt||0)-extraGross);
  const fields=(items,src=mm)=>`<div class="job-pair">${items.map(([k,label,step='.01'])=>`<label>${esc(label)}<input type="number" step="${step}" min="0" inputmode="decimal" data-a="pmm" data-k="${k}" value="${src[k]||''}" placeholder="0"></label>`).join('')}</div>`;
  const warnings=`
    ${noData?'<p class="card warn">Sin turnos por horas. Revisa los conceptos fijos y los pluses.</p>':''}
    ${i.conflicts.length?`<p class="card warn">${i.conflicts.length===1?'1 turno excluido':i.conflicts.length+' turnos excluidos'} por solapamiento. Revisa Otros servicios.</p>`:''}
  `;
  if(PV.panel==='summary')return h+warnings+`<section class="card net-card pay-overview">
    <small>NETO ESTIMADO · ${PMES[m-1].toUpperCase()} ${y}</small>
    <div class="earned">${mny(R.liq)}</div>
    ${row('Salario y pluses',mny(monthlyNet),'earned')}
    ${row('Extras de Indra · '+n1(base.otH)+' h',mny(adicional),'ot-net')}
    ${bonus?row('Paga extraordinaria',mny(extraNet),'bonus-net'):''}
    <p class="muted">${PMES[wm-1]} ${wy} · ${n1(hTot)} h trabajadas${i.ext||R.lines.some(l=>l.football)?'. Otros servicios y partidos incluidos en el salario.':''}</p>
    <div class="summary-discounts"><small>Ya descontado del bruto</small>
      ${row('Deducciones','−'+mny(cents(R.ded-R.irpf)),'withheld')}
      ${row('IRPF','−'+mny(R.irpf),'taxed')}
    </div>
    <button class="btn sec sm" data-a="pay-section" data-panel="breakdown">Ver desglose ›</button>
    </section>`+switches+`
    <button class="card file-history duty-link" data-a="my-hours" data-period="${mkey(wy,wm)}">
      ${uiIcon('calendar')}<span>Modalidad de Indra<small>Mes trabajado · ${MES[wm-1]} ${wy}</small>
      <small>${i.manual?'Manual · '+esc(PCATS[i.manual].name):i.duty.from?'Automático · Con arma desde '+esc(dateShort(i.duty.from)):'Automático · Sin fecha de cambio'}</small>
      ${R.split?'<small>'+n1(R.split.regularArmed+R.split.extraArmed)+' h con arma · '+n1(R.split.regular+R.split.extra-R.split.regularArmed-R.split.extraArmed)+' h sin arma</small>':''}
      </span>›</button>`+annualLink;
  if(PV.panel==='breakdown')return h+warnings+`<section class="card net-card pay-split">
    <small>DESGLOSE · ${PMES[m-1].toUpperCase()} ${y}</small>
    <section class="net-parts">
      <details id="salary-detail"><summary><span>Salario y pluses</span><b class="earned">${mny(monthlyNet)}</b></summary>
        ${R.lines.filter(l=>!l.separatePay&&!l.site&&!l.overtime).map(income).join('')}
        ${i.outside.map(g=>`<h3>${esc(g.name)}</h3>${R.lines.filter(l=>l.site===g.name).map(income).join('')}`).join('')}
        ${row('Bruto de salario y pluses',mny(salaryGross),'earned')}
        ${row('Descuentos e IRPF aplicados','−'+mny(cents(salaryGross-monthlyNet)),'withheld')}
      </details>
      <details id="extra-detail"><summary><span>Extras de Indra · ${n1(base.otH)} h</span><b class="ot-net">${mny(adicional)}</b></summary>
        ${items.length?`<p class="muted">Importes por turno · Bruto / Neto estimado</p>
        ${items.map(({job,hours,gross,net})=>row((job.date?dateShort(job.date)+' · '+job.start+'–'+job.end:'Ajuste mensual')+' · '+n1(hours)+' h'+(R.split?(job.armed?' · Con arma':' · Sin arma'):''),mny(gross)+' / '+mny(net),'ot-net')).join('')}
        ${row('Bruto de horas extra',mny(extraGross),'ot-net')}
        ${row('Descuentos e IRPF aplicados','−'+mny(cents(extraGross-adicional)),'withheld')}`:'<p class="muted">Sin horas por encima del cómputo.</p>'}
      </details>
      <details id="bonus-detail"><summary><span>Paga extraordinaria</span><b class="bonus-net">${mny(extraNet)}</b></summary>
        ${bonus?row(bonus.label+' · Bruto',mny(bonus.amt),'bonus-net')+row('IRPF','−'+mny(bonusTax),'taxed'):'<p class="muted">Sin paga separada este mes. Las prorratas se incluyen en el salario.</p>'}
      </details>
      <small class="net-caption">Ya descontado del bruto</small>
      <details id="deduction-detail"><summary><span>Deducciones</span><b class="withheld">−${mny(cents(R.ded-R.irpf))}</b></summary>
        ${[...R.ssLines,...R.deds].map(deduct).join('')}
      </details>
      <details id="tax-detail"><summary><span>Impuestos · IRPF</span><b class="taxed">−${mny(R.irpf)}</b></summary>
        ${row('Base sujeta a IRPF',mny(R.irpfMonth))}
        ${row('Tipo de retención',n1(R.tipo)+' %')}
        ${row('Salario, pluses y horas extra','−'+mny(cents(R.irpf-bonusTax)),'taxed')}
        ${bonus?row('Paga extraordinaria','−'+mny(bonusTax),'taxed'):''}
      </details>
    </section>
    <details id="net-total"><summary><span>Total neto</span><strong>${mny(R.liq)}</strong></summary>
      ${row('Bruto total',mny(R.dev),'earned')}
      ${row('Deducciones','−'+mny(cents(R.ded-R.irpf)),'withheld')}
      ${row('IRPF','−'+mny(R.irpf),'taxed')}
    </details>
    <p class="muted">${n1(hTot)} h · ${PMES[wm-1]} ${wy}. ${i.ext||R.lines.some(l=>l.football)?'Otros servicios y partidos incluidos en el salario. ':''}Extras de Indra a partir de ${n1(R.ordH)} h.</p>
    </section>
    <details class="card pay-group" id="roster-summary"><summary>Cuadrante · ${MES[wm-1]} · ${n1(hTot)} h</summary>
    <p>${R.split?'Indra · '+n1(R.split.regularArmed+R.split.extraArmed)+' h con arma · '+n1(R.split.regular+R.split.extra-R.split.regularArmed-R.split.extraArmed)+' h sin arma':esc(PCATS[i.category].name)}</p>
    <button class="btn sec sm" data-a="my-hours" data-period="${mkey(wy,wm)}">Mis horas en Planificación</button>
    ${R.split?dutyPanel(i,R,wy,wm):''}
    ${hourFields.filter(([k])=>+mm[k]>0).map(([k,label])=>row(label,n1(+mm[k])+' h')).join('')}
    <section class="pay-target">
    ${row('Indra',n1(i.tot)+' h')}
    ${i.extra?row('Ajuste de horas',n1(i.extra)+' h'):''}
    ${row('Cómputo aplicado · '+P.jornada+' %',n1(R.ordH)+' h')}
    ${row('Extras de Indra',n1(base.otH)+' h','earned')}
    ${i.ext?row('Extras de otros servicios',n1(i.ext)+' h','earned')+row('Total extras',n1(R.otH)+' h','earned'):''}
    ${row('Horas totales',n1(hTot)+' h')}
    <details><summary>Horas con pluses</summary>
      ${row('Nocturnas trabajadas',n1(i.night+i.extNight)+' h')}${row('Horas con plus nocturno',n1(i.payableNight+i.extPaidNight)+' h')}${row('Festivas y fin de semana',n1(i.fin+i.extFin)+' h')}
      ${row('Con plus de responsable',n1(P.resp?i.resp:0)+' h')}
      <p class="muted">Otros servicios se abonan como extras desde la primera hora, sin plus de responsable. Las horas nocturnas y festivas ya están en el total.</p></details>
    </section>
    </details>
    `+back;
  if(PV.panel==='supplements')return h+`<section class="card supplements"><h3>Pluses y ajustes</h3>
    <small>Mes trabajado · ${PMES[wm-1]} ${wy}</small>
    ${PV.hide?'<p>Muestra los importes para editar los conceptos.</p>':`
    ${wm===12&&mm.special!=null&&+mm.special!==suggested.length?`<aside class="goal-box"><strong>${suggested.map(n=>n===24?'Nochebuena':'Nochevieja').join(' y ')}</strong>
    <p>El ajuste manual difiere del cuadrante. Revisa si corresponde descanso compensatorio.</p>
    <button class="btn sm" data-a="confirm-special" data-count="${suggested.length}">Usar ${suggested.length} del cuadrante</button></aside>`:''}
    ${wm===12?`<label>Nochebuena y Nochevieja<select data-a="pmm" data-k="special"><option value="auto" ${mm.special==null?'selected':''}>Automático · ${suggested.length} ${suggested.length===1?'noche':'noches'}</option>
    ${['Sin plus · descanso u otro motivo','Una noche · 24 o 31','Ambas noches · 24 y 31'].map((l,n)=>`<option value="${n}" ${mm.special!=null&&n===+mm.special?'selected':''}>${l}</option>`).join('')}</select></label><small>${suggested.length?'Detectado · '+suggested.map(n=>n===24?'Nochebuena':'Nochevieja').join(' y '):'Sin turnos que crucen medianoche.'} Revisa los turnos parciales y el descanso compensatorio.</small>`:''}
    <details id="mileage"><summary>Locomoción${+mm.km||+mm.locomotion?' · Añadida':''}</summary>
      <p class="muted">${n1(i.outside.reduce((n,g)=>n+g.km,0))} km ya incluidos de otros servicios. Añade cada desplazamiento una sola vez.</p>
      ${fields([['km','Km adicionales'],['locomotion','Importe fijo (€)']])}
      ${+mm.km&&+mm.locomotion?'<small class="warn">Se suman el importe fijo y los kilómetros. Comprueba que corresponden a desplazamientos distintos.</small>':''}
      <details id="mile-rate"><summary>Tarifa y exención</summary>
      <div class="job-pair"><label>Tarifa fija (€/km)<input data-a="pc" data-k="kmRate" data-n="1" type="number" step="0.01" min="0" inputmode="decimal" value="${P.kmRate||''}" placeholder="${n1(rate)}"></label>
      <label>Parte exenta (€/km)<input type="number" min="0" step="0.01" inputmode="decimal" data-a="pc" data-k="kmExempt" data-n="1" value="${P.kmExempt||''}" placeholder="0"></label></div>
      <p class="muted">Tarifa vacía = convenio del año trabajado (${eur(rate)}/km). Tarifa fija y exenciones se aplican a todos los meses. Por defecto todo cotiza y tributa en esta estimación. Indica solo exenciones verificadas en tu nómina.</p>
      </details></details>
      <details id="diets"><summary>Dietas${DIETS.some((_,j)=>+mm['d'+(j+1)]>0)?' · Añadidas':''}</summary><small>Indica la cantidad de cada tipo.</small>
      ${fields(DIETS.map(([label,...rates],j)=>['d'+(j+1),label+' · '+eur(rates[wy-2026]??rates[y-2026]),1]))}
      <label><input type="checkbox" data-a="pcb" data-k="dietExempt" ${P.dietExempt?'checked':''}> Dietas exentas de IRPF y cotización</label></details>
      <details id="other-pay"><summary>Otros pluses y descuentos</summary>
      <small>Nómina de ${PMES[m-1]} ${y}. Los partidos ya se incluyen desde Planificación.</small>
      <label>Concepto del plus<input data-a="pmm" data-k="plusName" maxlength="50" placeholder="Ej. EZ" value="${esc(mc.plusName||'')}"></label>
      ${fields([['plus','Plus bruto (€)'],['ded','Descuento (€)']],mc)}</details>`}</section>
    `+back;
  function annualView(){
  const current=todayStr().slice(0,7);
  let tl=0,tb=0,n=0,tax=0,extra=0,games=0,external=0,future=0,allNet=0,allGross=0;
  const net=Array(12).fill(null);
  const rows=[...Array(12)].map((_,k)=>{const cc=k+1===m?C:payCalc(y,k+1);if(cc.collisions||cc.range)return `<tr><td>${PMES[k].slice(0,3)}</td><td colspan="3">${cc.range?'Sin tarifa':'Revisar solapamiento'}</td></tr>`;if(!cc.R||!cc.hasData)return `<tr class="muted"><td>${PMES[k].slice(0,3)}</td><td colspan="3" style="text-align:right">sin cuadrante</td></tr>`;n++;net[k]=cc.R.liq;allNet+=cc.R.liq;allGross+=cc.R.dev;
    if(mkey(y,k+1)>current)future++;
    else{
    tl+=cc.R.liq;tb+=cc.R.dev;tax+=cc.R.irpf;
    for(const l of cc.R.lines){
      if(l.football)games+=l.amt;
      else if(l.site)external+=l.amt;
      else if(l.overtime)extra+=l.amt;
    }
    }
    return `<tr class="${k+1===m?'cur':''}"><td><button class="month-jump" aria-label="Abrir nómina de ${PMES[k]}" data-a="annual-month" data-month="${k+1}">${PMES[k].slice(0,3)} ›</button></td><td>${n1(cc.hTot)} h</td><td>${mny(cc.R.dev)}</td><td><b>${mny(cc.R.liq)}</b></td></tr>`;}).join('');
  const peak=Math.max(1,...net.filter(v=>v!=null).map(Math.abs));
  const sumLine=(label,value,cls='')=>`<div class="pay-row"><span>${label}</span><b class="${cls}">${mny(value)}</b></div>`;
  return `<div class="goal-box">
    <strong>Acumulado estimado · ${n-future} de 12 meses</strong>
    ${sumLine('Bruto',tb)}${sumLine('Neto',tl,'earned')}${sumLine('IRPF',tax,'taxed')}
    </div>
    ${!PV.hide&&n?`<h4>Evolución del neto</h4><div class="net-chart">${net.map((v,k)=>`<button data-a="annual-month" data-month="${k+1}" ${v==null?'disabled':''} aria-label="${PMES[k]} · ${v==null?'Sin datos':eur(v)}"><span style="height:${v==null?0:Math.max(3,Math.abs(v)/peak*85)}px;background:${v<0?'var(--bad)':'var(--ac)'}"></span>${PMES[k][0]}</button>`).join('')}</div>`:''}
    <h4>Incluido en el bruto</h4>
    ${sumLine('Horas extra de Indra',extra)}
    ${sumLine('Otros servicios sin partidos',external)}
    ${sumLine('Partidos',games)}
    <small>El acumulado incluye hasta el mes actual. Los pluses de nocturnidad y festivos de Indra figuran en el bruto general.</small>
    <h4>${future?'Previsión con meses futuros':'Detalle por mes'}</h4><div style="overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:14px"><tr class="muted"><td></td><td>Horas</td><td>Bruto</td><td>Líquido</td></tr>${rows}<tr style="font-weight:700"><td>Total</td><td></td><td>${mny(allGross)}</td><td>${mny(allNet)}</td></tr></table></div><p class="muted">${n} de 12 meses con datos. Pulsa un mes para abrir su nómina.</p>`;
  };
  const payTable=tablaConvenio(i.category);
  if(i.mixed)payTable.splice(2,0,tablaConvenio('vigarma').find(([label])=>label.startsWith('Peligrosidad')));
  const agreement=`<section class="card salary-table"><h3>Convenio · 2026–2030</h3><p>Categoría de referencia · ${i.mixed?'Vigilante de seguridad · Mes mixto':esc(PCATS[i.category].name)}</p>

  <p class="muted">Estimación mensual de ${PMES[m-1].toLowerCase()} con las mismas ${n1(hTot)} h de ${MES[wm-1].toLowerCase()}, pluses y ajustes. El cómputo y la antigüedad se calculan para cada año.</p>
  ${!P.ingreso?'<p class="muted">Añade tu fecha de antigüedad en Configuración de la nómina para incluirla.</p>':''}
  <div class="projection"><div><span>Año</span><span>Bruto</span><span>Neto est.</span></div>
  ${PYEARS.map((yr,j)=>{
    const r=C.projection(yr);
    if(!r)return `<p class="muted">${yr} · Sin tarifa del mes trabajado</p>`;
    return `<details data-year="${yr}"><summary><span>${yr}<small>${raiseLabel(yr)}</small></span><span>${mny(r.dev)}</span><strong>${mny(r.liq)}</strong></summary>
    ${row('Cómputo',n1(r.ordH)+' h')}${row('Extras',n1(r.otH)+' h')}
    ${r.lines.map(l=>row((l.site?l.site+' · ':'')+(PV.hide?l.label.split(' (')[0]:l.label),mny(l.amt),'earned')).join('')}
    ${row('Cotizaciones y descuentos','−'+mny(Math.round((r.ded-r.irpf)*100)/100),'withheld')}
    ${row('IRPF','−'+mny(r.irpf),'taxed')}
    <details><summary>Tarifas de ${yr} · Jornada completa</summary>${payTable.map(([label,values])=>row(label,mny(values[j]))).join('')}</details>
    </details>`;
  }).join('')}</div>
  <p class="muted">Pulsa cada año para ver los conceptos. Los importes incluyen las pagas del mes según tu configuración.</p>
    <p class="muted">Subidas pactadas en el <a href="https://www.boe.es/buscar/doc.php?id=BOE-A-2026-8569" target="_blank" rel="noopener">convenio estatal de seguridad</a>. No se anticipan posibles revisiones por IPC.</p></section>`;
  // configuración

  const pg=(k,l)=>`<div class="sp"><label>${l}</label><select data-a="pc" data-k="${k}"><option value="int" ${P[k]==='int'?'selected':''}>En su mes</option><option value="pro" ${P[k]==='pro'?'selected':''}>Prorrateada</option></select></div>`;
  h+=`<details class="card"><summary><b>Configuración de la nómina</b></summary><p class="muted">El tipo de cobro, jornada, antigüedad, IRPF, pagas y plus de responsable se guardan para esta ficha y se aplican a todos sus meses. El criterio de festivos es común.</p><div style="margin-top:8px">

  <div class="row"><div class="sp"><label>Jornada (%)</label><input type="number" min="1" max="100" step="0.01" required data-a="pc" data-k="jornada" data-n="1" value="${P.jornada}"></div><div class="sp"><label>Tipo de IRPF (%)</label><input type="number" step="0.01" min="0" max="47" data-a="pc" data-k="irpfFix" data-n="1" value="${P.irpfFix}"></div></div>

  <label>Fecha de antigüedad</label><input type="date" data-a="pc" data-k="ingreso" value="${P.ingreso}">
  <div class="row">${pg('pgMar','Paga de marzo')}${pg('pgJul','Paga de julio')}${pg('pgNav','Paga de Navidad')}</div>
  <label class="chk" style="color:var(--tx);font-size:15px"><input type="checkbox" data-a="pcb" data-k="resp" ${P.resp?'checked':''}> Aplicar el plus de responsable en las horas del cuadrante</label><label>Plus de responsable</label><select data-a="pc" data-k="respMode"><option value="hora" ${P.respMode==='hora'?'selected':''}>Tarifa por hora del convenio</option><option value="pct" ${P.respMode==='pct'?'selected':''}>10 % del salario base</option></select>
  <label>Horas festivas: criterio</label><select data-a="pc" data-k="festCrit"><option value="inicio" ${P.festCrit==='inicio'?'selected':''}>Como el cuadrante de la empresa (turno entero si empieza en festivo)</option><option value="natural" ${P.festCrit==='natural'?'selected':''}>Solo las horas que caen en día festivo</option></select>
  
  <p class="muted">Estimación con el cómputo configurado. En cuadrante anual contrasta las extras con la jornada asignada. El plus nocturno cubre la jornada hasta 8 h si hay al menos 4 h nocturnas. Para festivos por día natural, elige solo las horas de ese día. Comprueba cotizaciones, topes, IRPF y pluses en tu recibo.</p></div></details>`;
  return h+agreement+back;
}

// ---------- cambios de turno ----------
const isFree=c=>{const s=shiftBy(c);return !c||!s||s.kind!=='work';};
function planSwap(type,a,da,b,db){
  const ch=[],warn=[],nm=id=>{const w=S.workers.find(w=>w.id===id);return w?wname(w):'?';};
  if(!a||!b||a===b)return {ch,warn:['Elige dos vigilantes distintos.']};
  if(!da||(type==='cruce'&&!db))return {ch,warn:['Falta indicar el día.']};
  if(type==='cruce'&&da===db)return {ch,warn:['Elige dos fechas distintas o usa el intercambio del mismo día.']};
  if([a,b].some(id=>!enrolled(id,da)||type==='cruce'&&!enrolled(id,db)))return {ch,warn:['Revisa la selección de vigilantes de los meses afectados.']};
  const cA=codeOn(a,da);
  if(type==='mismo'){const cB=codeOn(b,da);if(cA===cB)warn.push('Los dos tienen el mismo turno ese día: no cambia nada.');ch.push({wid:a,date:da,from:cA,to:cB},{wid:b,date:da,from:cB,to:cA});}
  else{
    if(isFree(cA))return {ch,warn:[`${nm(a)} no tiene turno de trabajo el ${da}.`]};
    if(!isFree(codeOn(b,da)))return {ch:[],warn:[nm(b)+' ya trabaja el '+dateShort(da)+'. Revisa el turno antes de asignar la cobertura.']};
    if(codeOn(b,da)&&codeOn(b,da)!=='L')warn.push(`Se sustituirá ${codeOn(b,da)} de ${nm(b)} el ${da}.`);
    ch.push({wid:b,date:da,from:codeOn(b,da),to:cA},{wid:a,date:da,from:cA,to:'L'});
    if(type==='cruce'){const cB=codeOn(b,db);
      if(isFree(cB))return {ch:[],warn:[`${nm(b)} no tiene turno de trabajo el ${db}.`]};
      if(!isFree(codeOn(a,db)))return {ch:[],warn:[nm(a)+' ya trabaja el '+dateShort(db)+'. Revisa el turno antes de asignar la cobertura.']};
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
  return checkPlanning(read(y,m,wid),y,m,S.shifts,restLimit(),read(py,pm,wid).at(-1));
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
  const issues=workWarnings(ch),hours=[];
  for(const key of months){
    const [y,m]=key.split('-').map(Number);
    for(const wid of affected){
      const name=wname(S.workers.find(w=>w.id===wid));
      const known=new Set(planningIssues(wid,y,m).map(i=>i.day+'|'+i.msg));
      for(const i of planningIssues(wid,y,m,proposed)){
        if(i.type==='codigo'&&!known.has(i.day+'|'+i.msg))issues.push(`${name} · ${i.day}/${m}/${y}: ${i.msg}`);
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
  const ws=monthTeam(preD?.slice(0,7)||planningMonth());if(ws.length<2){alert('Hacen falta al menos dos vigilantes.');return;}
  const A=ws.find(w=>w.id===preW)?.id||ws.find(w=>w.id===S.me)?.id||ws[0].id,dA=preD||(V.mode==='dia'||V.mode==='semana'?V.date:iso(V.y,V.m,1));
  const opts=sel=>ws.map(w=>`<option value="${w.id}" ${w.id===sel?'selected':''}>${esc(wname(w))}</option>`).join('');
  sheet(`<h2>Cambio de turno</h2><label>Tipo de cambio</label><select id="sty"><option value="mismo">Intercambiar turnos el mismo día</option><option value="cruce">Cruzado: A cubre un día de B y B cubre un día de A</option><option value="cobertura">Sustitución: B cubre a A (sin devolución)</option></select>
  <label>Vigilante A</label><select id="swa">${opts(A)}</select><label id="lda">Día</label><input type="date" id="sda" value="${dA}">
  <button class="btn sec" id="find-swaps">Buscar intercambios compatibles</button><div id="swap-ideas" aria-live="polite"></div>
  <label>Vigilante B</label><select id="swb">${opts(ws.find(w=>w.id!==A).id)}</select><label id="ldb" hidden>Día de B (que cubre A)</label><input type="date" id="sdb" value="${dA}" hidden>
  <label>Nota (motivo, acuerdo…)</label><input id="snt"><div id="swprev" style="margin:8px 0"></div><div class="row"><button class="btn sec sm" id="draftSwap">Proponer</button><button class="btn sm" id="swok">Aplicar cambio</button><button class="btn sec" data-a="close">Cancelar</button></div>`);
  if(substitute){
    $('#sty').value='cobertura';
    $('#swb').value=substitute;
  }
  let plan=null,risk=null;
  const upd=()=>{$('#swap-ideas').replaceChildren();const ty=$('#sty').value;$('#sdb').hidden=$('#ldb').hidden=ty!=='cruce';$('#lda').textContent=ty==='mismo'?'Día':'Día de A (lo cubre B)';
    plan=planSwap(ty,$('#swa').value,$('#sda').value,$('#swb').value,$('#sdb').value);let h='';risk=plan.ch.length?riskOf(plan.ch):null;
    if(risk){const r=risk;h+=plan.ch.map(c=>`<div class="chg">${esc(wname(S.workers.find(w=>w.id===c.wid)))} · ${c.date.slice(8)}/${c.date.slice(5,7)}: <b>${esc(c.from||'—')}</b> → <b>${esc(c.to||'—')}</b></div>`).join('')+r.hours.map(x=>`<div class="muted">${esc(x)}</div>`).join('')+r.issues.map(x=>`<div class="warn">⚠ ${esc(x)}</div>`).join('');}
    h+=plan.warn.map(x=>`<div class="warn">⚠ ${esc(x)}</div>`).join('');$('#swprev').innerHTML=h;$('#draftSwap').disabled=$('#swok').disabled=!plan.ch.length;};
  ['sty','swa','sda','swb','sdb'].forEach(id=>$('#'+id).onchange=upd);upd();
  $('#find-swaps').onclick=()=>{
    const a=$('#swa').value,date=$('#sda').value,box=$('#swap-ideas');
    if(!date||shiftBy(codeOn(a,date))?.kind!=='work'){box.textContent='Elige un día de trabajo de A.';return;}
    const ideas=swapIdeas(a,date).filter(x=>ws.some(w=>w.id===x.id));
    box.innerHTML=`<p class="muted">${ideas.length?'Este mes · '+ideas.length+(ideas.length===1?' opción compatible.':' opciones compatibles. Primero las de igual duración.'):'Sin intercambios compatibles este mes. Revisa los días libres y los turnos contiguos.'}</p>`+
     ideas.map((x,j)=>`<button class="btn sec sm" data-proposal="${j}">${esc(x.name)} · ${dateShort(x.day)} · ${esc(x.code)} · ${x.diff?(x.diff>0?'+':'')+n1(x.diff)+' h para A':'Mismas horas'} ›</button>`).join('');
    box.querySelectorAll('button').forEach(button=>button.onclick=()=>{
      const x=ideas[+button.dataset.proposal];
      $('#sty').value=x.type;$('#swb').value=x.id;$('#sdb').value=x.day;upd();
      $('#swprev').scrollIntoView({block:'center'});
    });
  };
  $('#draftSwap').onclick=()=>{
    const draft=['¿Te parece bien este cambio de turno?',...plan.ch.map(c=>wname(ws.find(w=>w.id===c.wid))+' · '+dateShort(c.date)+' · '+(c.from||'—')+' → '+(c.to||'—')),$('#snt').value].filter(Boolean).join('\n');
    const target=ws.find(w=>w.id===($('#swa').value===S.me?$('#swb').value:$('#swb').value===S.me?$('#swa').value:null));
    const links=document.createElement('div');
    links.innerHTML=phoneLinks(target?.phone||'');
    const url=links.querySelector('a[target]')?.href||'https://wa.me/';
    sheet(`<h2>Propuesta de cambio</h2><p>El cuadrante sigue igual. Revisa la propuesta antes de enviarla.</p><textarea id="swapText" rows="6">${esc(draft)}</textarea><button class="btn" id="openSwap">Abrir WhatsApp</button>`);
    $('#openSwap').onclick=()=>window.open(url+'?text='+encodeURIComponent($('#swapText').value),'_blank','noopener');
  };
  $('#swok').onclick=()=>{upd();if(!plan.ch.length||!allowEdits(plan.ch))return;if(plan.warn.length&&!confirm('Hay avisos. ¿Aplicar el cambio de todos modos?'))return;
    saveVersion('Antes de un cambio de turno');
    plan.ch.forEach(c=>putCell(c.wid,c.date,c.to));S.swaps.unshift({id:uid(),ts:Date.now(),type:$('#sty').value,note:$('#snt').value,changes:plan.ch.map(({wid,date,from,to})=>({wid,date,from,to}))});S.lastAction={changes:S.swaps[0].changes,swap:S.swaps[0].id};save();closeSheet();render();};
}
function undoSwap(id){
  const x=S.swaps.find(s=>s.id===id);
  if(!reversible(x))return alert('El cuadrante o las fichas han cambiado. Se conservan los turnos actuales.');
  if(!allowEdits(x.changes.map(c=>({...c,to:c.from}))))return;
  if(!confirm('¿Deshacer el cambio de '+x.changes.length+' casillas? Se guardará una versión del cuadrante.'))return;
  saveVersion('Antes de deshacer un cambio de turno');
  x.changes.forEach(c=>putCell(c.wid,c.date,c.from));
  x.undone=true;
  if(S.lastAction?.swap===id||S.lastAction?.type==='version')delete S.lastAction;
  save();render();return true;
}

// ---------- código de acceso ----------
function setPin(){
  const existing=S.pinHash;
  sheet(`<h2>Código de acceso</h2><form id="secret-form">
    ${existing?'<label>Código actual<input type="password" id="old-pin" required autocomplete="off"></label>':''}
    <label>Nuevo código de 4 a 12 cifras<input id="new-pin" type="password" inputmode="numeric" pattern="[0-9]{4,12}" required autocomplete="new-password"></label>
    <label>Repetir código<input id="repeat-pin" type="password" inputmode="numeric" required autocomplete="new-password"></label>
    <p role="status"></p><button class="btn">Guardar código</button>
    ${existing?'<button class="btn sec" value="remove" formnovalidate>Quitar código</button>':''}</form>`);
  const form=$('#secret-form');
  form.onsubmit=async e=>{
    e.preventDefault();
    const remove=e.submitter?.value==='remove',pin=$('#new-pin').value,msg=form.querySelector('p');
    if(!remove&&pin!==$('#repeat-pin').value){msg.textContent='Los códigos no coinciden.';return;}
    if(remove&&!confirm('¿Quitar el bloqueo de acceso?'))return;
    if(form.ariaBusy==='true')return;
    form.ariaBusy='true';
    try{
      if(existing&&!await checkPIN($('#old-pin').value,existing)){msg.textContent='Código actual incorrecto.';return;}
      const hash=remove?null:await hashPIN(pin);
      if(!form.isConnected||!$('#lock').hidden)return;
      S.pinHash=hash;save();closeSheet();render();lastActivity=Date.now();
    }catch{msg.textContent='No se pudo actualizar el código.';}
    finally{form.ariaBusy='false';}
  };
}
let lastActivity=Date.now();
function lockInit(){
  const locked=!!S.pinHash;
  $('#lock').hidden=!locked;
  for(const node of ['#content-scroll','#tabs','#sheet'])$(node).inert=locked;
  $('#pin').value='';$('#lockmsg').textContent='';
  if(!locked)return;
  document.activeElement?.blur();
  $('#unlock').onclick=async()=>{
    const hash=S.pinHash,pin=$('#pin').value;
    if($('#unlock').disabled)return;
    $('#unlock').disabled=true;
    try{
      if(!await checkPIN(pin,hash)||hash!==S.pinHash){$('#lockmsg').textContent='Código incorrecto';return;}
      if(!hash.startsWith('v2:')){S.pinHash=await hashPIN(pin);save();}
      $('#pin').value='';$('#lock').hidden=true;
      for(const node of ['#content-scroll','#tabs','#sheet'])$(node).inert=false;
      lastActivity=Date.now();
    }catch{$('#lockmsg').textContent='No se pudo validar el código.';}
    finally{$('#unlock').disabled=false;}
  };
}
$('#pin').onkeydown=e=>{if(e.key==='Enter')$('#unlock').click();};
function checkIdle(){
  if(S.pinHash&&$('#lock').hidden&&Date.now()-lastActivity>=(S.lockMinutes||5)*60000)lockInit();
}
for(const type of ['pointerdown','keydown','input','wheel','touchmove']){
  document.addEventListener(type,()=>{checkIdle();if($('#lock').hidden)lastActivity=Date.now();},{capture:true,passive:true});
}
document.addEventListener('visibilitychange',checkIdle);
window.addEventListener('pageshow',checkIdle);
setInterval(checkIdle,5000);

// ---------- avisos (solo con la app abierta; ver limitaciones) ----------
function checkReminders(){
  if(!('Notification' in window)||Notification.permission!=='granted')return;
  const now=Date.now();
  let changed=false;
  for(const t of S.tasks){
    if(t.done||!t.due||t.notified||!(new Date(t.due).getTime()<=now))continue;
    try{new Notification(recordKind(t)+' · '+t.title);}
    catch{continue;}
    t.notified=true;changed=true;
  }
  if(changed)save();
}

// Inicio y avisos
function myFinish(current,person){
  const job=current.find(x=>x.w.id===person.id);
  if(!job)return '';
  const endDay=new Date(job.end*60000).toISOString().slice(0,10);
  const end=new Date(endDay+'T'+fmtT(job.end)).getTime();
  const names=workers().filter(w=>w.id!==person.id&&interval(codeOn(w.id,endDay),endDay)?.[0]===job.end).map(wname);
  const label=names.length===1?'Te releva ':names.length?'Entran a esa hora · ':'Relevo sin confirmar';
  return `<div class="my-end">${shiftMeter(job,end)}<small>Fin de tu turno · ${fmtT(job.end)}</small>
    <button class="handover-row" data-a="showdate" data-date="${endDay}"><strong>${label}${esc(new Intl.ListFormat('es').format(names))}</strong></button>
    <div class="handover-time">Faltan <strong data-countdown="${end}">${countdown(end)}</strong></div></div>`;
}
const restLimit=()=>S.config.minRest??12;
function openIncidents(){
  return S.tasks.filter(t=>!t.done&&(t.kind==='Incidencias'||!t.kind&&['Incidencias y seguimiento','Incidencias'].includes(t.cat)));
}
function updateBell(){
  const count=openIncidents().length,bell=$('#alerts');
  if(bell.dataset.count===String(count))return;
  bell.dataset.count=count;
  bell.innerHTML=uiIcon('bell')+(count?'<span>'+count+'</span>':'');
  bell.setAttribute('aria-label','Avisos · '+count);
}
function showAlerts(){
  const items=openIncidents();
  sheet(`<h2>Avisos</h2><p class="muted">Incidencias pendientes · ${items.length}</p>`+
    (items.map((t,i)=>`<button class="card job-row" data-incident="${i}"><span>${esc(t.title)}<small>${late(t)?'Vencida · ':t.pri==='alta'?'Urgente · ':''}${esc(t.date||t.due?.slice(0,10)||'')}</small></span>›</button>`).join('')||'<p>Sin incidencias pendientes.</p>'));
  document.querySelectorAll('[data-incident]').forEach(b=>b.onclick=()=>service.openIncident(items[+b.dataset.incident]));
}
function annualRuns(year,rows){
  const data=rows.map(({w})=>{
    const state=restCalendar(w.id);
    let run=0,rest=0,maxWork=0,maxRest=0,hol=0;
    for(let m=1;m<=12;m++)cells(year,m,w.id).forEach((code,i)=>{
      const type=shiftBy(code)?.kind;
      run=type==='work'?run+1:0;
      rest=state(iso(year,m,i+1))==='free'?rest+1:0;
      maxWork=Math.max(maxWork,run);maxRest=Math.max(maxRest,rest);
      if(run&&S.config.holidays.includes(iso(year,m,i+1)))hol++;
    });
    return `<tr><th>${esc(wname(w))}</th><td>${hol}</td><td>${maxWork}</td><td>${maxRest}</td></tr>`;
  });
  return `<h2>Festivos y rachas máximas</h2><div class="scroll-table"><table><thead><tr><th>Persona</th><th>Festivos trabajados</th><th>Trabajo seguido</th><th>Descanso seguido</th></tr></thead><tbody>${data.join('')}</tbody></table></div>
    <p class="muted">Trabajo en Indra por fecha de inicio. El descanso exige días completos libres o de vacaciones, sin turnos de noche del día anterior ni otros servicios. Las casillas vacías interrumpen la racha.</p>`;
}

// Acceso rápido desde las fichas y la columna de nombres
function quickPerson(id){
  const w=workers(true).find(x=>x.id===id);if(!w)return;
  const list=upcoming(id,new Date(),5,366);
  const calls=phoneLinks(w.phone||'');
  sheet(`<h2>${esc(wname(w))}</h2><div class="contacts row">${calls||'Añade un teléfono válido en la ficha.'}</div>
    <h2>Próximos turnos</h2>${list.map(x=>`<div class="wl">${pill(x.s.code)} <span class="sp">${dateShort(x.date)}</span>${x.s.start}–${x.s.end}</div>`).join('')||'<p>Sin próximos turnos.</p>'}
    <div class="quick-buttons"><button class="btn sec" data-a="wedit" data-w="${esc(id)}">Abrir ficha</button>
    ${!w.archived&&workers().length>1?'<button class="btn" id="propose">Proponer intercambio</button>':''}</div>`);
  if($('#propose'))$('#propose').onclick=()=>{
    swapSheet(id,list[0]?.date||todayStr());
    if(S.me!==id&&$('#swb')&&monthTeam((list[0]?.date||todayStr()).slice(0,7)).some(w=>w.id===S.me)){
      $('#swb').value=S.me;$('#swb').dispatchEvent(new Event('change'));
    }
  };
}
let pressTimer,pressed,originX,originY;
const stopPress=()=>clearTimeout(pressTimer);
document.addEventListener('pointerdown',e=>{
  stopPress();pressed=null;
  const el=e.target.closest('[data-quick]');if(!el||e.button!==0)return;
  originX=e.clientX;originY=e.clientY;
  pressTimer=setTimeout(()=>{if(el.isConnected){pressed=el;quickPerson(el.dataset.quick);}},520);
});
document.addEventListener('pointermove',e=>{if(Math.hypot(e.clientX-originX,e.clientY-originY)>9)stopPress();});
for(const event of ['pointerup','pointercancel','scroll'])document.addEventListener(event,stopPress,true);
document.addEventListener('contextmenu',e=>{if(e.target.closest('[data-quick]'))e.preventDefault();});
document.addEventListener('click',e=>{if(pressed&&pressed.contains(e.target)){e.stopImmediatePropagation();e.preventDefault();pressed=null;}},true);


// Cambios del cuadrante
function saveVersion(desc){
  const team=S.workers.map(({id,name,reference,excludedMonths})=>({id,name,reference,excludedMonths}));
  const shifts=S.shifts.map(({code,kind,start,end})=>({code,kind,start,end}));
  const ts=Math.max(Date.now(),(Number(S.history[0]?.ts)||0)+1);
  S.history.unshift({ts,desc,shifts,plan:JSON.stringify(S.plan),workers:JSON.stringify(team)});
  S.history=S.history.slice(0,15);
}
// Las versiones solo afectan al cuadrante. La ficha personal pertenece al estado actual.
function restoreVersion(version){
  const plan=JSON.parse(version.plan),before=new Map(JSON.parse(version.workers).map(w=>[w.id,w]));
  const known=new Set(S.workers.map(w=>w.id)),edits=[];
  for(const month of new Set([...Object.keys(S.plan),...Object.keys(plan)])){
    const old=plan[month]||{},now=S.plan[month]||{};
    for(const id of Object.keys(old)){
      if(!known.has(id)){
        if(old[id].some(Boolean))return alert('Hay turnos de una ficha eliminada o unificada en '+month+'. Usa una copia completa para recuperar esa plantilla.');
        delete old[id];continue;
      }
      for(const code of new Set(old[id].filter(Boolean))){
        const prior=version.shifts?.find(x=>x.code===code),current=shiftBy(code);
        if(!current||version.shifts&&!sameShift(prior,current))
          return alert('El turno '+code+' ha cambiado o ya no existe. Revisa sus horarios antes de recuperar '+month+'.');
      }
    }
    for(const w of S.workers){
      const row=old[w.id]||[],current=now[w.id]||[],target=before.get(w.id)||w;
      for(let d=0;d<Math.max(row.length,current.length);d++){
        const from=included(w,month)?current[d]||null:null,to=included(target,month)?row[d]||null:null;
        if(from!==to)edits.push({wid:w.id,date:month+'-'+pad(d+1),to});
      }
    }
  }
  if(!checkSchedule(edits))return false;
  const legacy=version.shifts?'':'Esta versión antigua utiliza los horarios actuales de cada código. ';
  if(!confirm(legacy+'¿Recuperar los turnos y la participación mensual de todos los meses? Se conservan las fichas actuales y se guarda una versión antes del cambio.'))return false;
  saveVersion('Antes de restaurar');
  for(const w of S.workers){
    const previous=before.get(w.id);
    w.reference=previous?.reference;
    if(previous)w.excludedMonths=previous.excludedMonths||[];
  }
  S.plan=plan;V.f='all';delete S.lastAction;save();return true;
}
function compareVersions(){
  const options='<option value="-1">Actual</option>'+S.history.map((v,i)=>`<option value="${i}">${i+1} · ${esc(v.desc)} · ${new Date(v.ts).toLocaleString('es-ES')}</option>`).join('');
  sheet(`<h2>Comparar versiones</h2><label>Desde<select id="vfrom">${options}</select></label><label>Hasta<select id="vto">${options}</select></label><div id="differences"></div>`);
  $('#vfrom').value='0';
  const read=i=>i<0?S:{plan:JSON.parse(S.history[i].plan),workers:JSON.parse(S.history[i].workers)};
  function diff(){
    const a=read(+$('#vfrom').value),b=read(+$('#vto').value),names=new Map([...a.workers,...b.workers].map(w=>[w.id,wname(w)]));
    const groups=[];let total=0;
    for(const k of [...new Set([...Object.keys(a.plan),...Object.keys(b.plan)])].sort()){
      const before=a.plan[k]||{},after=b.plan[k]||{},changes=[];
      for(const id of new Set([...Object.keys(before),...Object.keys(after)])){
        const left=before[id]||[],right=after[id]||[];
        for(let i=0;i<Math.max(left.length,right.length);i++){
          if((left[i]||'')===(right[i]||''))continue;
          changes.push(`<div class="wl">${pad(i+1)} <span class="sp">${esc(names.get(id)||'Sin ficha')}</span><del>${esc(left[i]||'—')}</del> → <ins>${esc(right[i]||'—')}</ins></div>`);
        }
      }
      if(changes.length)groups.push(`<details ${!total?'open':''}><summary>${esc(k)} · ${changes.length}</summary>${changes.join('')}</details>`);
      total+=changes.length;
    }
    $('#differences').innerHTML='<h2>'+total+' casillas diferentes</h2>'+groups.join('');
  }
  $('#vfrom').onchange=$('#vto').onchange=diff;diff();
}
function pairPlanner(id,y,m){
  let first=null;
  sheet(`<h2>Intercambiar casillas</h2>
    <div class="roster-pick"><button class="btn sec" id="pair-prev" aria-label="Mes anterior">‹</button>
    <b id="pair-month"></b><button class="btn sec" id="pair-next" aria-label="Mes siguiente">›</button></div>
    <select aria-label="Vigilante" id="pair-vs"></select>
    <p role="status" id="pair-status"></p>
    <button class="btn sec sm" id="pair-reset" hidden>Quitar selección</button>
    <div class="plan-days" id="pair-days"></div>`);
  const select=$('#pair-vs'),days=$('#pair-days'),reset=$('#pair-reset');
  function draw(){
    const team=monthTeam(mkey(y,m));
    const person=team.find(w=>w.id===id)||team[0];
    $('#pair-month').textContent=MES[m-1]+' '+y;
    select.innerHTML=team.map(w=>`<option value="${esc(w.id)}">${esc(wname(w))}</option>`).join('');
    select.disabled=!person;
    if(person)select.value=id=person.id;
    reset.hidden=!first;
    $('#pair-status').textContent=first
      ?first.name+' · '+first.date.split('-').reverse().join('/')+' · '+(first.code||'Sin turno')+'. Elige la segunda casilla. Puedes cambiar de vigilante o de mes.'
      :'Elige la primera casilla del intercambio.';
    if(!person){days.innerHTML='<p style="grid-column:1/-1">No hay vigilantes este mes.</p>';return;}
    days.innerHTML=[...'LMXJVSD'].map(l=>'<b>'+l+'</b>').join('')+cells(y,m,id).map((code,i)=>{
      const date=iso(y,m,i+1),s=shiftBy(code),chosen=first?.id===id&&first.date===date;
      return `<button data-day="${date}" aria-pressed="${chosen}" class="${chosen?'modified':''}" style="${i===0?'grid-column:'+((dow(y,m,1)+6)%7+1):''}">${i+1}<strong style="${s?'background:'+s.color+';color:'+shiftInk(s.color):''}">${esc(code||'–')}</strong></button>`;
    }).join('');
  }
  for(const [key,step] of [['prev',-1],['next',1]]){
    $('#pair-'+key).onclick=()=>{[y,m]=addDays(iso(y,m,step<0?1:daysInMonth(y,m)),step).split('-').map(Number);draw();};
  }
  select.onchange=()=>{id=select.value;draw();};
  reset.onclick=()=>{first=null;draw();};
  days.onclick=e=>{
    const date=e.target.closest('[data-day]')?.dataset.day;
    if(!date)return;
    if(!first){first={id,date,name:wname(workers().find(w=>w.id===id)),code:codeOn(id,date)};draw();return;}
    if(first.id===id&&first.date===date){first=null;draw();return;}
    reviewPair(first,id,date);
  };
  draw();
}
function reviewPair(first,id,date){
  const a=codeOn(first.id,first.date),b=codeOn(id,date);
  if(a===b)return alert('Las dos casillas son iguales. Elige otra.');
  const changes=[{wid:first.id,date:first.date,from:a,to:b},{wid:id,date,from:b,to:a}];
  const risk=riskOf(changes);
  sheet(`<h2>Intercambiar dos casillas</h2>${changes.map(c=>`<p>${esc(wname(workers().find(w=>w.id===c.wid)))} · ${dateShort(c.date)} <b>${esc(c.from||'—')} → ${esc(c.to||'—')}</b></p>`).join('')}
    ${risk.hours.map(l=>'<p>'+esc(l)+'</p>').join('')}${risk.issues.map(l=>'<p class="warn">'+esc(l)+'</p>').join('')}
    <p>Solo se intercambian los códigos. Las notas se mantienen en su casilla.</p>
    <button class="btn" id="pair-ok">Confirmar intercambio</button>`);
  $('#pair-ok').onclick=()=>{
    if(!allowEdits(changes))return;

    saveVersion('Antes de intercambiar casillas');
    recordEdits(changes);changes.forEach(c=>putCell(c.wid,c.date,c.to));
    const [y,m]=first.date.split('-').map(Number);
    Object.assign(V,{y,m,date:first.date,mode:'mes',external:false,f:'all'});
    save();closeSheet();render();
    document.querySelector('.grid [data-date="'+first.date+'"]')?.scrollIntoView({block:'nearest',inline:'center'});
  };
}
function undoLatest(){
  const op=S.lastAction;
  if(!op)return;
  if(op.type==='version'){
    const v=S.history[0];
    if(!v||v.ts!==op.ts)return alert('La versión ha cambiado. Consulta Archivos.');
    if(!restoreVersion(v))return;
    render();return true;
  }else{
    if(op.swap)return undoSwap(op.swap);
    if(!reversible(op))return alert('El cuadrante ha cambiado. Revisa las versiones en Archivos.');
    if(!allowEdits(op.changes.map(c=>({...c,to:c.from}))))return;
    const periods=[...new Set(op.changes.map(c=>c.date.slice(0,7)))];
    if(!confirm('¿Deshacer el último cambio de '+op.changes.length+' casilla(s) en '+periods.join(', ')+'?'))return;
    saveVersion('Antes de deshacer una edición');
    op.changes.forEach(c=>putCell(c.wid,c.date,c.from));
    const log=S.edits?.find(x=>x.ts===op.ts&&JSON.stringify(x.changes)===JSON.stringify(op.changes));
    if(log)log.undone=true;
  }
  delete S.lastAction;save();render();return true;
}

setInterval(tick,1000);
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&tab==='inicio'&&$('#sheet').hidden)render();
});
setInterval(()=>{checkReminders();if(!document.hidden&&tab!=="inicio")updateBell();if(!document.hidden&&tab==='inicio'&&$('#sheet').hidden&&!$('.welcome')){const y=$('#content-scroll').scrollTop;render();$('#content-scroll').scrollTo(0,y);}},30000);
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
readWidget();
window.addEventListener('hashchange',()=>{
  if(!readWidget()||!$('#sheet').hidden)return;
  tab='inicio';render();$('#content-scroll').scrollTop=0;
});
lockInit();render();initPersist();
export {S,working,nextRelevo};
