"""Recorridos de interfaz con datos ficticios y sin servicios externos."""
import csv
import io
import json
from urllib.parse import quote
from urllib.parse import unquote
from zipfile import ZipFile


def check_journeys(browser, root, url):
    p = browser.new_page(viewport=dict(width=393,height=852), timezone_id='Europe/Madrid',
                         service_workers='block', is_mobile=True, has_touch=True)
    errors = []
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.set_default_timeout(6000)
    p.clock.set_fixed_time('2026-12-14T09:00:00Z')
    p.route('**/app.js*',lambda r:r.fulfill(content_type='text/javascript',
        body=(root/'app.js').read_text()+
        '\nwindow.flow={S,checkReminders,orderTeam,exportCSV,exportXLSX,shareMonth,footballEditor,payCalc,messageSheet,widgetSetup,selectProfile,closeSheet,render};'))
    p.route('https://**',lambda route:route.abort())
    p.goto(url)
    p.wait_for_selector('[data-a=start-pdf]')
    click,js=p.click,p.evaluate
    js("""()=>{
      const s=flow.S;
      s.workers=['Luna Soto','Leo Paz','Noa Rey'].map((name,i)=>({name,id:'w'+i,service:s.service,color:'#4080f0'}));
      s.workers[2].excludedMonths=['2026-12'];
      s.me='w0';s.pay.venc=true;
      s.plan={'2026-11':{w0:['T'],w1:['N'],w2:['D12']},
              '2026-12':{w0:['M','V',...Array(11).fill('L'),'N'],w1:['D12'],w2:['M']}};
      s.edits=[{ts:10,changes:[{wid:'w0',date:'2026-12-02',from:'T',to:'V'},
          {wid:'w2',date:'2026-12-01',from:'T',to:'M'}]}];
      s.external=[{id:'ext',owner:'w0',name:'Evento',kind:'work',date:'2026-12-15',start:'17:00',end:'19:00'}];
      localStorage.gs_v1=JSON.stringify(s);
    }""")
    p.reload()
    p.wait_for_selector('.personal-month')
    js("()=>{window.confirm=()=>true;window.alert=t=>window.warning=t;window.open=u=>window.link=u}")
    # Barras de navegación en móvil, apaisado y escritorio.
    for width,height in [(320,568),(375,667),(393,852),(430,932),(844,390),(768,1024),(1280,800)]:
        p.set_viewport_size(dict(width=width,height=height))
        for tab in ['cuadrante','nomina','tareas','ajustes','inicio']:
            js("t=>document.querySelector('#tabs [data-t='+t+']').click()",tab)
            bounds=js("""()=>{const r=document.querySelector('#tabs').getBoundingClientRect();
              return [innerWidth,innerHeight,r.bottom,r.height,document.documentElement.scrollWidth]}""")
            assert bounds[4]<=bounds[0]+1, (tab,bounds)
            if width<768:
                assert bounds[3]>0 and abs(bounds[2]-bounds[1])<2,(tab,bounds)
    p.set_viewport_size(dict(width=393,height=852))
    click('[data-t=cuadrante]')
    js('flow.orderTeam()')
    p.select_option('[data-position="0"]','2')
    click('#order-save')
    assert js("JSON.parse(localStorage.gs_v1).workers.map(w=>w.id)")==['w1','w2','w0']
    assert js("flow.S.me==='w0' && flow.S.plan['2026-11'].w0[0]==='T' && flow.S.plan['2026-12'].w0[0]==='M'")
    def download(action):
        with p.expect_download() as d:
            action()
        return d.value.path().read_bytes()
    data=download(lambda:js('flow.exportXLSX()'))
    with ZipFile(io.BytesIO(data)) as book:
        assert book.testzip() is None
    sheets=js("""bytes=>{const wb=XLSX.read(new Uint8Array(bytes),{type:'array'});
       return Object.fromEntries(wb.SheetNames.map(k=>[k,XLSX.utils.sheet_to_json(wb.Sheets[k],{header:1})]))}""",list(data))
    assert [r[0] for r in sheets['Diciembre'][1:]]==['Leo Paz','Luna Soto']
    assert [r[-1] for r in sheets['Resumen anual'][1:]]==[20,12,24]
    assert sheets['Diciembre'][2][-3]==16
    js("flow.footballEditor('2026-12')")
    for key,value in [('pFer','2'),('rateFer','72.50'),('pRia','1')]:
        p.fill('#games [name='+key+']',value)
    assert '235,00' in p.inner_text('#game-total')
    click('#games button')
    assert js("""()=>{const x=flow.payCalc(2027,1);
        return [x.i.tot,x.i.ext,x.R.lines.filter(l=>l.football).map(l=>l.amt)]}""")==[16,2,[145,90]]
    assert js("flow.payCalc(2026,12).R.lines.every(l=>!l.football)")
    js('flow.messageSheet()')
    draft=p.input_value('#wa-text')
    assert 'Luna Soto' in draft and 'Noa Rey' not in draft and 'vacaciones' not in draft.lower()
    p.fill('#wa-text','Cambio & relevo + mañana')
    click('#wa-open')
    assert unquote(js('window.link')).endswith('Cambio & relevo + mañana')
    js('window.confirm=()=>false')
    click('#planner-return')
    assert p.input_value('#wa-text')=='Cambio & relevo + mañana'
    js('window.confirm=()=>true;flow.closeSheet();flow.widgetSetup()')
    for mode in ['rolling-mode','week-mode','month-mode','compact-month','large-month']:
        click('#'+mode)
        script=p.input_value('#widget-source')
        assert '17:00–19:00' in script and 'Luna Soto' not in script and 'Leo Paz' not in script
        assert js("document.querySelector('#widget-demo').width>0")
    js('flow.closeSheet()')
    click('[data-t=tareas]')
    click('[data-sv=new]')
    p.fill('#tt','Parte mensual')
    p.select_option('#tow','w0')
    p.fill('#td','2027-01-31T12:15')
    p.select_option('#tr','mensual')
    p.fill('#ts','Primera\nSegunda')
    click('#tsv')
    def complete(i):
        task_id=js('i=>flow.S.tasks[i].id',i)
        click('[data-a=tdone][data-t="'+task_id+'"]')
    complete(0)
    complete(0)
    complete(0)
    complete(1)
    assert js('flow.S.tasks.map(t=>t.due)')==['2027-01-31T12:15','2027-02-28T12:15','2027-03-31T12:15']
    assert js('flow.S.tasks.every(t=>t.owner==="w0"&&t.sub.length===2)')
    click('[data-sv=report]')
    p.select_option('#sv-owner','w0')
    report=download(lambda:click('#sv-apply'))
    assert report.startswith(b'%PDF') and b'Parte mensual' in report
    js('flow.closeSheet()')
    # Si se elimina la siguiente repetición, reabrir y completar la anterior la recupera una sola vez.
    click('.task-open[data-val="'+js('flow.S.tasks[2].id')+'"]')
    click('#tdl')
    complete(1)
    complete(1)
    assert js('flow.S.tasks.map(t=>t.due)')==['2027-01-31T12:15','2027-02-28T12:15','2027-03-31T12:15']
    click('[data-sv=private]')
    p.fill('#sv-key','clave-de-prueba')
    p.fill('#sv-confirm','clave-de-prueba')
    click('#sv-unlock')
    p.fill('#sv-note','Nota de ensayo 483')
    click('#sv-store')
    p.wait_for_selector('#sheet',state='hidden')
    assert 'Nota de ensayo 483' not in js('localStorage.gs_v1')
    click('[data-sv=private]')
    p.fill('#sv-key','clave-de-prueba')
    click('#sv-unlock')
    p.wait_for_selector('#sv-note')
    assert p.input_value('#sv-note')=='Nota de ensayo 483'
    js('flow.closeSheet()')
    assert not errors,errors
    js("""flow.S.workers[0].name='Leo "Norte"; Paz'""")
    data=download(lambda:js('flow.exportCSV()'))
    rows=list(csv.reader(io.StringIO(data.decode('utf-8-sig')),delimiter=';'))
    assert rows[1][0]=='Leo "Norte"; Paz' and all(len(r)==35 for r in rows), rows[1][:3]
    # Simular un navegador con permiso que falla al mostrar un aviso y luego lo recupera.
    assert js('''()=>{
      const t=flow.S.tasks.at(-1);
      t.due='2026-12-14T07:00';
      const sent=[];
      window.Notification=class {static permission='granted';constructor(){throw Error('No disponible')}};
      flow.checkReminders();
      if(t.notified)return false;
      window.Notification=class {static permission='granted';constructor(text){sent.push(text)}};
      flow.checkReminders();flow.checkReminders();
      return t.notified&&sent.length===1;
    }''')
    assert not errors,errors
    p.close()
    # Enlace del widget sin datos previos, de diciembre a enero.
    blank=browser.new_page(service_workers='block',timezone_id='Europe/Madrid')
    blank.on('pageerror',lambda e: errors.append(str(e)))
    days=[[f'2026-12-{i}','M','07:00–15:00'] for i in range(27,32)]
    days.extend([['2027-01-01','N','23:00–07:00'],['2027-01-02','L','']])
    def widget(rows):
        blank.goto(url+'#widget='+quote(json.dumps(rows,ensure_ascii=False)))
        blank.wait_for_function('!location.hash')
        return blank.inner_text('#view')
    assert '01/01/2027' in widget(days)
    for invalid in ['2026-02-31','2026-12-29']:
        assert 'Copia del widget' not in widget([[invalid,'L','']]+days[1:])
    assert 'Copia del widget' not in widget([['2026-12-27','M','25:00–28:00']]+days[1:])
    assert blank.evaluate('!(JSON.parse(localStorage.gs_v1||"{}").workers||[]).length')
    assert not errors,errors
    blank.close()
    print('Menús, orden, archivos, partidos, WhatsApp, widget, tareas, informes y notas OK')
