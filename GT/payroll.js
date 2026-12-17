// Núcleo de cálculo de nómina. Tablas y fórmulas tomadas de la "Calculadora de nómina del vigilante" del usuario
// (Convenio estatal de seguridad privada 2026-2030). Sin DOM: funciona en navegador y Node.
export const KM=[0.35,0.36,0.37,0.38,0.40];
export const DIETS=[
  ['Una comida',11.93,12.35,12.84,13.35,13.95],
  ['Dos comidas',22,22.77,23.68,24.63,25.74],
  ['Pernocta y desayuno',20.18,20.89,21.73,22.60,23.62],
  ['Pernocta y dos comidas',40.35,41.76,43.43,45.17,47.20],
  ['Dieta desde el octavo día',32.07,33.19,34.52,35.90,37.52]
];
export const YEARS=[2026,2027,2028,2029,2030];
// BOE-A-2026-8569, tablas anuales. El 3 % de 2026 ya está incluido en la primera columna.
export const INC=Object.freeze({2026:3,2027:3.5,2028:4,2029:4,2030:4.5});
const FIXED={"tcond":{"base":[1285.55,1330.54,1383.76,1439.11,1503.87],"peli":[179.9,186.2,193.65,201.4,210.46],"act":[210.19,217.55,226.25,235.3,245.89],"trans":[137.81,142.63,148.34,154.27,161.21],"vest":[114.56,118.57,123.31,128.24,134.01],"quin":[50.23,51.99,54.07,56.23,58.76],"noct":[1.36,1.41,1.47,1.53,1.6]},
"tran":{"base":[1227.74,1270.71,1321.54,1374.4,1436.25],"peli":[179.9,186.2,193.65,201.4,210.46],"act":[210.19,217.55,226.25,235.3,245.89],"trans":[137.81,142.63,148.34,154.27,161.21],"vest":[113.27,117.23,121.92,126.8,132.51],"quin":[46.59,48.22,50.15,52.16,54.51],"noct":[1.27,1.31,1.36,1.41,1.47]},
"texcond":{"base":[1285.55,1330.54,1383.76,1439.11,1503.87],"peli":[191.59,198.3,206.23,214.48,224.13],"act":[152.44,157.78,164.09,170.66,178.34],"trans":[137.81,142.63,148.34,154.27,161.21],"vest":[114.56,118.57,123.31,128.24,134.01],"quin":[50.23,51.74,53.55,55.96,58.76],"noct":[1.36,1.4,1.45,1.52,1.6]},
"texp":{"base":[1227.74,1270.71,1321.54,1374.4,1436.25],"peli":[191.59,198.3,206.23,214.48,224.13],"act":[152.44,157.78,164.09,170.66,178.34],"trans":[137.81,142.63,148.34,154.27,161.21],"vest":[113.27,117.23,121.92,126.8,132.51],"quin":[46.59,47.99,49.67,51.91,54.51],"noct":[1.27,1.31,1.36,1.42,1.49]},
"expl":{"base":[1161.28,1201.92,1250.0,1300.0,1358.5],"peli":[210.55,217.92,226.64,235.71,246.32],"act":[40.17,41.58,43.24,44.97,47.0],"trans":[137.81,142.63,148.34,154.27,161.21],"vest":[112.25,116.18,120.82,125.65,131.3],"quin":[45.86,47.47,49.37,51.34,53.65],"noct":[1.26,1.3,1.35,1.4,1.46]},
"vig":{"base":[1161.28,1201.92,1250.0,1300.0,1358.5],"peli":[24.08,24.93,25.93,26.97,28.18],"trans":[137.81,142.63,148.34,154.27,161.21],"vest":[112.28,116.21,120.85,125.68,131.34],"quin":[45.86,47.47,49.37,51.34,53.65],"noct":[1.26,1.3,1.35,1.4,1.46]},
"guarda":{"base":[1161.28,1201.92,1250.0,1300.0,1358.5],"peli":[201.13,208.17,216.5,225.17,235.31],"trans":[137.81,142.63,148.34,154.27,161.21],"vest":[116.19,120.26,125.06,130.06,135.91],"quin":[45.86,47.47,49.37,51.34,53.65],"noct":[1.26,1.3,1.35,1.4,1.46]},
"esc":{"base":[1161.28,1201.92,1250.0,1300.0,1358.5],"peli":[177.15,183.36,190.69,198.32,207.24],"trans":[137.81,142.63,148.34,154.27,161.21],"vest":[115.67,119.72,124.51,129.49,135.32],"quin":[45.86,47.47,49.37,51.34,53.65],"noct":[1.26,1.3,1.35,1.4,1.46]},
"oper":{"base":[1139.6,1179.49,1226.67,1275.74,1333.15],"trans":[137.81,142.63,148.34,154.27,161.21],"vest":[68.53,70.93,73.76,76.71,80.16],"quin":[38.74,40.1,41.7,43.37,45.32],"noct":[0.99,1.02,1.06,1.1,1.15]},
"cont":{"base":[1078.17,1115.91,1160.55,1206.97,1261.28],"act":[80.32,83.13,86.46,89.92,93.97],"trans":[137.81,142.63,148.34,154.27,161.21],"vest":[72.85,75.4,78.4,81.54,85.21],"quin":[38.74,40.1,41.7,43.37,45.32],"noct":[1.06,1.1,1.14,1.19,1.24]}};
FIXED.vigarma={...FIXED.vig,peli:[179.90,186.20,193.65,201.40,210.46]};
const fixed=(cat,id,year)=>FIXED[cat]?.[id]?.[year-2026];
export const MEI={2026:0.15,2027:0.17,2028:0.18,2029:0.20,2030:0.20};
export const MESES=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const PAGAS={2:'marzo',6:'julio',11:'Navidad'};
const PK={2:'pgMar',6:'pgJul',11:'pgNav'};
const r2=n=>Math.round((n+Number.EPSILON)*100)/100;
export const CATS={
  vig:{name:'Vigilante de seguridad sin arma',tri:25.51,quin:45.86,noct:1.26,vig:true,items:[['base','Salario base',1161.28,'s',1],['peli','Peligrosidad mínima',24.08,'s',1],['trans','Plus de transporte',137.81,'x',0],['vest','Plus de vestuario',112.28,'x',0]]},
  vigarma:{name:'Vigilante de seguridad con arma',tri:25.51,quin:45.86,noct:1.26,vig:true,arma:true,hourPeli:24.08,items:[['base','Salario base',1161.28,'s',1],['peli','Peligrosidad por servicio armado',179.90,'s',1],['trans','Plus de transporte',137.81,'x',0],['vest','Plus de vestuario',112.28,'x',0]]},
  expl:{name:'Vigilante de explosivos',tri:25.51,quin:45.86,noct:1.26,items:[['base','Salario base',1161.28,'s',1],['peli','Peligrosidad',210.55,'s',1],['act','Plus de actividad',40.17,'s',1],['trans','Plus de transporte',137.81,'x',0],['vest','Plus de vestuario',112.25,'x',0]]},
  guarda:{name:'Guarda rural',tri:25.51,quin:45.86,noct:1.26,items:[['base','Salario base',1161.28,'s',1],['peli','Peligrosidad',201.13,'s',1],['trans','Plus de transporte',137.81,'x',0],['vest','Plus de vestuario',116.19,'x',0]]},
  esc:{name:'Escolta',tri:25.51,quin:45.86,noct:1.26,plusEsc:true,items:[['base','Salario base',1161.28,'s',1],['peli','Peligrosidad',177.15,'s',1],['trans','Plus de transporte',137.81,'x',0],['vest','Plus de vestuario',115.67,'x',0]]},
  tcond:{name:'Transporte de fondos, conductor',tri:27.61,quin:50.23,noct:1.36,items:[['base','Salario base',1285.55,'s',1],['peli','Peligrosidad',179.90,'s',1],['act','Plus de actividad',210.19,'s',1],['trans','Plus de transporte',137.81,'x',0],['vest','Plus de vestuario',114.56,'x',0]]},
  tran:{name:'Transporte de fondos',tri:25.61,quin:46.59,noct:1.27,items:[['base','Salario base',1227.74,'s',1],['peli','Peligrosidad',179.90,'s',1],['act','Plus de actividad',210.19,'s',1],['trans','Plus de transporte',137.81,'x',0],['vest','Plus de vestuario',113.27,'x',0]]},
  texcond:{name:'Transporte de explosivos, conductor',tri:27.61,quin:50.23,noct:1.36,items:[['base','Salario base',1285.55,'s',1],['peli','Peligrosidad',191.59,'s',1],['act','Plus de actividad',152.44,'s',1],['trans','Plus de transporte',137.81,'x',0],['vest','Plus de vestuario',114.56,'x',0]]},
  texp:{name:'Transporte de explosivos',tri:25.61,quin:46.59,noct:1.27,items:[['base','Salario base',1227.74,'s',1],['peli','Peligrosidad',191.59,'s',1],['act','Plus de actividad',152.44,'s',1],['trans','Plus de transporte',137.81,'x',0],['vest','Plus de vestuario',113.27,'x',0]]},
  oper:{name:'Operador de seguridad',tri:21.28,quin:38.74,noct:0.99,items:[['base','Salario base',1139.60,'s',1],['trans','Plus de transporte',137.81,'x',0],['vest','Plus de vestuario',68.53,'x',0]]},
  cont:{name:'Contador-pagador',tri:21.28,quin:38.74,noct:1.06,items:[['base','Salario base',1078.17,'s',1],['act','Plus de actividad',80.32,'s',1],['trans','Plus de transporte',137.81,'x',0],['vest','Plus de vestuario',72.85,'x',0]]}
};
export function fmt(n){return new Intl.NumberFormat('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2}).format(n)+' €';}
export function defaultsS(){return {year:2026,cat:'vig',month:10,contrato:'ind',jornada:100,computo:162,pgAll:'custom',pgMar:'pro',pgJul:'int',pgNav:'int',cap:true,
  ingreso:'',antigManual:false,quin:0,tri:0,respOn:false,respMode:'hora',respH:0,pFer:0,pRia:0,atep:3.60,
  hNoct:0,hFin:0,hArma:0,hRad:0,hAer:0,hRadA:0,hFil:0,hTot:0,hForm:0,otNoct:false,otFin:false,otArma:false,
  d1:0,d2:0,d3:0,d4:0,d5:0,d6:0,dietIrpf:false,
  irpfMode:'fix',irpfFix:15,retExtra:0,sit:'3',desc:0,desc3:0,asc:0,edad:0,disc:0,pensComp:0,movil:false,
  ssCC:4.70,ssFP:0.10,baseMax:5101.20,ipc:0,inc:INC,otros:[]};}
let S=defaultsS(), concepts=[];
function scaleVal(v,year){let x=v;for(let y=2027;y<=year;y++) x=r2(x*(1+(S.inc[y]||0)/100));if(year>=2027&&S.ipc>0) x=r2(x*(1+S.ipc/100));return x;}
function buildConcepts(){
  const cat=CATS[S.cat];
  concepts=cat.items.map(([id,label,def,tipo,inPaga])=>({id,label,def,tipo,inPaga:!!inPaga,on:true,ss:true,irpf:true,ov:null}));
  concepts.push({id:'antig',label:'Antigüedad (quinquenios y trienios)',def:0,tipo:'s',inPaga:true,on:true,ss:true,irpf:true,ov:null});
  if(cat.plusEsc) concepts.push({id:'pesc',label:'Plus funcional de escolta',def:312.99,tipo:'s',inPaga:false,on:true,ss:true,irpf:true,ov:null});
  concepts.push({id:'desc',label:'Ayuda por descendiente o cónyuge con discapacidad',def:150.07,tipo:'x',inPaga:false,on:false,ss:false,irpf:true,ov:null});
}
function parseIng(){const m=/^(\d{4})-(\d{2})/.exec(S.ingreso||'');return m?{y:+m[1],m:+m[2]-1}:null;}
function antigCounts(year){
  if(S.antigManual){const q=Math.max(0,S.quin|0),t=Math.max(0,S.tri|0);return {q,t,months:null,yrs:q*5+t*3};}
  const ing=parseIng(); if(!ing) return {q:0,t:0,months:null,yrs:0};
  const now=year*12+S.month, start=ing.y*12+ing.m;
  let t=0,qs=start;
  if(ing.y<1997){t=Math.max(0,Math.floor((1997*12-start)/36));qs=1997*12;}
  const q=Math.max(0,Math.floor((now-qs)/60));
  const months=now-start;
  return {q,t,months,yrs:Math.max(0,Math.floor(months/12))};
}
function antigDef(year,baseVal){
  const cat=CATS[S.cat], c=antigCounts(year);
  let a=c.q*fixed(S.cat,'quin',year)+c.t*scaleVal(cat.tri,year);
  if(S.cap){const yrs=c.yrs;const pct=yrs>=25?.6:yrs>=20?.4:yrs>=15?.25:yrs>=5?.1:0;if(pct>0) a=Math.min(a,pct*baseVal);}
  return r2(a);
}
function conceptDefault(c,year){
  if(c.id==='antig'){const b=concepts.find(x=>x.id==='base');return antigDef(year,conceptDefault(b,year));}
  const published=fixed(S.cat,c.id,year);
  if(published!=null)return year>=2027&&S.ipc>0?r2(published*(1+S.ipc/100)):published;
  return scaleVal(c.def,year);
}
function escala(x){
  const T=[[12450,.19],[20200,.24],[35200,.30],[60000,.37],[300000,.45],[Infinity,.47]];
  let prev=0,q=0;
  for(const [lim,t] of T){ if(x>prev){q+=(Math.min(x,lim)-prev)*t;} prev=lim; if(x<=lim)break; }
  return q;
}
function irpfRate(annual,ssAnnual){
  if(annual<=0) return 0;
  const gastos=2000+(S.movil?2000:0);
  const rn=Math.max(0,annual-ssAnnual-gastos);
  let red=0;
  if(rn<=14852) red=7302; else if(rn<=17673.52) red=7302-1.75*(rn-14852); else if(rn<19747.5) red=2364.34-1.14*(rn-17673.52);
  const base=Math.max(0,rn-red-(S.pensComp||0)-(S.sit==='1'&&S.desc>0?2150:0));
  const kids=[2400,2700,4000,4500];
  let min=5550;
  if(S.edad>=65)min+=1150; if(S.edad>=75)min+=1400;
  if(S.disc>=65)min+=9000; else if(S.disc>=33)min+=3000;
  if(S.sit==='2')min+=3400;
  for(let i=0;i<S.desc;i++) min+=kids[Math.min(i,3)];
  min+=Math.min(S.desc3,S.desc)*2800; min+=S.asc*1150;
  const cuota=Math.max(0,escala(base)-escala(min));
  return Math.round(cuota/annual*10000)/100;
}
// Calcular sobre céntimos y centésimas de porcentaje evita perder medio céntimo.
export function taxAmount(amount,percent){
  return Math.round(Math.round(amount*100)*Math.round(percent*100)/10000)/100;
}
export function splitIndra(jobs,limit){
  const threshold=Math.round(limit*100);
  let sum=0,total=0,regularArmed=0,extraArmed=0;
  // Redondear el acumulado, no cada turno, para conservar el total del mes.
  const parts=jobs.map(job=>{
    sum+=job.hours;
    const end=Math.round(sum*100);
    const normal=Math.min(end,threshold)-Math.min(total,threshold);
    const over=end-total-normal;
    total=end;
    if(job.armed){regularArmed+=normal;extraArmed+=over;}
    return {job,hours:over/100};
  });
  return {regular:Math.min(total,threshold)/100,extra:Math.max(0,total-threshold)/100,
    regularArmed:regularArmed/100,extraArmed:extraArmed/100,parts};
}
function calc(year,useOv,ord){
  const cat=CATS[S.cat], f=Math.min(100,Math.max(1,S.jornada||100))/100, sc=v=>scaleVal(v,year);
  const lines=[]; let pagaAmt=0,pagaSS=0,pagaIrpf=0,hourBase=0,anexo=0;
  const add=(label,amt,ss,irpf,extra)=>{ if(amt>0) lines.push(Object.assign({label,amt:r2(amt),ssAmt:ss?r2(amt):0,irpfAmt:irpf?r2(amt):0},extra||{})); };
  for(const [id,,def] of cat.items) anexo+=conceptDefault({id,def},year);
  let baseFull=0;
  for(const c of concepts){
    const a0=(useOv&&c.ov!=null)?c.ov:conceptDefault(c,year);
    if(c.id==='base') baseFull=a0;
    if(!c.on) continue;
    const amt=r2(a0*f);
    add(c.label,amt,c.ss,c.irpf,{id:c.id});
    if(c.inPaga){ pagaAmt+=amt; if(c.ss)pagaSS+=amt; if(c.irpf)pagaIrpf+=amt; hourBase+=(c.id==='peli'&&cat.hourPeli)?fixed("vig","peli",year):a0; }
  }
  const workYear=YEARS.includes(S.workYear)?S.workYear:year;
  const variable=v=>scaleVal(v,workYear);
  const armedRate=[1.11,1.15,1.20,1.24,1.30][workYear-2026];
  const hourRate=S.workRate||r2(hourBase*15/1782);
  const peli=lines.find(l=>l.id==='peli');
  const otH=Math.max(0,r2((S.hTot||0)-r2(S.computo*f)));
  const split=S.cat==='vig'&&Array.isArray(S.indraJobs)?splitIndra(S.indraJobs,r2(S.computo*f)):null;
  // Multiplicar en centésimas de hora y céntimos evita perder medio céntimo al redondear.
  const armedAmount=h=>Math.round(Math.round(h*100)*Math.round(armedRate*100)/100)/100;
  const rateMonthly=fixed('vigarma','peli',workYear);
  const monthly=split&&split.regularArmed>=r2(S.computo*f)&&!S.byHour;
  const armedOrd=split?split.regularArmed:S.hArma;
  const armedExtra=split?Math.min(otH,S.extraArmed??split.extraArmed):0;
  const hv=(h,rate,label)=>{ if(h>0) add(`${label} (${r2(h)} h × ${fmt(rate)})`,h*rate,true,true); };
  hv(S.hNoct,fixed(S.cat,'noct',workYear),'Nocturnidad');
  if(cat.vig){
    hv(S.hFin,variable(1.02),'Fin de semana y festivo');
    if(armedOrd>0&&!cat.arma){
      const amount=monthly?r2(rateMonthly*f):armedAmount(armedOrd);
      const diff=r2(amount-(peli?.amt||0));
      if(diff>0)add(`Peligrosidad · diferencia sobre el mínimo (${monthly?'mes completo':armedOrd+' h × '+fmt(armedRate)})`,diff,true,true,{armedOrd:true});
    }
  }
  hv(S.hRad,variable(0.21),'Radioscopia básica'); hv(S.hAer,variable(0.82),'Plus aeropuerto'); hv(S.hRadA,variable(1.46),'Radioscopia aeroportuaria'); hv(S.hFil,variable(0.74),'Filtro de rotación');
  if(S.respOn){
    const hRes=S.respH>0?S.respH:(S.hTot||0);
    if(S.respMode==='pct') add(`Responsable de equipo (10 % del salario base, ${r2(hRes)} h)`,(fixed(S.cat,"base",workYear)||baseFull)*0.10*Math.min(f,hRes/S.computo),true,true);
    else { const rate=[0.72,0.74,0.77,0.80,0.84][workYear-2026]; add(`Responsable de equipo (${r2(hRes)} h × ${fmt(rate)})`,hRes*rate,true,true); }
  }
  for(const [place,count,rate] of [['Ferrol',S.pFer,S.rateFer??70],['Riazor',S.pRia,S.rateRia??90]]){
    if(count>0)add(`Fútbol · ${place} (${count} × ${fmt(rate)})`,count*rate,true,true,{football:true});
  }
  let otRate=hourRate;
  if(S.otNoct) otRate+=fixed(S.cat,'noct',workYear);
  if(cat.vig&&S.otFin) otRate+=variable(1.02);
  if(!split&&cat.vig&&(S.otArma||cat.arma)) otRate+=armedRate;
  otRate=r2(otRate);
  if(S.special>0)add('Nochebuena / Nochevieja',S.special*[83.48,86.40,89.86,93.45,97.66][workYear-2026],true,true);
  if(otH>0) add(`Horas extraordinarias (${otH} h × ${fmt(otRate)})`,otH*otRate,true,true,{overtime:true});
  if(armedExtra>0)add(`Peligrosidad · extras Indra (${armedExtra} h × ${fmt(armedRate)})`,armedAmount(armedExtra),true,true,{overtime:true,armedExtra:true});
  if(S.hForm>0) add(`Formación obligatoria fuera de jornada (${S.hForm} h × ${fmt(hourRate)})`,S.hForm*hourRate,true,true);
  // Los servicios externos ya son horas extra. No entran en el umbral ordinario.
  const mileage=(km,meta={})=>{
    if(!km)return;
    const rate=S.kmRate||KM[year-2026],amt=r2(km*rate);
    const subject=Math.max(0,r2(amt-r2(km*(S.kmExempt||0))));
    add(`Locomoción (${r2(km)} km × ${fmt(rate)})`,amt,true,true,{...meta,ssAmt:subject,irpfAmt:subject});
  };
  mileage(S.d6);
  DIETS.forEach(([label,...rates],i)=>{
    const count=S['d'+(i+1)],rate=rates[workYear-2026]??rates[year-2026];
    if(count>0)add(`Dieta · ${label} (${count} × ${fmt(rate)})`,count*rate,!S.dietExempt,!S.dietExempt);
  });
  const outside=S.outside||[];
  for(const g of outside){
    const meta={site:g.name};
    const hourly=(h,rate,label)=>add(`${label} (${r2(h)} h × ${fmt(rate)})`,h*rate,true,true,{...meta,overtime:label==='Horas extra'});
    hourly(g.hours,otRate,'Horas extra');
    if(split&&g.armedHours>0){
      const hours=r2(Math.min(g.hours,g.armedHours));
      add(`Peligrosidad · extras externas (${hours} h × ${fmt(armedRate)})`,armedAmount(hours),true,true,{...meta,overtime:true,armedExtra:true});
    }
    hourly(g.night,fixed(S.cat,'noct',workYear),'Nocturnidad');
    if(cat.vig)hourly(g.fin,variable(1.02),'Fin de semana y festivo');
    add('Plus de servicio',g.plus,true,true,meta);
    mileage(g.km,meta);
  }
  const outsideHours=outside.reduce((n,g)=>n+g.hours,0);
  const deds=[];
  for(const c of S.otros){
    let a=+c.amt||0; if(a<=0) continue;
    const nm=c.name||(c.type==='ded'?'Descuento':'Plus');
    if(c.type==='ded'){ deds.push({label:nm,amt:r2(a)}); continue; }
    let suf='';
    if(c.mode==='hora'){ const h=+c.hours||0; suf=` (${h} h × ${fmt(a)})`; a=a*h; }
    else if(c.mode==='pct'){ suf=` (${String(c.amt).replace('.',',')} % del salario base)`; a=a/100*baseFull*f; }
    add(nm+suf,a,c.ss,c.irpf);
  }
  const nPro=Object.values(PK).filter(k=>S[k]==='pro').length;
  if(nPro>0&&pagaAmt>0) lines.push({label:`Prorrata de pagas extra (${nPro} paga${nPro>1?'s':''} ÷ 12)`,amt:r2(nPro*pagaAmt/12),ssAmt:r2(nPro*pagaSS/12),irpfAmt:r2(nPro*pagaIrpf/12),paga:true});
  if(!ord&&(S.month in PK)&&S[PK[S.month]]==='int'&&pagaAmt>0) lines.push({label:`Paga extra de ${PAGAS[S.month]}`,amt:r2(pagaAmt),ssAmt:0,irpfAmt:r2(pagaIrpf),paga:true,separatePay:true});
  const ssBase=lines.reduce((s,l)=>s+l.ssAmt,0)+(3-nPro)*pagaSS/12;
  const overtime=lines.reduce((n,l)=>n+(l.overtime?l.ssAmt:0),0);
  const common=Math.min(ssBase-overtime,S.baseMax);
  const ssCap=Math.min(ssBase,S.baseMax);
  const des=S.contrato==='ind'?1.55:1.60, mei=MEI[year];
  const ssLines=[
    {label:`Contingencias comunes (${S.ssCC.toFixed(2).replace('.',',')} %)`,amt:r2(common*S.ssCC/100)},
    {label:`Desempleo (${des.toFixed(2).replace('.',',')} %)`,amt:r2(ssCap*des/100)},
    {label:`Formación profesional (${S.ssFP.toFixed(2).replace('.',',')} %)`,amt:r2(ssCap*S.ssFP/100)},
    {label:`MEI (${mei.toFixed(2).replace('.',',')} %)`,amt:r2(common*mei/100)}];
  if(overtime)ssLines.push({label:'Cotización adicional por horas extra (4,70 %)',amt:r2(overtime*0.047)});
  const ssTot=ssLines.reduce((s,l)=>s+l.amt,0);
  const meiE={2026:0.75,2027:0.83,2028:0.92,2029:1.00,2030:1.00}[year], desE=S.contrato==='ind'?5.50:6.70;
  const empLines=[
    {label:'Contingencias comunes (23,60 %)',amt:r2(common*23.60/100)},
    {label:`Desempleo (${desE.toFixed(2).replace('.',',')} %)`,amt:r2(ssCap*desE/100)},
    {label:'FOGASA (0,20 %)',amt:r2(ssCap*0.20/100)},
    {label:'Formación profesional (0,60 %)',amt:r2(ssCap*0.60/100)},
    {label:`MEI (${meiE.toFixed(2).replace('.',',')} %)`,amt:r2(common*meiE/100)},
    {label:`Accidentes de trabajo y enf. profesional (${String(S.atep.toFixed(2)).replace('.',',')} %)`,amt:r2(ssCap*S.atep/100)}];
  if(overtime)empLines.push({label:'Cotización adicional por horas extra',amt:r2(overtime*0.236)});
  const empTot=r2(empLines.reduce((s,l)=>s+l.amt,0));
  const irpfMonth=lines.reduce((s,l)=>s+l.irpfAmt,0);
  const annual=12*lines.filter(l=>!l.paga).reduce((s,l)=>s+l.irpfAmt,0)+3*pagaIrpf;
  const tipo=Math.round(((S.irpfMode==='auto'?irpfRate(annual,12*ssTot):S.irpfFix)+(+S.retExtra||0))*100)/100;
  const irpf=taxAmount(irpfMonth,tipo);
  const dev=lines.reduce((s,l)=>s+l.amt,0);
  const dedOther=deds.reduce((s,l)=>s+l.amt,0);
  const ded=ssTot+irpf+dedOther;
  return {split,armedRate,rateMonthly,monthly,empLines,empTot,cost:r2(lines.reduce((s,l)=>s+l.amt,0)+empTot),lines,ssLines,ssTot:r2(ssTot),irpf,tipo,deds,dev:r2(dev),ded:r2(ded),liq:r2(dev-ded),ssBase:r2(ssCap),irpfMonth:r2(irpfMonth),annual:r2(annual),hourRate,otRate,pagaAmt:r2(pagaAmt),anexo:r2(anexo),base:sc(CATS[S.cat].items[0][2]),otH:r2(otH+outsideHours)};
}
// API: P = configuración fija, inp = datos del mes (horas…). month: 0..11
export function payroll(P,year,month,inp){
  S=Object.assign(defaultsS(),P,inp,{year,month,otros:[...(P.otros||[]),...(inp.otros||[])]});
  buildConcepts(); const d=concepts.find(c=>c.id==='desc'); if(d) d.on=!!S.descOn;
  const f=Math.min(100,Math.max(1,S.jornada||100))/100;
  return Object.assign(calc(year,true,false),{ordH:r2(S.computo*f),antig:antigCounts(year)});
}


export function tablaConvenio(catId){
  const c=CATS[catId];
  const rows=c.items.map(([id,label])=>[label,YEARS.map(y=>fixed(catId,id,y))]);
  for(const [label,start] of [['Trienio',c.tri],['Quinquenio',c.quin],['Hora nocturna (plus)',c.noct]]){
    if(start===c.noct||start===c.quin){rows.push([label,FIXED[catId][start===c.noct?"noct":"quin"]]);continue;}
    let x=start;
    rows.push([label,YEARS.map(y=>y===2026?x:(x=r2(x*(1+INC[y]/100))))]);
  }
  return rows;
}
