const types=['Tareas','Novedades','Incidencias','Relevos'];
const icons=['check','folder','warning','relay'];
const defaults=['Tareas pendientes','Novedades','Incidencias y seguimiento','Relevos'];
const kind=t=>types.includes(t.kind)?t.kind:types[defaults.indexOf(t.cat)]||types[0];
export const late=t=>!t.done && !!t.due && new Date(t.due)<new Date();
const urgent=t=>!t.done&&(late(t)||t.pri==='alta');
const day=t=>t.date||t.due?.slice(0,10)||'';
const pretty=d=>d?d.slice(0,10).split('-').reverse().join('/')+' '+d.slice(11,16):'Sin fecha';
const blank=()=>({type:'',status:'open',query:'',worker:'',cat:'',from:'',to:''});
const photoOK=s=>typeof s==='string'&&s.startsWith('data:image/jpeg;base64,');
export function servicePanel({state,$,esc,uid,norm,todayStr,save,render,sheet,closeSheet,sectionHeader,uiIcon,shareFile}){
 let f=blank();
 const people=()=>state().workers;
 const owner=t=>people().find(w=>w.id===t.owner)?.name||t.assignedName||'';
 const categories=()=>[...new Set([...defaults,...state().cats,...state().tasks.map(t=>t.cat).filter(Boolean)])];
 const opts=(pairs,value)=>pairs.map(([v,label])=>`<option value="${esc(v)}" ${value===v?'selected':''}>${esc(label)}</option>`).join('');
 const options=(values,v)=>opts(values.map(i=>[i,i]),v);
 const workers=(v,label)=>opts([['',label],...people().map(w=>[w.id,w.name]),...new Map(state().tasks.filter(t=>t.owner&&!people().some(w=>w.id===t.owner)).map(t=>[t.owner,[t.owner,owner(t)||'Antiguo vigilante']])).values()],v);
 const stats=[['urgent','Urgentes',urgent],['open','Pendientes',t=>!t.done],['done','Completadas',t=>t.done]];
 function matches(t){
   return (!f.type||kind(t)===f.type)&&(!f.cat||f.cat===t.cat)&&(!f.worker||t.owner===f.worker)
    &&(!f.from||day(t)>=f.from)&&(!f.to||day(t)&&day(t)<=f.to)
    &&norm([t.title,t.notes,t.cat,owner(t),...(t.sub||[]).map(s=>s.t)].join(' ')).includes(norm(f.query));
 }
 const sort=(a,b)=>f.status==='done'?(b.doneAt||0)-(a.doneAt||0):
   Number(urgent(b))-Number(urgent(a))||(a.due||'z').localeCompare(b.due||'z')||day(b).localeCompare(day(a));
 function results(){
   const base=state().tasks.filter(matches);
   const list=base.filter(f.status==='late'?late:stats.find(s=>s[0]===f.status)[2]).sort(sort);
   return `<div class="sv-stats">${stats.map(([id,label,test])=>`<button data-sv="status" data-val="${id}" aria-pressed="${f.status===id}"><strong>${base.filter(test).length}</strong>${label}</button>`).join('')}</div>
    <div class="sv-caption"><h2>${f.status==='late'?'Vencidas':f.type||'Todos los registros'} · ${list.length}</h2><button data-sv="reset">Limpiar filtros</button></div>
    <div class="card task-list">${list.map(t=>`<div class="task-row"><input type="checkbox" data-a="tdone" data-t="${esc(t.id)}" aria-label="${t.done?'Reabrir':'Completar'} ${esc(t.title)}" ${t.done?'checked':''}>
      <button class="task-open" data-sv="edit" data-val="${esc(t.id)}"><strong>${esc(t.title)}</strong>
      <span class="task-meta"><span class="tag">${kind(t)}</span>${urgent(t)?'<span class="tag priority">'+(late(t)?'Vencida':'Alta')+'</span>':''}
      ${esc(owner(t))} ${t.photos?.length?' · '+t.photos.length+' foto(s)':''}</span>
      <span class="task-meta">${t.due?'Límite ':''}${pretty(esc(t.due||day(t)))} ${t.rep?' · '+esc(t.rep):''} ${t.sub?.length?' · '+t.sub.filter(s=>s.d).length+'/'+t.sub.length+' subtareas':''}</span></button></div>`).join('')||'<p class="empty-panel">Sin registros en esta selección.</p>'}</div>`;
 }
 function view(){
   return sectionHeader('Servicio','<button class="btn" data-sv="new">+ Nuevo</button>')+
    `<div class="sv-types">${types.map((k,i)=>`<button data-sv="type" data-val="${k}" aria-pressed="${k===f.type}">${uiIcon(icons[i])}${k}</button>`).join('')}</div>
    <div class="sv-search"><input type="search" id="sv-q" aria-label="Buscar en Servicio" placeholder="Buscar texto o vigilante" value="${esc(f.query)}"><button class="btn sec sm" data-sv="filter">Filtros${[f.worker,f.cat,f.from,f.to].some(Boolean)?' •':''}</button></div>
    <div class="sv-tools"><button data-sv="report">${uiIcon('download')} Informe PDF</button><button data-sv="private">${uiIcon('lock')} Notas privadas</button></div>
    <div id="sv-results">${results()}</div>`;
 }
 document.addEventListener('input',e=>{if(e.target.id==='sv-q'){f.query=e.target.value;$('#sv-results').innerHTML=results();}});
 document.addEventListener('click',e=>{
   const b=e.target.closest('[data-sv]');if(!b)return;
   const val=b.dataset.val;
   switch(b.dataset.sv){
     case 'type':f.type=f.type===val?'':val;break;
     case 'status':f.status=val;break;
     case 'reset':f=blank();break;
     case 'new':return edit();
     case 'edit':return edit(state().tasks.find(t=>t.id===val));
     case 'filter':return filters(false);
     case 'report':return filters(true);
     case 'private':return notebook();
   }
   render();
 });
 function filters(report){
   sheet(`<h2>${report?'Informe de servicio':'Filtrar registros'}</h2>
    <label>Tipo</label><select id="sv-type">${opts([['','Todos']],f.type)+options(types,f.type)}</select>
    <label>Vigilante</label><select id="sv-owner">${workers(f.worker,'Todos')}</select>
    <label>Categoría</label><select id="sv-cat">${opts([['','Todas']],f.cat)+options(categories(),f.cat)}</select>
    <label>Desde</label><input id="sv-from" type="date" value="${f.from}">
    <label>Hasta</label><input id="sv-to" type="date" value="${f.to}">
    <p class="muted">Por fecha del registro. En tareas antiguas se usa el vencimiento si existe.</p>
    ${report?'<p>Incluye pendientes y completados, sin fotos ni notas privadas. No se aplica el texto del buscador.</p>':''}
    <button class="btn" id="sv-apply">${report?'Crear PDF':'Aplicar filtros'}</button>`);
   $('#sv-apply').onclick=()=>{
     const next={...f};for(const k of ['type','cat','from','to'])next[k]=$('#sv-'+k).value;
     next.worker=$('#sv-owner').value;
     if(next.from&&next.to&&next.from>next.to)return alert('Revisa el intervalo de fechas.');
     if(report){
       const old=f;f={...next,query:''};const rows=state().tasks.filter(matches);f=old;
       if(!rows.length)return alert('No hay registros para este informe.');
       return pdf(rows,next);
     }
     f=next;closeSheet();render();
   };
 }
 const summary=t=>[kind(t)+' · '+pretty(day(t)),t.title,t.done?'Completado':'Pendiente',owner(t),t.due?'Límite '+pretty(t.due):'',t.notes,...(t.sub||[]).map(s=>(s.d?'[x] ':'[ ] ')+s.t)].filter(Boolean).join('\n');
 function pdf(rows,range){
   const doc=new window.jspdf.jsPDF({unit:'mm'});let y;
   function page(){
     doc.setFillColor(12,32,60).rect(0,0,210,28,'F');
     doc.setTextColor(255).setFontSize(15).text('Informe de servicio',15,13);
     doc.setFontSize(10).text([range.from||'Inicio',range.to||'Sin límite',rows.length+' registros'].join('   /   '),15,21);
     doc.text(String(doc.getNumberOfPages()),190,16);y=39;
   }
   page();
   for(const t of rows.sort((a,b)=>day(a).localeCompare(day(b)))){
     if(y>257){doc.addPage();page();}
     for(const [i,line] of summary(t).split('\n').entries()){
       doc.setFont('helvetica',i===1?'bold':'normal').setFontSize(i===1?12:10);
       for(const part of doc.splitTextToSize(line,177)){
         if(y>280){doc.addPage();page();doc.setFontSize(i===1?12:10);}
         doc.setTextColor(...(i===0?[40,92,155]:[28,43,65])).text(part,15,y);y+=5.5;
       }
     }
     doc.setDrawColor(212,222,235).line(15,y,194,y);y+=8;
   }
   shareFile(doc.output('blob'),'servicio-'+todayStr()+'.pdf');
 }
 function complete(t,done){
   t.done=done;t.doneAt=done?Date.now():null;
   if(done&&t.rep&&t.due&&!t.nextId){
     const dt=new Date(t.due);
     if(Number.isFinite(+dt)){
       const anchor=t.anchor||dt.getDate();
       if(t.rep==='mensual'){
         dt.setMonth(dt.getMonth()+1,1);
         dt.setDate(Math.min(anchor,new Date(dt.getFullYear(),dt.getMonth()+1,0).getDate()));
       }else dt.setDate(dt.getDate()+(t.rep==='semanal'?7:1));
       const next={...t,id:uid(),createdAt:Date.now(),anchor,done:false,doneAt:null,notified:false,photos:[],
         date:todayStr(dt),due:todayStr(dt)+'T'+dt.toTimeString().slice(0,5),sub:(t.sub||[]).map(s=>({...s,d:false}))};
       t.nextId=next.id;state().tasks.push(next);
     }
   }
   save();render();
 }
 function edit(old){
   const initial=old?kind(old):f.type||types[0];
   const t=old||{date:todayStr(),cat:f.cat||defaults[types.indexOf(initial)],pri:'media',owner:f.worker};
   let photos=(t.photos||[]).filter(photoOK);
   sheet(`<h2>${old?'Editar registro':'Nuevo registro'}</h2>
    <label>Tipo de registro</label><select id="tk">${options(types,initial)}</select>
    <label>Título</label><input id="tt" maxlength="250" value="${esc(t.title)}">
    <label>Fecha del registro</label><input type="date" id="tdate" value="${esc(day(t)||todayStr())}">
    <label>Vigilante asignado</label><select id="tow">${workers(t.owner,'Sin asignar')}</select>
    <label>Descripción para el equipo</label><textarea rows="3" id="tn">${esc(t.notes)}</textarea>
    <div id="sv-images"><label>Fotos de la incidencia</label><div id="sv-gallery"></div><input id="sv-file" type="file" accept="image/*" multiple><small>Hasta 4 fotos comprimidas por incidencia. Se incluyen en la copia de seguridad.</small></div>
    <label>Categoría</label><select id="tc">${options(categories(),t.cat)}</select>
    <label>Prioridad</label><select id="tp">${options(['alta','media','baja'],t.pri||'media')}</select>
    <label>Fecha límite y aviso</label><input type="datetime-local" id="td" value="${esc(t.due)}">
    <label>Repetir al completar</label><select id="tr">${opts([['','No'],['diaria','Cada día'],['semanal','Cada semana'],['mensual','Cada mes']],t.rep)}</select>
    <p class="muted">Los avisos de Inicio se actualizan con la aplicación abierta.</p>
    <label>Subtareas</label>${(t.sub||[]).map(s=>`<label class="sv-sub"><input type="checkbox" ${s.d?'checked':''}><input value="${esc(s.t)}"></label>`).join('')}
    <textarea id="ts" rows="2" placeholder="Añadir una por línea"></textarea>
    <div class="sv-actions"><button class="btn" id="tsv">Guardar</button>
    ${old?'<button class="btn sec" id="sv-wa">WhatsApp</button><button class="btn bad" id="tdl">Eliminar</button>':''}</div>`);
   const gallery=$('#sv-gallery'),file=$('#sv-file'),btn=$('#tsv');
   function show(){
     $('#sv-images').hidden=$('#tk').value!=='Incidencias'&&!photos.length;
     gallery.innerHTML=photos.map((src,i)=>`<img src="${src}" alt="Foto ${i+1}"><button type="button" class="btn sec sm" data-remove="${i}">Quitar foto</button>`).join('');
   }
   show();gallery.onclick=e=>{if(e.target.dataset.remove!=null){photos.splice(+e.target.dataset.remove,1);show();}};
   $('#tk').onchange=e=>{$('#tc').value=defaults[types.indexOf(e.target.value)];show();};
   file.onchange=async()=>{
     file.disabled=btn.disabled=true;
     try{
       for(const blob of file.files){
         if(photos.length>=4){alert('Se admiten cuatro fotos por incidencia.');break;}
         const img=new Image(),url=URL.createObjectURL(blob);
         try{
           img.src=url;await img.decode();
           const c=document.createElement('canvas'),s=Math.min(1,1024/Math.max(img.width,img.height));
           c.width=Math.max(1,img.width*s);c.height=Math.max(1,img.height*s);
           c.getContext('2d').drawImage(img,0,0,c.width,c.height);
           photos.push(c.toDataURL('image/jpeg',.72));
         }finally{URL.revokeObjectURL(url);}
       }
     }catch{alert('No se pudo leer la imagen. Prueba con JPEG o PNG.');}
     finally{file.value='';file.disabled=btn.disabled=false;if(gallery.isConnected)show();}
   };
   btn.onclick=()=>{
     const title=$('#tt').value.trim(),due=$('#td').value,rep=$('#tr').value;
     if(!title||!$('#tdate').value)return alert('Completa el título y la fecha.');
     if(rep&&!due)return alert('Elige una fecha límite para la repetición.');
     const ownerId=$('#tow').value;
     const item={...t,createdAt:old?t.createdAt:Date.now(),id:t.id||uid(),done:!!t.done,title,due,rep,date:$('#tdate').value,kind:$('#tk').value,owner:ownerId,
       assignedName:ownerId?$('#tow').selectedOptions[0].text:'',cat:$('#tc').value,pri:$('#tp').value,photos,notes:$('#tn').value,
       sub:[...Array.from(document.querySelectorAll('.sv-sub'),el=>({t:el.lastElementChild.value.trim(),d:el.firstElementChild.checked})),
       ...$('#ts').value.split('\n').map(s=>({t:s.trim(),d:false}))].filter(s=>s.t)};
     if(t.due!==due){item.notified=false;delete item.anchor;}
     if(f.status==='late'&&!late(item))f=blank();
     if(old)Object.assign(old,item);else state().tasks.push(item);
     if(!matches(item)||f.status==='urgent'&&!urgent(item))f={...blank(),status:item.done?'done':'open'};
     if(!old)f.status='open';
     save();closeSheet();render();
   };
   if(old){
     $('#tdl').onclick=()=>{if(confirm('¿Eliminar este registro y sus fotos?')){state().tasks=state().tasks.filter(r=>r!==old);save();closeSheet();render();}};
     $('#sv-wa').onclick=()=>{
       const msg=summary(old);
       if(!$('#sv-text'))$('#sheetbox').insertAdjacentHTML('beforeend',`<h2>Compartir por WhatsApp</h2><p>Versión guardada, sin fotos. Revisa el texto antes de compartir.</p><textarea id="sv-text" rows="9">${esc(msg)}</textarea><button class="btn" id="sv-send">Abrir WhatsApp</button>`);
       $('#sv-send').scrollIntoView({block:'nearest'});
       $('#sv-send').onclick=()=>window.open('https://wa.me/?text='+encodeURIComponent($('#sv-text').value),'_blank','noopener');
     };
   }
 }
 async function notebook(){
   const data=state().serviceBook;
   sheet(`<h2>Notas privadas</h2><p>Bloc cifrado del responsable. Solo se incluye cifrado en las copias. Si pierdes la contraseña, no podrás recuperarlo.</p>
     <label>${data?'Contraseña':'Crea una contraseña de 10 caracteres o más'}</label><input id="sv-key" type="password" autocomplete="off">
     ${data?'':'<label>Repite la contraseña</label><input type="password" autocomplete="off" id="sv-confirm">'}
     <button class="btn" id="sv-unlock">${data?'Desbloquear':'Crear bloc'}</button>`);
   const unlock=$('#sv-unlock');
   unlock.onclick=async()=>{
     const pw=$('#sv-key').value;
     if(!data&&(pw.length<10||pw!==$('#sv-confirm').value))return alert('Revisa la longitud y confirma la misma contraseña.');
     unlock.disabled=true;
     try{
       const bytes=n=>crypto.getRandomValues(new Uint8Array(n)),enc=new TextEncoder();
       const salt=data?new Uint8Array(data.salt):bytes(16);
       const material=await crypto.subtle.importKey('raw',enc.encode(pw),'PBKDF2',false,['deriveKey']);
       const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
       const text=data?new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(data.iv)},key,new Uint8Array(data.cipher))):'';
       if(!unlock.isConnected||$('#sheet').hidden)return;
       sheet('<h2>Notas privadas</h2><textarea id="sv-note" rows="12"></textarea><button id="sv-store" class="btn">Guardar y bloquear</button>');
       const note=$('#sv-note');note.value=text;
       $('#sv-store').onclick=async()=>{
         const iv=bytes(12);
         const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(note.value));
         if(!note.isConnected)return;
         state().serviceBook={salt:[...salt],iv:[...iv],cipher:[...new Uint8Array(cipher)]};
         save();closeSheet();
       };
     }catch{alert('No se pudo abrir el bloc. Comprueba la contraseña y la conexión segura.');unlock.disabled=false;}
   };
 }
 return {view,complete,openIncident:edit,overdue(){f={...blank(),status:'late'};}};
}
