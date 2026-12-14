// La misma composición se dibuja en el navegador y en Scriptable.
function layout(days,now,choice,badges={}){
  const week=choice!=='mes',rolling=choice==='7dias';
  const months=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  const date=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  const y=now.getFullYear(),m=now.getMonth(),today=date(now);
  const first=new Date(y,m,week?now.getDate():1,12);
  const offset=rolling?0:(first.getDay()+6)%7;
  const n=new Date(y,m+1,0).getDate(),rows=week?1:Math.ceil((n+offset)/7);
  const h=week?164:354,ops=[];
  const box=(x,y,w,h,color,r=0)=>ops.push({x,y,w,h,color,r});
  const label=(x,y,w,text,size,color)=>ops.push({x,y,w,h:size+4,text:String(text),size,color});
  const at=i=>new Date(y,m,first.getDate()-offset+i,12);
  const short=d=>d.getDate()+' '+months[d.getMonth()].slice(0,3).toLowerCase();
  // Los tramos se ordenan por hora local, incluidos los que terminan al día siguiente.
  const shifts=[];
  for(const k of Object.keys(days)){
    const v=days[k];
    for(const time of [v.t,...(v.e||[])]){
      if(!time)continue;
      const [a,b]=time.split('–'),start=new Date(k+'T'+a+':00'),end=new Date(k+'T'+b+':00');
      if(end<=start)end.setDate(end.getDate()+1);
      if(end>now)shifts.push({start,end,k,time,code:time===v.t?v.c:'EXT',until:b});
    }
  }
  shifts.sort((a,b)=>a.start-b.start);
  const current=shifts.find(s=>s.start<=now),next=shifts.find(s=>s.start>now);
  const names={M:'Mañana',T:'Tarde',N:'Noche',D12:'Día · 12 h',N12:'Noche · 12 h',L:'Libre',V:'Vacaciones',EXT:'Otro servicio'};
  const v=days[today]||{},status=current?'En turno · '+current.code+' hasta '+current.until:
    v.c?'Hoy · '+(names[v.c]||v.c):'Hoy · Sin datos';
  const nextText=next?(next.k===today?'Entras hoy':'Entrada · '+short(next.start))+' · '+next.code+' · '+next.time:'Sin próximas entradas en la copia';
  box(0,0,350,h,'#0c182b');
  box(0,0,350,31,'#162e50');
  label(35,6,54,'INDRA',13,'#99c5ff');
  label(90,6,252,week?(rolling?'7 días · ':'')+short(at(0))+' – '+short(at(6)):months[m]+' '+y,14,'#f4f8ff');
  const dy=week?58:Math.floor(248/rows);
  for(let i=0;i<7;i++){
    const index=(at(i).getDay()+6)%7;
    label(9+i*48,34,44,['L','M','X','J','V','S','D'][index],11,index>4?'#ffbf7e':'#acbdd8');
  }
  for(let i=0;i<rows*7;i++){
    const d=at(i);
    if(!week&&d.getMonth()!==m)continue;
    const k=date(d),v=days[k]||{},x=9+(i%7)*48,t=51+Math.floor(i/7)*dy;
    const active=k===today,code=v.c||'–';
    const radius=week?12:9;
    if(active)box(x,t,44,dy-4,'#8db4ff',radius);
    box(x+1,t+1,42,dy-6,active?'#233961':'#172235',radius-1);
    label(x,t+(week?4:1),44,d.getDate(),week?16:12,active?'#98bcff':'#edf2fa');
    const top=t+(week?26:Math.floor(dy/2)-3),height=week?22:17;
    const badge=badges[code]||{};
    if(v.c)box(x+4,top,36,height,badge.bg||'#64748b',7);
    const size=Math.max(7,Math.min(week?13:11,Math.floor(43/code.length)));
    label(x+4,top+(height-size-4)/2,36,code,size,badge.ink||'#ffffff');
    if(v.e)box(x+34,t+4,6,6,'#56dfbe',3);
  }
  label(6,h-50,338,status,13,'#8de6d4');
  label(6,h-28,338,nextText,13,'#f4f8ff');
  const midnight=new Date(y,m,now.getDate()+1,0,1);
  const refresh=new Date(Math.min(+midnight,current?+current.end:Infinity,next?+next.start:Infinity));
  return {h,ops,refresh};
}
function runWidget(days,mode,badges,png){
  const now=new Date();
  const param=String(args.widgetParameter||mode).trim().toLowerCase().replace(/í/g,'i').replace(/ /g,'');
  const choice=['semana','7dias','mes'].includes(param)?param:mode;
  const week=choice!=='mes';
  const frame=layout(days,now,choice,badges),ctx=new DrawContext();
  ctx.size=new Size(350,frame.h);
  ctx.respectScreenScale=true;
  ctx.opaque=true;
  ctx.setTextAlignedCenter();
  for(const op of frame.ops){
    const rect=new Rect(op.x,op.y,op.w,op.h);
    if(op.text==null){
      ctx.setFillColor(new Color(op.color));
      if(op.r){
        const path=new Path();
        path.addRoundedRect(rect,op.r,op.r);
        ctx.addPath(path);
        ctx.fillPath();
      }else ctx.fillRect(rect);
    }
    else{
      ctx.setFont(Font.boldSystemFont(op.size));
      ctx.setTextColor(new Color(op.color));
      ctx.drawTextInRect(op.text,rect);
    }
  }
  if(png)ctx.drawImageInRect(Image.fromData(Data.fromBase64String(png)),new Rect(11,4,23,23));
  const widget=new ListWidget();
  widget.setPadding(0,0,0,0);
  widget.backgroundImage=ctx.getImage();
  widget.refreshAfterDate=frame.refresh;
  widget.url='https://adrimateo93.github.io/GTSERVICIO/GT/';
  Script.setWidget(widget);
  return {week,widget};
}
export function widgetSource(days,mode,badges={},png=''){
  return '// Gestión Indra · copia personal de turnos\n'+layout.toString()+'\n'+runWidget.toString()+
    '\nconst result=runWidget('+JSON.stringify(days)+','+JSON.stringify(mode)+','+JSON.stringify(badges)+','+JSON.stringify(png)+');\n'+
    'if(!config.runsInWidget){if(result.week)await result.widget.presentMedium();else await result.widget.presentLarge();}\nScript.complete();';
}
export function drawPreview(canvas,days,mode,badges,logo){
  const frame=layout(days,new Date(),mode,badges);
  canvas.width=700;canvas.height=2*frame.h;
  const ctx=canvas.getContext('2d');
  ctx.scale(2,2);
  ctx.textAlign='center';ctx.textBaseline='middle';
  for(const op of frame.ops){
    ctx.fillStyle=op.color;
    if(op.text==null){
      ctx.beginPath();
      ctx.roundRect(op.x,op.y,op.w,op.h,op.r);
      ctx.fill();
    }
    else{
      ctx.font='bold '+op.size+'px system-ui';
      ctx.fillText(op.text,op.x+op.w/2,op.y+op.h/2,op.w);
    }
  }
  if(logo)ctx.drawImage(logo,11,4,23,23);
}
