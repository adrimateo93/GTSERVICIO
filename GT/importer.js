// Importador de cuadrantes en PDF con texto (pdf.js). Recibe items {x,y,w,str} por página.
const MESES=['ENERO','FEBRERO','MARZO','ABRIL','MAYO','JUNIO','JULIO','AGOSTO','SEPTIEMBRE','OCTUBRE','NOVIEMBRE','DICIEMBRE'];
const num = s => { const t=s.includes(',')?s.replace(/\./g,'').replace(',','.'):s; return /^-?\d+(\.\d+)?$/.test(t)?parseFloat(t):null; };

function groupRows(items,tol=2){
  const rows=[]; [...items].sort((a,b)=>a.y-b.y||a.x-b.x).forEach(it=>{
    const r=rows.find(r=>Math.abs(r.y-it.y)<=tol); if(r){r.items.push(it);} else rows.push({y:it.y,items:[it]}); });
  rows.forEach(r=>r.items.sort((a,b)=>a.x-b.x)); return rows.sort((a,b)=>a.y-b.y);
}
// Anclar cada persona a sus turnos, no al número de líneas del nombre.
export function fullName(value){
  const clean=value.normalize('NFC').replace(/[\u00ad\u200b]/g,'').replace(/\s+/g,' ').trim();
  const parts=clean.split(',').map(p=>p.trim()).filter(Boolean);
  return parts.length===2?parts[1]+' '+parts[0]:clean;
}
export function personKey(value){
  return fullName(value).toUpperCase().normalize('NFD')
    .replace(/[\u0300-\u0302\u0304\u0308]/g,'').replace(/[.·\s’'-]+/g,' ').trim();
}
function namedBands(items,headerY,firstX,lastX,isShift,offset=0){
  const below=groupRows(items.filter(i=>i.y>headerY+2));
  const names=[],bands=[];
  for(const row of below){
    const left=row.items.filter(i=>i.x<firstX-2)
      .map(i=>i.str.trim()).join(' ').trim()
      .replace(/^(?:\d{2,}|\d+[.)])\s*[-–·:]?\s*/,'').replace(/\s+\d{3,}$/,'').trim();
    if(/^(TOTAL(?:ES)?\b|LEYENDA\b|OBSERVACIONES\b|FIRMA\b)/i.test(left))break;
    if((/^PA\d+$/i.test(left)||/^[\p{L}\p{M} .,'’·-]+$/u.test(left))&&! /^(VIGILANTES?|NOMBRE(?: Y APELLIDOS)?|PERSONAL|EMPLEADO|TRABAJADOR|APELLIDOS Y NOMBRE)$/i.test(left)){
      names.push({y:row.y,text:left});
    }
    const grid=row.items.filter(i=>i.x+i.w/2>=firstX&&i.x+i.w/2<=lastX);
    if(grid.length>=7&&grid.every(i=>/^[LMXJVSD]$/i.test(i.str))&&grid.some(i=>i.str==='X'))continue;
    if(grid.some(i=>isShift(i.str.trim().toUpperCase())))bands.push({...row,center:row.y+offset,parts:[],grid});
  }
  for(const name of names){
    let best=null,dist=Infinity;
    for(const band of bands){
      const delta=Math.abs(band.center-name.y);
      if(delta<dist){best=band;dist=delta;}
    }
    // Si la línea anterior termina en coma, el nombre de pila continúa debajo.
    const previous=bands.find(b=>b.lastY!=null&&b.lastY<name.y&&name.y-b.lastY<=15&&
      /,$/.test(b.parts.at(-1))&&name.y<b.center+22);
    if(previous&&(!best||dist>2)&&!name.text.endsWith(','))best=previous;
    if(best&&dist<=24){best.parts.push(name.text);best.lastY=name.y;}
  }
  return bands.map(b=>({...b,name:fullName(b.parts.join(' '))}));
}

export function parsePage(items, knownCodes){
  const txt=items.map(i=>i.str).join(' ');
  let mm=new RegExp(`(${MESES.join('|')})\\s+(\\d{4})`).exec(txt.toUpperCase());
  if(!mm){
    // Algunos PDF de Excel colocan el año en una celda distinta encima del mes.
    const headings=items.filter(t=>MESES.includes(t.str.trim().toUpperCase()));
    const years=new Set(items.filter(t=>/^(?:19|20)\d{2}$/.test(t.str.trim())&&
      headings.some(h=>Math.abs(h.y-t.y)<90)).map(t=>t.str.trim()));
    if(headings.length===1&&years.size===1)mm=[null,headings[0].str.trim().toUpperCase(),...years];
  }
  if(!mm) return {skipped:true, reason:'Sin mes y año en la página (¿resumen anual?)'};
  const month=MESES.indexOf(mm[1])+1, year=+mm[2];
  const clean=items.filter(i=>i.str.trim()!=='');
  const rows=groupRows(clean);
  // Fila de números de día: la que contiene 1,2,3... en orden ascendente
  let hdr=null;
  for(const r of rows){ const ds=r.items.filter(i=>/^\d{1,2}$/.test(i.str.trim())).map(i=>({n:+i.str,cx:i.x+i.w/2}));
    if(ds.length>=28 && ds[0].n===1 && ds.every((d,k)=>d.n===k+1)){hdr={r,days:ds};break;} }
  if(!hdr) return {year,month,error:'No se encontró la fila de días'};
  const nd=hdr.days.length, expected=new Date(Date.UTC(year,month,0)).getUTCDate();
  const warnings=[]; if(nd!==expected) warnings.push(`El mes tiene ${expected} días pero la tabla trae ${nd}`);
  const step=(hdr.days[nd-1].cx-hdr.days[0].cx)/(nd-1), firstX=hdr.days[0].cx-step/2, lastX=hdr.days[nd-1].cx+step/2;
  const workers=[];
  const summary=clean.filter(i=>i.x+i.w/2>lastX&&Math.abs(i.y-hdr.r.y)<22)
    .sort((a,b)=>a.x-b.x).map(i=>i.str).join(' ');
  const appTotals=/horas\s*noct\.?\s*fest/i.test(summary);
  const bands=namedBands(clean,hdr.r.y,firstX,lastX,
    code=>knownCodes?.includes(code)||/^[A-Z]{1,3}$/.test(code)||/^[A-Z]{1,3}\d{1,2}$/.test(code));
  for(const r of bands){
    const name=r.name;
    if(!name){warnings.push('Fila con turnos sin nombre. Revisa el original.');continue;}
    const cells=Array(nd).fill(null), doubtful=[];
    r.items.filter(i=>i.x+i.w/2>=firstX&&i.x+i.w/2<=lastX).forEach(i=>{
      const code=i.str.trim().toUpperCase(); const col=Math.round((i.x+i.w/2-hdr.days[0].cx)/step);
      if(col<0||col>=nd) return;
      if(cells[col]) doubtful.push({day:col+1,why:`Dos valores en la misma casilla (${cells[col]}, ${code})`});
      cells[col]=code; if(knownCodes && !knownCodes.includes(code)) doubtful.push({day:col+1,why:`Código desconocido «${code}»`});
    });
    cells.forEach((c,k)=>{ if(!c) doubtful.push({day:k+1,why:'Casilla vacía'}); });
    const reported=r.items.filter(i=>i.x+i.w/2>lastX).map(i=>num(i.str.trim())).filter(v=>v!==null);
    workers.push({name,cells,doubtful,reported,appTotals});
  }
  return {year,month,days:nd,workers,warnings};
}
// Formato "horario en cada celda" (p. ej. Prosegur): cabecera L-1, M-2…; cada celda "07:00-" + "15:00".
export function parseHorarioPage(items, shifts=[]){
  const clean=items.filter(i=>i.str.trim()!=='').map(i=>({...i,str:i.str.trim()}));
  const txt=clean.map(i=>i.str).join(' ');
  const fm=/Fechas:\s*(\d{2})\/(\d{2})\/(\d{4})/.exec(txt); if(!fm) return {skipped:true,reason:'Sin rango de fechas'};
  const month=+fm[2], year=+fm[3];
  const hdr=clean.filter(i=>/^[LMXJVSD]-\d{1,2}$/.test(i.str)).map(i=>({n:+i.str.split('-')[1],cx:i.x+i.w/2})).sort((a,b)=>a.n-b.n);
  if(hdr.length<28||!hdr.every((d,i)=>d.n===i+1)) return {skipped:true,reason:'No se encontró la fila de días'};
  const nd=hdr.length, expected=new Date(Date.UTC(year,month,0)).getUTCDate(), warnings=[];
  if(nd!==expected) warnings.push(`El mes tiene ${expected} días pero la tabla trae ${nd}`);
  const step=(hdr[nd-1].cx-hdr[0].cx)/(nd-1), lastX=hdr[nd-1].cx+step/2, firstX=hdr[0].cx-step/2;
  const hdrY=clean.find(i=>/^[LMXJVSD]-0?1$/.test(i.str)).y;
  // leyenda: "M1 - 07:00-15:00"
  const legend={}; for(const m of txt.matchAll(/\b([A-Z]\d)\s*-\s*(\d{2}:\d{2})-(\d{2}:\d{2})/g)) legend[m[2]+'-'+m[3]]=m[1];
  const codeFor=(a,b)=>{ const sh=shifts.find(x=>x.kind==='work'&&x.start===a&&x.end===b); return sh?sh.code:(legend[a+'-'+b]||`${a}-${b}`); };
  const starts=value=>/^\d{2}:\d{2}-(?:\d{2}:\d{2})?$/.test(value);
  // Las ampliaciones conservan la proporción entre columna y salto de línea.
  const gap=step*0.45;
  const rows=namedBands(clean,hdrY,firstX,lastX,starts,gap/2);
  const workers=rows.map((r,ri)=>{
    const limit=rows[ri+1]?.y??Infinity;
    const inRow=clean.filter(i=>i.y>=r.y-2&&i.y<Math.min(limit-2,r.y+gap*1.65)&&i.x>=firstX-2);
    const cells=Array(nd).fill(null), doubtful=[];
    r.grid.filter(i=>starts(i.str)).forEach(t=>{
      const col=Math.round((t.x+t.w/2-hdr[0].cx)/step); if(col<0||col>=nd) return;
      const b=t.str.length>6?{str:t.str.slice(6)}:inRow.find(o=>/^\d{2}:\d{2}$/.test(o.str)&&o.y>t.y+2&&Math.abs(o.y-t.y-gap)<Math.max(3,gap*.55)&&Math.abs(o.x+o.w/2-(t.x+t.w/2))<step/2);
      if(!b){doubtful.push({day:col+1,why:'Horario incompleto'});return;}
      if(cells[col]) doubtful.push({day:col+1,why:'Dos valores en la misma casilla'});
      const a=t.str.slice(0,5); cells[col]=codeFor(a,b.str);
      if(!shifts.some(x=>x.code===cells[col])) doubtful.push({day:col+1,why:`Horario sin código conocido: ${a}-${b.str}`});
    });
    for(const v of inRow.filter(o=>o.str==='V')){
      const col=Math.round((v.x+v.w/2-hdr[0].cx)/step);
      if(col>=0&&col<nd&&!cells[col])cells[col]='V';
    }
    const tot=inRow.find(i=>i.x>=lastX&&/^\d+:\d{2}$/.test(i.str)); const reported=tot?[+tot.str.split(':')[0]+(+tot.str.split(':')[1])/60]:[];
    return {name:r.name.replace(/\s+/g,' ').trim(),cells,doubtful,reported};
  });
  if(workers.some(w=>!w.name))warnings.push('Hay filas sin nombre. Revisa el original.');
  return {year,month,days:nd,workers:workers.filter(w=>w.name&&w.cells.some(Boolean)),warnings};
}
export function parseAllPages(pages, knownCodes, shifts){
  const months=[],skipped=[];
  pages.forEach((items,i)=>{
    let result=parsePage(items,knownCodes);
    if(!result.workers?.some(w=>w.cells.some(Boolean))){
      const horario=parseHorarioPage(items,shifts||[]);
      if(horario.workers?.some(w=>w.cells.some(Boolean)))result=horario;
    }
    const page=i+1;
    if(result.workers?.some(w=>w.cells.some(Boolean)))months.push({page,...result});
    else skipped.push({page,...result,reason:result.error||result.reason||'No se encontraron turnos en la tabla'});
  });
  return {months,skipped};
}

// El orden de los bloques del nombre puede cambiar entre cuadrantes.
export function matchPerson(raw,team){
  const key=personKey(raw);
  const words=key.split(' ');
  const meaningful=s=>s.split(' ').filter(x=>!['DE','DEL','LA','LAS','LOS','Y'].includes(x));
  const subset=(a,b)=>{
    const remaining=[...b];
    return a.length>0&&a.every(x=>{
      const i=remaining.indexOf(x);
      if(i<0)return false;
      remaining.splice(i,1);return true;
    });
  };
  const partial=(a,b)=>subset(meaningful(a),meaningful(b))||subset(meaningful(b),meaningful(a));
  const abbreviated=(short,long)=>{
    const parts=meaningful(short),full=meaningful(long);
    if(!parts.some(p=>p.length>1)||!parts.some(p=>p.length===1))return false;
    return parts.sort((a,b)=>b.length-a.length).every(p=>{
      const i=full.findIndex(t=>p.length===1?t.startsWith(p):p===t);
      if(i<0)return false;
      full.splice(i,1);return true;
    });
  };
  const exact=[],saved=[],possible=[];
  for(const w of team){
    const name=personKey(w.name);
    const aliases=(w.importAliases||[]).map(personKey);
    const rotated=words.some((_,i)=>[...words.slice(i),...words.slice(0,i)].join(' ')===name);
    if(name===key||rotated&&words.length>=3)exact.push(w);
    else if(aliases.includes(key))saved.push(w);
    else if(partial(key,name)||abbreviated(key,name)||abbreviated(name,key)||aliases.some(alias=>partial(key,alias)))possible.push(w);
  }
  const candidates=[...exact,...saved,...possible];
  // Un apellido compartido nunca se asigna por la posición de la fila.
  const confident=exact.length===1&&words.length>=2&&!saved.length&&
    !possible.some(w=>meaningful(personKey(w.name)).length>=meaningful(key).length);
  const unique=candidates.length===1;
  const strongPartial=unique&&meaningful(key).length>=2&&meaningful(key).every(t=>t.length>1)&&
    subset(meaningful(key),meaningful(personKey(candidates[0].name)));
  const selected=confident?exact[0]:unique&&(saved.length||exact.length||strongPartial)?candidates[0]:null;
  return {candidates,selected:selected?.archived?null:selected};
}
