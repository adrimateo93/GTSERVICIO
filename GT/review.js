// Lectura local de importes. Cualquier coincidencia requiere revisión.
export const concepts=[
 ['net','Líquido a percibir',/liquido (?:total |a percibir|a cobrar|a transferir)|neto (?:a percibir|a cobrar)|total liquido/],
 ['gross','Total devengado',/total (?:deveng|bruto)/],
 ['paid','Horas extra abonadas (h)',/horas? (?:extra|extraordin)|h\.? extras?/],
 ['ot','Importe de extras',/horas? (?:extra|extraordin)|h\.? extras?/],
 ['night','Nocturnidad',/nocturn/],['fest','Festivos y fin de semana',/festiv|fin de semana/],
 ['resp','Responsable de equipo',/responsable|jefe (?:de )?equipo/],
 ['km','Locomoción',/locomocion|kilometraje/],['tax','IRPF retenido',/i\.?r\.?p\.?f\.?|impuesto sobre la renta/]
];
export function extract(lines){
  const values={};
  for(const [key,,pattern] of concepts){
    const hits=lines.filter(line=>pattern.test(line.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()));
    if(hits.length!==1)continue;
    const tokens=hits[0].match(/(?:\d{1,3}(?:\.\d{3})+|\d+)[,.]\d{2}(?!\d)/g)||[];
    if(!tokens.length||key==='paid'&&tokens.length<3)continue;
    if(['net','gross'].includes(key)&&tokens.length!==1)continue;
    const v=key==='paid'?tokens[0]:tokens.at(-1);
    values[key]=Number(v.includes(',')?v.replaceAll('.','').replace(',','.'):v);
  }
  return values;
}
export async function readSlip(file){
  const lib=window.pdfjsLib;
  lib.GlobalWorkerOptions.workerSrc=new URL('pdf.worker.min.js',location.href).href;
  const doc=await lib.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false}).promise;
  const lines=[];
  try{
    for(let i=1;i<=doc.numPages;i++){
      const rows=[];
      for(const item of (await (await doc.getPage(i)).getTextContent()).items){
        if(!item.str?.trim())continue;
        const y=item.transform[5];
        let row=rows.find(r=>Math.abs(r.y-y)<2);
        if(!row){row={y,items:[]};rows.push(row);}
        row.items.push(item);
      }
      for(const row of rows)lines.push(row.items.sort((a,b)=>a.transform[4]-b.transform[4]).map(x=>x.str.trim()).join(' '));
    }
    return extract(lines);
  }finally{await doc.destroy();}
}
