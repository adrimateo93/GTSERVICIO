// La misma composición se dibuja en el navegador y en Scriptable.
function layout(days,now,week){
  const months=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  const date=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  const y=now.getFullYear(),m=now.getMonth(),today=date(now);
  const first=new Date(y,m,week?now.getDate():1,12);
  const offset=(first.getDay()+6)%7;
  const n=new Date(y,m+1,0).getDate(),rows=week?1:Math.ceil((n+offset)/7);
  const h=week?164:354,ops=[];
  const box=(x,y,w,h,color)=>ops.push({x,y,w,h,color});
  const label=(x,y,w,text,size,color)=>ops.push({x,y,w,h:size+4,text:String(text),size,color});
  const colors={M:'#ffca61',T:'#78baff',N:'#c4a4ff',N12:'#c4a4ff',D12:'#ffca61',V:'#52dfb6',L:'#a3b2ca'};
  const at=i=>new Date(y,m,first.getDate()-offset+i,12);
  const short=d=>d.getDate()+' '+months[d.getMonth()].slice(0,3).toLowerCase();
  box(0,0,350,h,'#101c33');
  label(12,13,57,'INDRA',13,'#94b9ff');
  label(79,11,259,week?short(at(0))+' – '+short(at(6)):months[m]+' '+y,16,'#f4f8ff');
  const dy=week?63:Math.floor(263/rows);
  for(let i=0;i<7;i++)label(9+i*48,39,44,['L','M','X','J','V','S','D'][i],12,i>4?'#ffbf7e':'#acbdd8');
  for(let i=0;i<rows*7;i++){
    const d=at(i);
    if(!week&&d.getMonth()!==m)continue;
    const k=date(d),v=days[k]||{},x=9+(i%7)*48,t=59+Math.floor(i/7)*dy;
    const active=k===today,code=v.c||'–';
    box(x,t,44,dy-4,active?'#2955a4':'#1b2c47');
    label(x,t+(week?6:1),44,d.getDate(),week?16:13,'#f4f8ff');
    label(x,t+(week?30:Math.floor(dy/2)-3),44,code.slice(0,5),code.length>3?11:week?16:13,colors[code]||'#98c6ff');
    if(v.e)box(x+7,t+dy-7,30,3,'#40e2bf');
  }
  const current=days[today]||{};
  label(6,h-27,338,current.e?'Hoy · '+current.e:current.t?'Hoy · '+current.t:'Línea verde · Otros servicios',12,'#8de6d4');
  return {h,ops};
}
function runWidget(days,mode){
  const now=new Date();
  const choice=String(args.widgetParameter||mode).trim().toLowerCase();
  const week=choice==='semana'||(choice!=='mes'&&config.widgetFamily!=='large');
  const frame=layout(days,now,week),ctx=new DrawContext();
  ctx.size=new Size(350,frame.h);
  ctx.respectScreenScale=true;
  ctx.opaque=true;
  ctx.setTextAlignedCenter();
  for(const op of frame.ops){
    const rect=new Rect(op.x,op.y,op.w,op.h);
    if(op.text==null){ctx.setFillColor(new Color(op.color));ctx.fillRect(rect);}
    else{
      ctx.setFont(Font.boldSystemFont(op.size));
      ctx.setTextColor(new Color(op.color));
      ctx.drawTextInRect(op.text,rect);
    }
  }
  const widget=new ListWidget();
  widget.setPadding(0,0,0,0);
  widget.backgroundImage=ctx.getImage();
  widget.refreshAfterDate=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1,0,2);
  widget.url='https://adrimateo93.github.io/GTSERVICIO/GT/';
  Script.setWidget(widget);
  return {week,widget};
}
export function widgetSource(days,mode){
  return '// Gestión Indra · copia personal de turnos\n'+layout.toString()+'\n'+runWidget.toString()+
    '\nconst result=runWidget('+JSON.stringify(days)+','+JSON.stringify(mode)+');\n'+
    'if(!config.runsInWidget){if(result.week)await result.widget.presentMedium();else await result.widget.presentLarge();}\nScript.complete();';
}
export function drawPreview(canvas,days,mode){
  const frame=layout(days,new Date(),mode==='semana');
  canvas.width=700;canvas.height=2*frame.h;
  const ctx=canvas.getContext('2d');
  ctx.scale(2,2);
  ctx.textAlign='center';ctx.textBaseline='middle';
  for(const op of frame.ops){
    ctx.fillStyle=op.color;
    if(op.text==null)ctx.fillRect(op.x,op.y,op.w,op.h);
    else{
      ctx.font='bold '+op.size+'px system-ui';
      ctx.fillText(op.text,op.x+op.w/2,op.y+op.h/2,op.w);
    }
  }
}
