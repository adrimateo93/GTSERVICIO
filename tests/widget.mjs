import {widgetSource} from '../GT/widget.js';
import assert from 'node:assert/strict';
const source=widgetSource({},'7dias');
const layout=Function(source.slice(0,source.indexOf('const result='))+';return layout')();
const days={
  '2026-12-31':{c:'N',t:'23:00–07:00'},
  '2027-01-01':{c:'L',e:['13:00–15:00','17:00–19:00']},
  '2027-01-02':{c:'T',t:'15:00–23:00'}
};
const view=(hour,mode='7dias')=>layout(days,new Date(2027,0,1,hour),mode);
for(const mode of ['7dias','semana','mes']){
  const {ops,refresh,status,nextText}=view(3,mode);
  assert.ok(ops.every(o=>!o.text||!String(o.text).includes(" ")));
  assert.equal(refresh.getHours(),7);
  assert.match(status,/N hasta 07:00/);
  assert.match(nextText,/EXT · 13:00/);
  assert.ok(ops.every(o=>o.x>=0&&o.x+o.w<=350&&o.y>=0&&o.y+o.h<=(mode==='mes'?354:164)));
}
assert.match(view(7).status,/Libre/);
assert.match(view(15).nextText,/17:00/);
assert.match(view(19).nextText,/2 ene/);
assert.match(view(19).heading,/1 ene – 7 ene/);
assert.match(view(19,'semana').heading,/28 dic – 3 ene/);
console.log('Widget OK');
const palette={N12:{bg:'#123456',ink:'#ffffff'}};
for(const mode of ['semana','7dias','mes']){
  const {ops}=layout({'2027-01-01':{c:'N12',e:['09:00–11:00']}},new Date(2027,0,1,7),mode,palette);
  assert.ok(ops.some(op=>op.text==='N12'&&op.color===palette.N12.ink));
  assert.ok(ops.some(op=>op.r===7&&op.color===palette.N12.bg));
  assert.ok(ops.some(op=>op.r===3&&op.color==='#56dfbe'));
}

// El mediano debe funcionar sin rasterizar texto ni usar DrawContext.
const args={};
const {runWidget,widgetLink}=Function('config','args','ListWidget','Color','Size','Font','Script',
  source.slice(0,source.indexOf('const result='))+';return {runWidget,widgetLink}')(
  {runsInWidget:true,widgetFamily:'medium'},args,
  class Stack {
    addStack(){return new Stack()}
    addText(){return {}}
    setPadding(){} addSpacer(){} layoutVertically(){} centerAlignContent(){}
  },class {},class {},{boldSystemFont(){}},{setWidget(){}});
const medium=runWidget(days,'mes',palette,'',false);
assert.ok(medium.medium&&!medium.week);
assert.equal(new URL(medium.widget.url).hash,'#widget');
const link=new URL(widgetLink(days,new Date(2026,11,31),true));
assert.equal(link.search,'');
const week=JSON.parse(decodeURIComponent(link.hash.slice(8)));
assert.equal(week.length,7);
assert.equal(week[1][0],'2027-01-01');
assert.equal(week[1][4],'17:00–19:00');
for(let year=2026;year<=2030;year++){
  for(let m=0;m<12;m++){
    const f=layout(days,new Date(year,m,1),'mes',palette,true);
    const count=new Date(year,m+1,0).getDate();
    assert.equal(f.h,164);
    assert.equal(f.cells.length,count);
    assert.equal(f.rows,Math.ceil((count+f.offset)/7));
    assert.deepEqual(f.cells.map(c=>c.number),Array.from({length:count},(_,i)=>i+1));
    assert.ok(f.ops.every(o=>o.x>=0&&o.x+o.w<=350&&o.y>=0&&o.y+o.h<=164));
  }
}
assert.equal(layout({},new Date(2026,7,1),'mes',{},true).rows,6);
assert.ok(runWidget(days,'7dias',palette,'',false).week);
console.log('60 meses y semana OK');
args.widgetParameter='mensual';
assert.equal(runWidget(days,'semana',palette,'',false).week,false);
args.widgetParameter='semanal';
assert.equal(runWidget(days,'mes',palette,'',false).week,true);
assert.equal(widgetLink(days,new Date(),'shortcut'),'shortcuts://run-shortcut?name=Gestion%20Indra');
for(const mode of ['semana','mes']){
  const labels=[];
  const script=widgetSource(days,mode,palette,'image',false,true);
  const draw=Function('config','args','ListWidget','Color','Size','Font','Script','DrawContext','Rect','Path','Date',
    script.slice(0,script.indexOf('const result='))+';return runWidget')(
    {runsInWidget:true,widgetFamily:'medium'},{},class {setPadding(){}},class {},class {},{boldSystemFont(){}},{setWidget(){}},
    class {setTextAlignedCenter(){} setFillColor(){} fillRect(){} addPath(){} fillPath(){} setFont(){} setTextColor(){} drawTextInRect(t){labels.push(t)} getImage(){return true}},
    class {},class {addRoundedRect(){}},class extends Date {constructor(...a){super(...(a.length?a:[2027,0,1,12]))}});
  const result=draw(days,mode,palette,'image',false,true);
  assert.ok(result.widget.backgroundImage&&labels.includes('T'));
}
