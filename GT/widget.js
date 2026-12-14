// La misma composición se dibuja en el navegador y en Scriptable.
function layout(days,now,choice,badges={},compact=false){
  const week=choice!=='mes',rolling=choice==='7dias';
  const months=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  const date=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  const y=now.getFullYear(),m=now.getMonth(),today=date(now);
  const first=new Date(y,m,week?now.getDate():1,12);
  const offset=rolling?0:(first.getDay()+6)%7;
  const n=new Date(y,m+1,0).getDate(),rows=week?1:Math.ceil((n+offset)/7);
  const h=week||compact?164:354,ops=[],cells=[];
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
  box(0,0,350,compact?25:31,'#162e50');
  label(35,6,54,'INDRA',13,'#99c5ff');
  const heading=week?(rolling?'7 días · ':'')+short(at(0))+' – '+short(at(6)):months[m]+' '+y;
  label(90,6,252,heading,14,'#f4f8ff');
  const headerEnd=ops.length;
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
    cells.push({number:d.getDate(),weekday:['D','L','M','X','J','V','S'][d.getDay()],active,code,
      external:!!v.e,bg:v.c?badge.bg||'#64748b':'#172235',ink:badge.ink||'#ffffff'});
    if(v.c)box(x+4,top,36,height,badge.bg||'#64748b',7);
    const size=Math.max(7,Math.min(week?13:11,Math.floor(43/code.length)));
    label(x+4,top+(height-size-4)/2,36,code,size,badge.ink||'#ffffff');
    if(v.e)box(x+34,t+4,6,6,'#56dfbe',3);
  }
  if(compact&&!week){
    ops.length=headerEnd;
    const step=Math.floor(123/rows);
    for(let i=0;i<7;i++)label(9+i*48,26,44,'LMXJVSD'[i],10,i>4?'#ffbf7e':'#acbdd8');
    cells.forEach((v,i)=>{
      const pos=offset+i,x=9+(pos%7)*48,t=39+Math.floor(pos/7)*step;
      if(v.external)box(x,t,44,step-2,'#56dfbe',5);
      box(x+1,t+1,42,step-4,v.active?'#2455b5':'#172235',5);
      label(x+1,t+(step-17)/2,17,v.number,11,'#ffffff');
      box(x+18,t+2,24,step-6,v.bg,4);
      const size=v.code.length>2?10:11;
      label(x+18,t+(step-size-6)/2,24,v.code,size,v.ink);
    });
  }else{
    label(6,h-50,338,status,13,'#8de6d4');
    label(6,h-28,338,nextText,13,'#f4f8ff');
  }
  const midnight=new Date(y,m,now.getDate()+1,0,1);
  const refresh=new Date(Math.min(+midnight,current?+current.end:Infinity,next?+next.start:Infinity));
  return {h,ops,refresh,cells,status,nextText,heading,month:!week,offset,rows};
}
function widgetLink(days,now,includeWeek){
  const base='https://adrimateo93.github.io/GTSERVICIO/GT/index.html#widget';
  if(!includeWeek)return base;
  const rows=[];
  for(let i=0;i<7;i++){
    const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()+i,12);
    const key=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
    const v=days[key]||{};
    rows.push([key,v.c||'',v.t||'',...(v.e||[])]);
  }
  return base+'='+encodeURIComponent(JSON.stringify(rows));
}
function mediumWidget(widget,frame,png){
  const color=hex=>new Color(hex);
  function text(parent,value,size,ink){
    const t=parent.addText(String(value));
    t.font=Font.boldSystemFont(size);
    t.textColor=color(ink);
    t.lineLimit=1;
    t.minimumScaleFactor=0.72;
    return t;
  }
  function centered(parent,value,size,ink){
    const row=parent.addStack();
    row.addSpacer();text(row,value,size,ink);row.addSpacer();
  }
  widget.backgroundColor=color('#0c182b');
  if(frame.month){
    // Siete columnas incluso en los meses de seis semanas.
    widget.setPadding(7,12,8,12);
    const head=widget.addStack();
    head.centerAlignContent();
    if(png){
      const icon=head.addImage(Image.fromData(Data.fromBase64String(png)));
      icon.imageSize=new Size(16,16);
      icon.cornerRadius=4;
      head.addSpacer(4);
    }
    text(head,'INDRA',11,'#99c5ff');
    head.addSpacer();
    text(head,frame.heading,13,'#f4f8ff');
    const height=frame.rows===6?16:frame.rows===5?19:22;
    for(let r=-1;r<frame.rows;r++){
      widget.addSpacer();
      const line=widget.addStack();
      for(let j=0;j<7;j++){
        if(j)line.addSpacer();
        const cell=line.addStack();
        cell.size=new Size(38,r<0?12:height);
        cell.centerAlignContent();
        if(r<0){
          cell.addSpacer();
          text(cell,'LMXJVSD'[j],10,j>4?'#ffbf7e':'#acbdd8');
          cell.addSpacer();
          continue;
        }
        const v=frame.cells[r*7+j-frame.offset];
        if(!v){cell.addSpacer();continue;}
        cell.backgroundColor=color(v.active?'#2455b5':'#172235');
        cell.cornerRadius=5;
        if(v.external){cell.borderWidth=1;cell.borderColor=color('#56dfbe');}
        cell.addSpacer();
        text(cell,v.number,10,'#ffffff');
        cell.addSpacer();
        const tag=cell.addStack();
        tag.size=new Size(21,height-2);
        tag.centerAlignContent();
        tag.backgroundColor=color(v.bg);
        tag.cornerRadius=4;
        tag.addSpacer();
        text(tag,v.code,v.code.length>2?9:11,v.ink);
        tag.addSpacer();
        cell.addSpacer(1);
      }
    }
    return;
  }
  widget.setPadding(9,12,9,12);
  const title=widget.addStack();
  title.centerAlignContent();
  if(png){
    const logo=title.addImage(Image.fromData(Data.fromBase64String(png)));
    logo.imageSize=new Size(19,19);
    logo.cornerRadius=5;
    title.addSpacer(5);
  }
  text(title,'INDRA',12,'#99c5ff');
  title.addSpacer();
  text(title,frame.heading,13,'#f4f8ff');
  widget.addSpacer();
  const strip=widget.addStack();
  frame.cells.forEach((v,i)=>{
    if(i)strip.addSpacer();
    const tile=strip.addStack();
    tile.layoutVertically();
    tile.size=new Size(35,63);
    tile.setPadding(3,2,3,2);
    tile.cornerRadius=9;
    tile.backgroundColor=color(v.active?'#233961':'#172235');
    if(v.active){tile.borderWidth=1;tile.borderColor=color('#8db4ff');}
    centered(tile,v.weekday+(v.external?' •':''),10,v.external?'#56dfbe':'#c6d6ee');
    tile.addSpacer();
    centered(tile,v.number,15,v.active?'#98bcff':'#edf2fa');
    tile.addSpacer();
    const badge=tile.addStack();
    badge.size=new Size(31,19);
    badge.centerAlignContent();
    badge.cornerRadius=6;
    badge.backgroundColor=color(v.bg);
    badge.addSpacer();text(badge,v.code,12,v.ink);badge.addSpacer();
  });
  widget.addSpacer();
  centered(widget,frame.status,12,'#8de6d4');
  centered(widget,frame.nextText,13,'#f4f8ff');
}
function runWidget(days,mode,badges,png,includeWeek,previewMedium){
  const now=new Date();
  const param=String(args.widgetParameter||mode).trim().toLowerCase().replace(/í/g,'i').replace(/ /g,'');
  const choice=['semana','7dias','mes'].includes(param)?param:mode;
  const week=choice!=='mes';
  const medium=week||(config.runsInWidget?config.widgetFamily==='medium':!!previewMedium);
  const frame=layout(days,now,choice,badges,medium&&!week);
  const widget=new ListWidget();
  if(medium)mediumWidget(widget,frame,png);
  else{
    const ctx=new DrawContext();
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
    widget.setPadding(0,0,0,0);
    widget.backgroundImage=ctx.getImage();
  }
  widget.refreshAfterDate=frame.refresh;
  widget.url=widgetLink(days,now,includeWeek);
  Script.setWidget(widget);
  return {week,medium,widget};
}
export function widgetSource(days,mode,badges={},png='',includeWeek=false,previewMedium=false){
  return '// Gestión Indra · copia personal de turnos\n'+layout.toString()+'\n'+widgetLink.toString()+'\n'+mediumWidget.toString()+'\n'+runWidget.toString()+
    '\nconst result=runWidget('+JSON.stringify(days)+','+JSON.stringify(mode)+','+JSON.stringify(badges)+','+JSON.stringify(png)+','+JSON.stringify(includeWeek)+','+JSON.stringify(previewMedium)+');\n'+
    'if(!config.runsInWidget){if(result.medium)await result.widget.presentMedium();else await result.widget.presentLarge();}\nScript.complete();';
}
export function drawPreview(canvas,days,mode,badges,logo,compact=false){
  const frame=layout(days,new Date(),mode,badges,compact);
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
  if(logo)ctx.drawImage(logo,11,3,compact?19:23,compact?19:23);
}
