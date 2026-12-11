// Importador de cuadrantes en PDF con texto (pdf.js). Recibe items {x,y,w,str} por página.
const MESES=['ENERO','FEBRERO','MARZO','ABRIL','MAYO','JUNIO','JULIO','AGOSTO','SEPTIEMBRE','OCTUBRE','NOVIEMBRE','DICIEMBRE'];
const num = s => { const t=s.replace(/\./g,'').replace(',','.'); return /^-?\d+(\.\d+)?$/.test(t)?parseFloat(t):null; };

function groupRows(items,tol=2){
  const rows=[]; [...items].sort((a,b)=>a.y-b.y||a.x-b.x).forEach(it=>{
    const r=rows.find(r=>Math.abs(r.y-it.y)<=tol); if(r){r.items.push(it);} else rows.push({y:it.y,items:[it]}); });
  rows.forEach(r=>r.items.sort((a,b)=>a.x-b.x)); return rows.sort((a,b)=>a.y-b.y);
}
export function parsePage(items, knownCodes){
  const txt=items.map(i=>i.str).join(' ');
  const mm=new RegExp(`(${MESES.join('|')})\\s+(\\d{4})`).exec(txt.toUpperCase());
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
  for(const r of rows){ if(r.y<=hdr.r.y+2) continue;
    const first=r.items[0].str.trim().toUpperCase();
    if(first.startsWith('TOTAL')) break;
    const name=r.items.filter(i=>i.x<firstX-2).map(i=>i.str.trim()).join(' ').replace(/\s+/g,' ').trim();
    if(!name || !/^[A-ZÁÉÍÓÚÑÜ ]+$/i.test(name)) continue;
    const cells=Array(nd).fill(null), doubtful=[];
    r.items.filter(i=>i.x+i.w/2>=firstX&&i.x+i.w/2<=lastX).forEach(i=>{
      const code=i.str.trim().toUpperCase(); const col=Math.round((i.x+i.w/2-hdr.days[0].cx)/step);
      if(col<0||col>=nd) return;
      if(cells[col]) doubtful.push({day:col+1,why:`Dos valores en la misma casilla (${cells[col]}, ${code})`});
      cells[col]=code; if(knownCodes && !knownCodes.includes(code)) doubtful.push({day:col+1,why:`Código desconocido «${code}»`});
    });
    cells.forEach((c,k)=>{ if(!c) doubtful.push({day:k+1,why:'Casilla vacía'}); });
    const reported=r.items.filter(i=>i.x+i.w/2>lastX).map(i=>num(i.str.trim())).filter(v=>v!==null);
    workers.push({name,cells,doubtful,reported});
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
  if(hdr.length<28) return {skipped:true,reason:'No se encontró la fila de días'};
  const nd=hdr.length, expected=new Date(Date.UTC(year,month,0)).getUTCDate(), warnings=[];
  if(nd!==expected) warnings.push(`El mes tiene ${expected} días pero la tabla trae ${nd}`);
  const step=(hdr[nd-1].cx-hdr[0].cx)/(nd-1), lastX=hdr[nd-1].cx+step/2, firstX=hdr[0].cx-step/2;
  const hdrY=clean.find(i=>/^[LMXJVSD]-1$/.test(i.str)).y;
  // leyenda: "M1 - 07:00-15:00"
  const legend={}; for(const m of txt.matchAll(/\b([A-Z]\d)\s*-\s*(\d{2}:\d{2})-(\d{2}:\d{2})/g)) legend[m[2]+'-'+m[3]]=m[1];
  const codeFor=(a,b)=>{ const sh=shifts.find(x=>x.kind==='work'&&x.start===a&&x.end===b); return sh?sh.code:(legend[a+'-'+b]||`${a}-${b}`); };
  // filas: nombres a la izquierda (líneas cercanas se unen)
  const names=clean.filter(i=>i.x<firstX-5&&i.y>hdrY+5&&i.str.toUpperCase()!=='TOTAL'&&!/^\d/.test(i.str)).sort((a,b)=>a.y-b.y);
  const totalY=(clean.find(i=>i.x<firstX-5&&i.y>hdrY+5&&i.str.toUpperCase()==='TOTAL')||{y:1e9}).y;
  const rows=[]; names.forEach(n=>{ if(n.y>=totalY-1) return; const r=rows[rows.length-1]; if(r&&n.y-r.lastY<=10){r.name+=' '+n.str;r.lastY=n.y;} else rows.push({name:n.str,y:n.y,lastY:n.y}); });
  const workers=rows.map((r,ri)=>{
    const y0=r.y-3, y1=(rows[ri+1]?rows[ri+1].y:totalY)-3;
    const inRow=clean.filter(i=>i.y>=y0&&i.y<y1&&i.x>=firstX-2);
    const cells=Array(nd).fill(null), doubtful=[];
    inRow.filter(i=>/^\d{2}:\d{2}-$/.test(i.str)&&i.x+i.w/2<=lastX).forEach(t=>{
      const col=Math.round((t.x+t.w/2-hdr[0].cx)/step); if(col<0||col>=nd) return;
      const b=inRow.find(o=>/^\d{2}:\d{2}$/.test(o.str)&&Math.abs(o.y-t.y-7)<3&&Math.abs(o.x+o.w/2-(t.x+t.w/2))<step/2);
      if(!b){doubtful.push({day:col+1,why:'Horario incompleto'});return;}
      if(cells[col]) doubtful.push({day:col+1,why:'Dos valores en la misma casilla'});
      const a=t.str.slice(0,5); cells[col]=codeFor(a,b.str);
      if(!shifts.some(x=>x.code===cells[col])) doubtful.push({day:col+1,why:`Horario sin código conocido: ${a}-${b.str}`});
    });
    const tot=inRow.find(i=>i.x>=lastX&&/^\d+:\d{2}$/.test(i.str)); const reported=tot?[+tot.str.split(':')[0]+(+tot.str.split(':')[1])/60]:[];
    return {name:r.name.replace(/\s+/g,' ').trim(),cells,doubtful,reported};
  });
  return {year,month,days:nd,workers,warnings};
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
