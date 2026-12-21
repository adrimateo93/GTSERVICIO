"""Pruebas locales. Ejecutar con Python, Playwright y Chromium."""
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
import json
import os

root = Path(__file__).resolve().parents[1] / 'GT'
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    p = browser.new_page(viewport=dict(width=393, height=852), timezone_id='Europe/Madrid',
                         service_workers='block', is_mobile=True, has_touch=True)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.set_default_timeout(5000)
    p.clock.set_fixed_time('2026-12-14T09:00:00Z')
    # Solo se exponen funciones internas en la página aislada de pruebas.
    p.route('**/app.js*', lambda route: route.fulfill(
        content_type='text/javascript', body=(root/'app.js').read_text()+
        '\nwindow.testApp={swapIdeas,workWarnings,riskOf,payCalc,statsRows,overlaps,editConflicts,working,substituteOptions,mergedProfiles,previewImport,closeSheet,backup,restoreBackup,annualHours,saveVersion,restoreVersion,applyImport,rosterSelection,editShift,personalMonth,serviceChart,shareMonth,restCalendar,homeRest,selectProfile,swapSet,planSwap,undoSwap,undoLatest,monthlyEditor,referenceCode,exportPDF,parseAllPages,exportICS,outsideEdit,fuelSettings,fuelLog,requestFuel};'))
    p.add_init_script("""window.confirmImport=async()=>{
      const who=document.querySelector('#import-me');
      who.value='w0';who.onchange();
      const role=document.querySelector('#import-role');
      role.value='no';role.onchange();
      await testApp.applyImport();
    }""")
    p.goto(f'http://127.0.0.1:{server.server_port}/')
    p.wait_for_selector('[data-a=start-pdf]')
    p.evaluate("""async()=>{
      const {S:s}=await import(document.querySelector('script[type=module]').src);
      s.workers=['Uno','Dos'].map((name,i)=>({name,id:'w'+i,service:s.service,color:'#4080f0'}));
      s.me='w0';
      s.pay.venc=false;
      s.plan['2026-12']={w0:Array(20).fill('M'),w1:Array(20).fill('M')};
      s.payM['2026-12']={matches:{w0:{pFer:1,pRia:1}}};
      s.external=['2026-12-01','2026-12-22'].map((date,j)=>({
        id:'job'+j,owner:'w0',date,start:'09:00',end:'13:00',name:'Otro',kind:'work'}));
      s.savedAt=Date.now();localStorage.gs_v1=JSON.stringify(s);
    }""")
    p.reload()
    click = p.click
    p.wait_for_selector('.shift-meter')
    assert p.locator('.shift-meter progress').get_attribute('value')=='37'
    assert '14/12' in p.inner_text('.week-tools')
    click('[data-step="1"]')
    assert p.get_attribute('.week-preview button','data-date')=='2026-12-21'
    click('[data-step="0"]')
    assert p.locator('.week-preview [aria-current]').count()==1
    assert '756 / 1120 km' in p.inner_text('.goal-box')
    assert p.inner_text('.personal-month .hours-head strong')=='164 h'
    assert p.locator('.personal-month .hours-key b').all_text_contents()==['160 h','0 h','4 h']
    assert '1.782 h' in p.inner_text('[data-a=annual-hours]')
    # Estación de prueba sin llamadas a servicios externos.
    def history_response(route):
        points=[dict(date='2026-11-30',price=1.45),dict(date='2026-12-12',price=1.5),dict(date='2026-12-14',price=1.6)]
        route.fulfill(json={'data':{'station':{'id':11},'currency':'EUR','series':[{'fuel':'gasoline_95','unit':'L','points':points}]}},
                      headers={'Access-Control-Allow-Origin':'*'})
    p.route('**/stations/11',lambda route:route.abort())
    p.route('**/stations/11/history?*',history_response)
    p.evaluate("""async()=>{
        const {S}=await import(document.querySelector('script[type=module]').src);
        S.workers[0].travel={station:11,discount:0.2,quote:{id:11,fuel:'gasoline_95',price:1.6,updated:Date.now(),checked:Date.now()}};
    }""")
    click('[data-t=ajustes]')
    click('[data-t=inicio]')
    p.wait_for_selector('[data-a=price-point][data-value="2026-12-12"]:enabled')
    assert p.locator('.price-plot circle').count()==2
    click('[data-a=price-point][data-value="2026-12-12"]')
    assert '1,500' in p.inner_text('.price-trend [aria-live]')
    click('[data-a=price-net]')
    assert '1,300' in p.inner_text('.price-trend [aria-live]')
    click('[data-a=price-unit][data-value=week]')
    assert p.locator('.price-plot circle').count()==3
    click('[data-a=price-unit][data-value=month]')
    assert '1,350' in p.inner_text('.price-trend [aria-live]')
    click('[data-a=price-unit][data-value=day]')
    click('[data-a=price-page][data-value="1"]')
    assert '30/11/2026' in p.inner_text('.price-trend [aria-live]')
    click('[data-a=price-page][data-value="-1"]')
    click('[data-a=price-net]')
    assert not p.locator('.fuel-advice').count()
    def set_price(price, stale=False):
        p.evaluate("""async ([price,stale])=>{
            const {S}=await import(document.querySelector('script[type=module]').src);
            const c=S.workers[0].travel;
            const points=c.priceHistory['11-gasoline_95'].points;
            if(points.length===3){
                for(let i=1;i<90;i++){
                    const date=new Date(Date.now()-i*86400000).toISOString().slice(0,10);
                    if(!points.some(p=>p.date===date))points.push({date,price:1.7});
                }
            }
            Object.assign(c.quote,{price,stale});
        }""",[price,stale])
        click('[data-t=ajustes]')
        click('[data-t=inicio]')
    set_price(1.48)
    assert not p.locator('.fuel-advice').count()  # Noviembre tuvo un precio menor.
    set_price(1.44)
    assert 'Nuevo mínimo registrado en los últimos 90 días' in p.inner_text('.fuel-advice')
    assert '1,240 €/l' in p.inner_text('.fuel-advice')
    set_price(1.45)
    assert 'iguala el mínimo' in p.inner_text('.fuel-advice')
    set_price(1.44,True)
    assert not p.locator('.fuel-advice').count()
    set_price(1.6)
    assert not p.locator('.fuel-advice').count()
    click('[data-a=fuel-log]')
    p.fill('#gas-entry [name=litres]','30')
    p.fill('#gas-entry [name=price]','1.6')
    click('#gas-entry button')
    assert '42,00' in p.inner_text('[data-gas]')
    click('#planner-return')
    assert not p.locator('.home-pay,[data-a=home-money]').count()
    assert p.inner_text('.week-preview [aria-current] small').lower()=='lun'
    assert p.locator('.handover + .home-status[data-level=gap]').count()==1
    assert 'Servicio descubierto' in p.inner_text('#home-issues summary')
    click('#home-team summary')
    assert 'En servicio' in p.inner_text('#home-team')
    click('#home-team summary')
    click('#home-issues summary')
    click('#home-issues button')
    assert p.get_attribute('#view','data-page')=='cuadrante'
    click('[data-t=ajustes]')
    if not p.locator('[data-group=perfil][open]').count(): click('[data-group=perfil]>summary')
    click('[data-a=home-settings]')
    p.select_option('#home-mode','compact')
    click('#home-options [data-key=team]')
    click('[data-pos="1"][data-move="-1"]')
    click('#home-save')
    click('[data-t=inicio]')
    p.reload()
    p.wait_for_selector('.home-compact .handover + .home-week')
    assert not p.locator('#home-team').count()
    click('[data-t=ajustes]')
    if not p.locator('[data-group=perfil][open]').count(): click('[data-group=perfil]>summary')
    click('[data-a=home-settings]')
    click('#home-reset')
    click('#home-save')
    click('[data-t=inicio]')
    assert p.locator('#home-team').count()==1
    click('[data-t=cuadrante]')
    p.wait_for_selector('.grid')
    assert not p.locator('.grid .row-name').first.is_visible()
    assert p.locator('.grid td.n .dot').first.is_visible()
    assert p.evaluate("document.querySelector('.grid td.n').offsetWidth<=35")
    click('[data-a=mode][data-m="año"]')
    assert p.locator('.mini-month').count()==12 and p.locator('[data-a=year-day]').count()==365
    click('[data-a=year-day][data-date="2026-12-24"]')
    click('#planner-return')
    click('[data-a=mode][data-m=mes]')
    p.evaluate("document.querySelector('.grid').scrollLeft=0")
    click('[data-a=solome]')
    assert p.evaluate("document.querySelector('.grid').scrollLeft===0")
    click('[data-a=solome]')
    click('[data-a=today]')
    assert p.evaluate("document.querySelector('.grid').scrollLeft>0")
    click('[data-a=mm][data-d="-1"]')
    click('[data-a=today]')
    assert p.evaluate("document.querySelector('.grid').scrollLeft>0")
    # Navegación en el cambio de año y filtros del registro unificado.
    click('[data-t=inicio]')
    assert p.locator('.home-block').all_text_contents()==['Ahora','Planificación','Mi resumen']
    click('[data-t=cuadrante]')
    assert p.locator('.roster-nav button').all_text_contents()==['Indra','Otros servicios','Planificación','Equipo']
    click('[data-a=mm][data-d="-1"]')
    click('.roster-links [data-key=stats]')
    assert p.input_value('[data-a=stats-month]')=='11'
    click('[data-mode=team]')
    assert not p.locator('[data-a=sw]').count()
    click('[data-mode=fair]')
    assert p.locator('.holiday-counts').count()==1
    click('[data-mode=person]')
    p.select_option('[data-a=sw]','w1')
    click('[data-a=stats-step][data-d="1"]')
    click('[data-a=backgrid]')
    assert 'Diciembre 2026' in p.inner_text('.qhead')
    click('[data-a=files]')
    assert 'Diciembre 2026' in p.inner_text('#view')
    click('[data-a=backgrid]')
    click('[data-a=job-view][data-job="1"]')
    click('[data-a=mm][data-d="1"]')
    click('[data-t=nomina]')
    assert p.input_value('[data-a=payyear]')=='2027' and p.input_value('[data-a=payperiod]')=='1'
    click('[data-a=pm][data-d="-1"]')
    click('[data-t=cuadrante]')
    click('[data-job="0"]')
    assert 'Diciembre 2026' in p.inner_text('.qhead')
    click('[data-a=planning]')
    click('#plan-days [data-index="1"]')
    assert p.locator('#sheet:not([hidden]) .planner-head').count()==1
    click('#planner-return')
    p.wait_for_selector('#plan-save')
    click('#planner-return')
    click('[data-a=team]')
    click('[data-a=backgrid]')
    p.evaluate("""async()=>{
        const {S}=await import(document.querySelector('script[type=module]').src);
        S.tasks=[{date:'2026-12-01',title:'Antiguo',id:'a',kind:'Tareas',done:false},
                 {date:'2026-12-15',title:'Reciente',id:'b',kind:'Relevos',done:true}];
    }""")
    click('[data-t=tareas]')
    assert p.locator('.task-open strong').all_text_contents()==['Reciente','Antiguo']
    click('[data-sv=type][data-val=Relevos]')
    assert p.locator('.task-open strong').all_text_contents()==['Reciente']
    click('[data-sv=reset]')
    click('[data-sv=status][data-val=open]')
    assert p.locator('.task-open strong').all_text_contents()==['Antiguo']
    click('[data-sv=reset]')
    p.evaluate("""async()=>{(await import(document.querySelector('script[type=module]').src)).S.tasks=[]}""")
    p.evaluate("""async()=>{
      const {S:s}=await import(document.querySelector('script[type=module]').src);
      const old=s.plan,team={w0:Array(31).fill('L'),w1:Array(31).fill('L')};
      s.plan={'2026-12':team};
      const {payCalc,swapIdeas,workWarnings,riskOf}=testApp;
      const bonus=(y,m)=>payCalc(y,m).R.lines.find(l=>l.label.includes('Nochebuena'))?.amt||0;
      function check(ok,msg){if(!ok)throw Error(msg)}
      team.w0[23]='T';
      check(!bonus(2026,12),'Tarde del 24');
      team.w0[23]='N12';
      check(bonus(2026,12)===83.48,'Nochebuena');
      team.w0[30]='N';
      check(bonus(2026,12)===166.96,'Ambas noches');
      s.pay.venc=true;
      check(!bonus(2026,12)&&bonus(2027,1)===166.96,'Diciembre vencido');
      s.pay.venc=false;
      team.w0[9]='M';team.w1[11]='T';
      const ideas=()=>swapIdeas('w0','2026-12-10');
      check(ideas().some(x=>x.day==='2026-12-12'),'Intercambio cruzado');
      team.w1[8]='T';
      check(!ideas().some(x=>x.day==='2026-12-12'),'Descanso insuficiente');
      team.w1[8]='L';team.w1[9]='V';
      check(!ideas().length,'Vacaciones');
      team.w1[9]='L';
      check(riskOf([{wid:'w0',date:'2026-12-10',to:'L'}]).issues.length,'Descubierto');
      team.w1.fill('M',0,7);
      check(workWarnings([{wid:'w1',date:'2026-12-08',to:'M'}]).length,'Octavo día');
      s.plan=old;
    }""")
    click('[data-t=inicio]')
    click('.backup-state[data-due=true] [data-a=bk]')
    with p.expect_download() as downloaded:
        click('#backup-save')
    assert json.loads(downloaded.value.path().read_text())['lastBackup']
    p.wait_for_selector('.backup-state',state='detached')
    copy_bytes = downloaded.value.path().read_bytes()
    p.evaluate("""async()=>{
        const {S}=await import(document.querySelector('script[type=module]').src);
        S.workers[0].name='Antes de cargar';
    }""")
    click('[data-t=ajustes]')
    assert p.locator('.settings-group').count()==4
    assert not p.locator('#view [data-a=files], #view [data-key=stats]').count()
    for content,expected in [(b'{','JSON'),(copy_bytes,'Sustituir los datos')]:
        assert p.locator('.backup-actions button').all_text_contents()==['Guardar','Cargar']
        with p.expect_file_chooser() as picker:
            click('.backup-actions [data-a=start-backup]')
        messages=[]
        def cancel(dialog):
            messages.append(dialog.message)
            dialog.dismiss()
        p.once('dialog',cancel)
        picker.value.set_files(dict(name='copia.json',mimeType='application/json',buffer=content))
        for _ in range(50):
            if messages: break
            p.wait_for_timeout(100)
        assert messages and expected in messages[0], messages
        assert p.evaluate("async()=> (await import(document.querySelector('script[type=module]').src)).S.workers[0].name")=='Antes de cargar'
    click('[data-t=ajustes]')
    with p.expect_file_chooser() as picker:
        click('.backup-actions [data-a=start-backup]')
    p.once('dialog',lambda dialog: dialog.accept())
    picker.value.set_files(dict(name='copia.json',mimeType='application/json',buffer=copy_bytes))
    p.wait_for_selector('.restore-notice')
    assert p.evaluate("JSON.parse(localStorage.gs_v1).workers[0].name")=='Uno'
    assert p.evaluate("""async()=>{
        const [store]=await indexedDB.databases();
        const db=await new Promise(resolve=>indexedDB.open(store.name).onsuccess=e=>resolve(e.target.result));
        return new Promise(resolve=>db.transaction('kv').objectStore('kv').get('daily-snapshots').onsuccess=e=>{
            db.close();
            resolve(e.target.result.some(x=>x.data.workers[0]?.name==='Antes de cargar'));
        });
    }""")
    p.clock.set_fixed_time('2026-12-21T09:00:00Z')
    p.reload()
    p.wait_for_selector('.backup-state[data-due=true]')
    click('[data-t=nomina]')
    click('[data-a=pvenc][data-v="0"]')
    click('[data-a=month-target][data-limit="148.5"]')
    assert p.locator('.pay-sections button').all_text_contents()==['Resumen','Desglose','Pluses','Convenio']
    # Cambio de modalidad por fecha, con cómputo de 148,5 horas y 160 h de Indra.
    click('.duty-link')
    assert p.input_value('[name=category]')=='auto'
    p.fill('#auto-date input','2026-12-11')
    assert '68,5 h' in p.inner_text('#duty-preview')
    assert '11,5 h' in p.inner_text('#duty-preview')
    click('#personal-hours button[type=submit]')
    assert '80 h con arma' in p.inner_text('.duty-link')
    p.evaluate("""async()=>{
      const {S}=await import(document.querySelector('script[type=module]').src);
      const {payCalc}=testApp;
      const ok=(v,msg)=>{if(!v)throw Error(msg)};
      const c=payCalc(2026,12);
      ok(c.i.mixed&&c.R.split.regularArmed===68.5&&c.R.split.extraArmed===11.5,'Mes mixto');
      ok(c.i.ext===4&&c.i.outside[0].armedHours===0,'Externo independiente');
      ok(c.R.lines.filter(l=>l.armedExtra).length===1,'Extras una sola vez');
      const duty=S.pay.duty.w0;
      duty.days['2026-12-11']=false;
      ok(payCalc(2026,12).R.split.regularArmed===60.5,'Excepción del día');
      delete duty.days['2026-12-11'];
      S.pay.venc=true;
      ok(payCalc(2027,1).R.split.extraArmed===11.5,'Mes vencido');
      S.pay.venc=false;
    }""")
    click('[data-panel=agreement]')
    assert 'Mes mixto' in p.inner_text('.salary-table')
    click('.pay-back')
    click('.duty-link')
    p.fill('#auto-date input','')
    click('#personal-hours button[type=submit]')
    net = p.inner_text('.pay-overview > div.earned')
    click('.pay-overview button')
    assert p.inner_text('#net-total strong')==net
    assert '11,5' in p.inner_text('#extra-detail summary')
    click('.pay-back')
    assert not p.locator('#view [data-k=extraH], #view [data-k=hForm], #view [data-exception]').count()
    click('[data-t=cuadrante]')
    click('[data-a=planning]')
    click('#plan-hours')
    cat = '.category-picker select'
    assert 'con arma' in p.inner_text(cat).lower()
    p.select_option(cat, 'vigarma')
    click('#extra-fields summary')
    click('#exceptions summary')
    assert p.evaluate("document.querySelector('#sheetbox').scrollWidth<=document.querySelector('#sheetbox').clientWidth+1")
    click('#exceptions summary')
    p.fill('[name=hForm]', '2')
    click('#personal-hours button[type=submit]')
    p.wait_for_selector('#plan-save')
    click('#planner-return')
    click('[data-t=nomina]')
    click('.pay-sections [data-panel=breakdown]')
    click('#roster-summary>summary')
    assert 'Formación' in p.inner_text('#roster-summary')
    click('[data-panel=supplements]')
    p.select_option('[data-k=special]', '2')
    click('#diets summary')
    p.fill('[data-k=d1]', '1')
    p.locator('[data-k=d1]').blur()
    click('#mileage>summary')
    p.fill('[data-k=km]', '20')
    click('[data-panel=agreement]')
    p.wait_for_selector('.salary-table')
    click('.projection [data-year="2027"] summary')
    p.evaluate("document.querySelector('#content-scroll').scrollTop=1600")
    assert p.evaluate("Math.abs(document.querySelector('.pay-sections').getBoundingClientRect().top-document.querySelector('#content-scroll').getBoundingClientRect().top)<3")
    click('.pay-back')
    click('[data-panel=annual]')
    click('[data-a=annual-month][data-month="12"]')
    assert p.input_value('[data-a=payperiod]')=='12'
    click('[data-panel=supplements]')
    assert p.input_value('[data-k=km]')=='20'
    click('.pay-back')
    assert p.evaluate("testApp.payCalc(2026,12).R.lines.filter(l=>/Locomoción|Dieta|Nochebuena|Formación/.test(l.label)).length")==4
    click('[data-a=pvenc][data-v="1"]')
    click('.pay-sections [data-panel=breakdown]')
    assert p.get_attribute('[data-a=my-hours]','data-period') == '2026-11'
    assert not p.locator('[data-k=special]').count()
    click('.pay-back')
    click('[data-a=pvenc][data-v="0"]')
    click('.pay-sections [data-panel=breakdown]')
    click('[data-a=my-hours]')
    assert p.input_value(cat) == 'vigarma'
    click('#planner-return')
    click('.pay-back')
    click('[data-a=month-target][data-limit="162"]')
    click('.pay-sections [data-panel=breakdown]')
    assert '0 h' in p.inner_text('#extra-detail summary')
    p.evaluate("""async()=>{
      const {S:s}=await import(document.querySelector('script[type=module]').src);
      const {payCalc,statsRows,overlaps}=testApp;
      function check(ok,msg){if(!ok)throw Error(msg)}
      const dec=()=>payCalc(2026,12);
      let c=dec();
      check(c.i.conflicts.length===1 && c.i.ext===4 && c.R.otH===4,'Solapamiento externo');
      check(c.R.lines.filter(l=>l.football).reduce((a,l)=>a+l.amt,0)===160,'Partidos');
      check(c.R.split.regularArmed===160,'Categoría');
      s.pay.jornada=50;
      let rows=statsRows(2026,12,s.workers);
      check(rows[0].extra===79 && rows[1].extra===0 && dec().base.otH===79,'Jornada parcial');
      s.plan['2026-12'].w0=['L','L','L','N'];
      for(const crit of ['natural','inicio']){
        s.pay.festCrit=crit;
        check(statsRows(2026,12,s.workers)[0].festive===dec().i.fin,'Festivos');
      }
      s.payM['2026-08']={adjustments:{w0:{plus:50}}};
      check(payCalc(2026,8).hasData,'Plus sin turnos');
      s.plan['2026-12'].w0=Array(30).fill('L').concat('N20');
      s.plan['2027-01']={w0:['M']};
      check(dec().collisions[0]==='2026-12-31','Solapamiento entre meses');
      const {working,editConflicts}=testApp;
      const shift=working(new Date('2027-01-01T07:30:00')).filter(x=>x.w.id==='w0');
      check(shift.length===1 && shift[0].collision,'Persona repetida en Inicio');
      const morning={wid:'w0',date:'2027-01-01',to:'M'};
      check(editConflicts([morning]).length===1,'Detectar solape de diciembre a enero');
      check(!editConflicts([morning,{wid:'w0',date:'2026-12-31',to:'N'}]).length,'Cambios simultáneos compatibles');
      s.plan['2027-01'].w0=['D08'];
      check(dec().R,'Relevo sin solapamiento');
      s.pay.venc=true;
      s.pay.ingreso='2022-01-01';
      const prev=payCalc(2027,1);
      const old=s.pay.venc;
      s.pay.venc=false;
      check(prev.R.hourRate===payCalc(2026,12).R.hourRate,'Tarifa en el cambio de año');
      s.pay.venc=old;
      check(payCalc(2027,1).wy===2026 && payCalc(2027,1).wm===12,'Cambio de año');
    }""")
    p.select_option('[data-a=payyear]', '2027')
    p.select_option('[data-a=payperiod]', '1')
    click('[data-panel=supplements]')
    p.select_option('[data-k=special]', '0')
    assert p.locator('[data-a=confirm-special]').count()==1
    click('[data-a=confirm-special]')
    assert p.input_value('[data-k=special]')=='1'
    assert not p.locator('[data-a=confirm-special]').count()
    click('[data-t=inicio]')
    click('[data-a=annual-hours]')
    assert p.get_attribute('.annual-hours progress','max')=='1782'
    assert '1.782 h' in p.inner_text('.annual-hours')
    click('[data-t=cuadrante]')
    click('[data-a=planning]')
    click('#build-cycle')
    p.select_option('#series-who','w1')
    for code in ['M','L','T','L']:
        click('[data-cycle='+code+']')
    p.fill('#series-from','2027-01-01')
    p.select_option('#cycle-length','3')
    assert p.input_value('#series-to')=='2027-03-31'
    click('#series-form button:not([type])')
    assert '90 cambios' in p.inner_text('#series-result')
    click('#series-save')
    assert p.evaluate("""async()=>{const {S}=await import(document.querySelector('script[type=module]').src);
      return S.plan['2027-03'].w1[0]==='L' && S.lastPattern.length===4}""")
    for width in [320,393,1280]:
        p.set_viewport_size(dict(width=width,height=852))
        for tab in ['inicio','cuadrante','nomina','tareas','ajustes']:
            click('[data-t='+tab+']')
            p.wait_for_timeout(200)
            if tab=='nomina':
                for panel in ['agreement','breakdown','supplements','summary']:
                    click('.pay-sections [data-panel='+panel+']')
                    assert p.evaluate("document.documentElement.scrollWidth<=innerWidth && !document.querySelector('.pay-sections button[aria-current]').matches(':disabled')"), (width,panel)
                    assert p.evaluate("Array.from(document.querySelectorAll('.pay-sections button')).every(b=>b.scrollWidth<=b.clientWidth+1)")
                    assert 'Algo ha fallado' not in p.inner_text('#view')
            assert 'Algo ha fallado' not in p.inner_text('#view')
            assert p.evaluate("document.documentElement.scrollWidth<=innerWidth && Math.abs(document.querySelector('#tabs').getBoundingClientRect().bottom-innerHeight)<2"), (width,tab)
    p.evaluate("""async()=>{
      const {S:s}=await import(document.querySelector('script[type=module]').src);
      const {payCalc,mergedProfiles,previewImport,closeSheet,backup,restoreBackup,annualHours}=testApp;
      function check(ok,msg){if(!ok)throw Error(msg)}
      const w=s.workers[0], k='2026-12';
      w.reference={[k]:{imported:true,cells:['M','M','L']}};
      s.plan[k].w0=['T',null,'L'];
      previewImport({months:[{year:2026,month:12,workers:[{
        profileId:'w0',name:w.name,cells:['M','M','N'],doubtful:[],reported:[]}
      ]}]},'test.pdf',null,true);
      check(window.__imp.changes.map(c=>Number(c.on)).join()==='0,0,1','Reimportación por día');
      closeSheet();
      s.pay.venc=false;
      s.payM[k].adjustments.w0.extraH=5;
      w.excludedMonths=[k];
      check(payCalc(2026,12).i.extra===0,'Ajuste de ficha excluida');
      w.excludedMonths=[];
      check(payCalc(2026,12).i.extra===5,'Recuperar ajuste');
      s.plan[k].w0=['L','M','L'];
      s.plan[k].w1=['L','L','L'];
      const review=()=>testApp.substituteOptions('w0','2026-12-02')[0];
      s.external=[{id:'ext',owner:'w1',date:'2026-12-02',start:'10:00',end:'16:00',kind:'work',name:'Evento'}];
      check(review().reasons.some(r=>r.includes('Solapamiento')),'Sustituto con otro servicio');
      s.external[0].date='2026-12-01';
      s.external[0].end='23:00';
      check(review().reasons.some(r=>r.includes('Descanso')),'Descanso tras otro servicio');
      s.external[0].end='19:00';
      check(!review().reasons.length && review().total===9,'Descanso exacto y horas externas');
      s.plan[k].w0=['T',null,'L'];
      s.plan[k].w1=[];
      s.plan['2027-01'].w0=[];
      s.external=[{id:'one',owner:'w0',kind:'work',date:'2026-12-05',start:'22:00',end:'06:00',name:'A'},
        {id:'two',owner:'w1',kind:'work',date:'2026-12-06',start:'05:00',end:'10:00',name:'B'}];
      let blocked=false;
      try{mergedProfiles('w0','w1')}catch(e){blocked=e.message.includes('Coincide')}
      check(blocked && s.external[1].owner==='w1','Solapamiento al unir fichas');
      s.external[1].start='06:00';
      check(mergedProfiles('w0','w1').next.external.every(j=>j.owner==='w0'),'Servicios consecutivos');
      const otherProfile=s.workers.find(x=>x.id==='w1');
      otherProfile.travel={logs:[{...w.travel.logs[0]}],priceHistory:{'22-diesel':{points:[{date:'2026-12-01',price:1.55}]}}};
      const combined=mergedProfiles('w0','w1').next.workers.find(x=>x.id==='w0').travel;
      check(combined.logs.length===w.travel.logs.length&&combined.priceHistory['22-diesel']&&combined.priceHistory['11-gasoline_95'],'Unir historial y repostajes');
      otherProfile.travel.logs[0].litres=99;
      blocked=false;
      try{mergedProfiles('w0','w1')}catch(e){blocked=e.message.includes('repostaje')}
      check(blocked,'Conflicto de repostajes');
      delete otherProfile.travel;
      otherProfile.excludedMonths=[k];
      s.plan[k].w1=[null,'N'];
      blocked=false;
      try{mergedProfiles('w0','w1')}catch(e){blocked=e.message.includes('participación')}
      check(blocked,'No reactivar turnos excluidos');
      s.plan[k].w1=[];
      otherProfile.excludedMonths=[];
      s.plan['2026-11']={w0:['M']};
      check(!annualHours(2026,w,new Date('2026-12-15T12:00')).includes('Saldo de meses completos'),'Mes incompleto');
      const good=JSON.parse(JSON.stringify(await backup()));
      const messages=[];
      window.alert=msg=>messages.push(msg);
      window.confirm=()=>true;
      for(const mutate of [b=>b.config.hoursByMonth={[k]:-1},b=>b.payM[k].matches.w0.pFer=1.5,
        b=>b.workers[0].annualGoal={2026:-4},b=>b.payM[k].adjustments.w0.extraH=-10]){
        const bad=structuredClone(good);
        mutate(bad);
        await restoreBackup(null,bad);
      }
      check(messages.length===4 && messages.every(t=>t.includes('No se han sustituido')),'Datos inválidos de copia');
      for(const rule of [{from:'2027-02-31'},{byHour:'false'},{adjust:{'2027-13':true}},{days:{'2026-02-29':false}}]){
        const bad=structuredClone(good);
        bad.pay.duty={w0:rule};
        await restoreBackup(null,bad);
        check(messages.length===5&&messages.pop().includes('Se conserva'),'Modalidad inválida');
      }
      const changed=structuredClone(good);
      changed.shifts.find(x=>x.code==='T').start='12:30';
      await restoreBackup(null,changed,false,true);
      const period=document.querySelector('#recover-period');
      period.value=k;period.onchange();
      check(document.querySelector('#recover-apply').disabled&&document.querySelector('#recover-preview').textContent.includes('horarios de'),'Horarios incompatibles');
      closeSheet();
      s.plan[k].w0=['V'];
      s.workers[0].travel={logs:[]};
      await restoreBackup(new File([JSON.stringify(good)],"backup.json"));
      check(JSON.parse(localStorage.gs_v1).workers[0].travel.priceHistory['11-gasoline_95'].points.length===90,'Recuperar precios');
      check(JSON.parse(localStorage.gs_v1).workers[0].travel.logs[0].litres===30,'Recuperar repostajes');
      check(messages.length===4 && JSON.parse(localStorage.gs_v1).plan[k].w0[0]==='T','Restaurar copia válida'+messages.join());
    }""")
    p.evaluate("""async()=>{
      const {S:s}=await import(document.querySelector('script[type=module]').src);
      const {saveVersion,restoreVersion,applyImport,previewImport,closeSheet,payCalc,backup,restoreBackup,rosterSelection,statsRows}=testApp;
      function check(ok,msg){if(!ok)throw Error(msg)}
      const k='2026-12',next='2027-01',w=s.workers[0],alerts=[];
      window.alert=msg=>{alerts.push(msg)};
      window.confirm=()=>true;
      s.plan={[k]:{w0:['T']},[next]:{w0:['M']}};
      s.external=[];s.history=[];s.payM={};s.pay.venc=false;
      w.excludedMonths=[next];
      saveVersion('Preservar fichas');
      const original=s.history[0];
      check(!JSON.parse(original.workers)[0].travel,'Historial sin datos de combustible');
      w.phone='123';w.travel.logs[0].litres=42;w.excludedMonths=[];
      s.plan[k].w0=['V'];
      s.workers.push({id:'extra',name:'Nueva',service:s.service});
      check(restoreVersion(original)&&s.workers.length===3&&s.workers[0].phone==='123'&&s.workers[0].travel.logs[0].litres===42,'Restaurar sin perder fichas');
      check(s.plan[k].w0[0]==='T'&&payCalc(2027,1).i.tot===0,'Restaurar plantilla y turnos');
      s.plan[k].w0=['M'];
      const stale=structuredClone(original);
      stale.shifts.find(x=>x.code==='T').start='12:30';
      check(!restoreVersion(stale)&&alerts.pop().includes('horarios')&&s.plan[k].w0[0]==='M','Impedir cambio de horario');
      const row=cells=>({months:[{year:2026,month:12,workers:[{profileId:w.id,name:w.name,cells,doubtful:[],reported:[]}]}]});
      s.plan[k].w0=[];w.reference={};
      s.external=[{id:'ext',date:'2026-12-01',owner:w.id,start:'08:00',end:'09:00',name:'Evento',kind:'work'}];
      previewImport(row(['M']),'test.pdf',null,true);
      await confirmImport();
      check(!s.plan[k].w0.length&&alerts.pop().includes('solapados'),'Importación sin cambios parciales');
      closeSheet();
      w.excludedMonths=[k];s.plan[k].w0=['M'];
      rosterSelection(2026,12);
      document.querySelector('[data-current="0"]').click();
      document.querySelector('#save-roster').click();
      check(w.excludedMonths.includes(k)&&alerts.pop().includes('solapados'),'Reincorporación con solapamiento');
      closeSheet();
      w.excludedMonths=[];s.external=[];s.plan[k].w0=[];
      previewImport(row(['M','T']),'test.pdf',null,true);await confirmImport();
      check(payCalc(2026,12).i.tot===16,'Horas al importar');
      const n=s.history.length;
      previewImport(row(['M','T']),'test.pdf',null,true);await confirmImport();
      check(s.history.length===n&&s.workers.length===3&&payCalc(2026,12).i.tot===16,'Reimportación idéntica');
      w.reference[k]={imported:false,cells:['M','T']};
      previewImport(row(['N','L']),'test.pdf',null,true);
      check(window.__imp.changes.every(c=>!c.on),'Respetar original definido manualmente');
      closeSheet();
      s.plan[k].w0=['N','M'];
      testApp.editShift('N');
      document.querySelector('#s2').value='08:00';
      document.querySelector('#ssv').click();
      check(alerts.pop()?.includes('solapados')&&s.shifts.find(x=>x.code==='N').end==='07:00','Cambio de horario incompatible');
      closeSheet();
      s.plan[k].w0=Array(20).fill('M');
      s.pay.jornada=100;
      s.config.hoursByMonth={[k]:148.5,[next]:162};
      s.pay.venc=true;
      check(payCalc(2027,1).R.otH===11.5,'Cómputo del mes trabajado en enero');
      check(statsRows(2026,12,[w])[0].extra===11.5,'Extras iguales en Estadísticas');
      s.config.hoursByMonth[k]=162;
      check(payCalc(2027,1).R.otH===0,'Cambio de cómputo en diciembre');
      s.pay.venc=false;
      for(let year=2026;year<=2030;year++)for(let month=1;month<=12;month++){
        const key=year+'-'+String(month).padStart(2,'0');
        s.plan[key]={w0:Array(20).fill('M')};
        for(const target of [148.5,162])for(const fraction of [50,100]){
          s.config.hoursByMonth[key]=target;s.pay.jornada=fraction;
          const expected=Math.max(0,160-target*fraction/100);
          const payroll=payCalc(year,month),stats=statsRows(year,month,[w])[0];
          check(payroll.hTot===160&&stats.total===160&&stats.extra===expected&&payroll.R.otH===expected,
            'Horas de cuadrante, estadística y nómina '+key+' '+target+' '+fraction);
        }
      }
      const good=JSON.parse(JSON.stringify(await backup()));
      for(const mutate of [b=>b.plan['2027-02']={w0:Array(29).fill('M')},b=>b.plan[k].missing=['T'],
        b=>b.plan[k].w0[0]='INVALID',b=>b.me='missing',b=>b.workers[0].excludedMonths=['2027-13'],
        b=>b.external=[{date:'2026-12-20',owner:w.id,start:'12:00',end:'13:00'}]]){
        const bad=structuredClone(good);
        mutate(bad);await restoreBackup(null,bad);
        check(alerts.pop()?.includes('Se conserva'),'Rechazar copia incoherente');
      }
    }""")
    p.evaluate('''async()=>{
      const {S:s}=await import(document.querySelector('script[type=module]').src);
      const {annualHours,statsRows,serviceChart,personalMonth,shareMonth}=testApp;
      function check(ok,msg){if(!ok)throw Error(msg)}
      const w=s.workers[0],now=new Date('2026-12-14T11:00:00');
      w.annualGoal={2026:1944};w.excludedMonths=['2026-02'];
      s.config.hoursByMonth={'2026-12':148.5,'2026-11':162};
      s.config.hoursByYear={2026:162};
      s.plan={'2026-12':{w0:Array(21).fill('M')},'2026-11':{w0:Array(15).fill('M')},'2026-02':{w0:Array(25).fill('M')}};
      s.payM={'2026-12':{adjustments:{w0:{extraH:10}},matches:{w0:{pFer:2}}}};
      s.external=[{owner:'w0',date:'2026-12-26',name:'Evento',kind:'work',id:'ok',start:'08:00',end:'12:00'}];
      shareMonth(2026,12);
      const html=str=>{const el=document.createElement('div');el.innerHTML=str;return el};
      const home=html(personalMonth(w.id,now)),annual=html(annualHours(2026,w,now));
      const rows=statsRows(2026,0,[w]),chart=html(serviceChart(2026,0,[w],rows));
      const values=el=>[...el.querySelectorAll('.hours-key b')].map(e=>e.textContent).join('|');
      check(values(home)==='148,5 h|19,5 h|4 h'&&home.querySelector('.hours-head strong').textContent==='172 h','Total sin ajustes ni partidos');
      check(home.querySelector('.hours-extra').textContent.includes('23,5 h'),'Extras con otros servicios');
      check(rows[0].extra===19.5&&rows[0].total===288&&values(chart)==='268,5 h|19,5 h|4 h','Extras sin compensar meses ni incluir excluidos');
      check(annual.querySelector('progress').max===1782&&annual.textContent.includes('19,5 h'),'Objetivo anual fijo');
      s.config.hoursByMonth['2026-12']=162;
      check(values(html(personalMonth(w.id,now)))==='162 h|6 h|4 h','Recalcular cómputo mensual');
      check(html(annualHours(2026,w,now)).querySelector('progress').max===1782,'Objetivo independiente');
    }''')
    click('[data-t=inicio]')
    for width in [320,393,1280]:
        p.set_viewport_size(dict(width=width,height=852))
        assert p.evaluate("Array.from(document.querySelectorAll('.personal-month,.hours-key span,.hours-head')).every(e=>e.scrollWidth<=e.clientWidth+1)")
        assert p.evaluate("new Set([...document.querySelectorAll('.personal-month .hours-key b')].map(el=>getComputedStyle(el).color)).size===3")
    click('[data-a=annual-hours]')
    click('[data-a=stats-open][data-m="12"]')
    assert p.locator('.service-chart .hours-key b').all_text_contents()==['162 h','6 h','4 h']
    click('[data-a=stats-mode][data-mode=fair]')
    p.clock.set_fixed_time('2026-12-14T09:00:00Z')
    assert '21 días con datos' in p.inner_text('.holiday-counts details:first-of-type')
    click('[data-a=fair-period][data-until="1"]')
    assert '14 días con datos' in p.inner_text('.holiday-counts details:first-of-type')
    p.select_option('[data-a=stats-month]','0')
    assert '29 días con datos' in p.inner_text('.holiday-counts details:first-of-type')
    click('[data-a=fair-period][data-until="0"]')
    assert '36 días con datos' in p.inner_text('.holiday-counts details:first-of-type')
    p.select_option('[data-a=stats-month]','12')
    click('[data-a=stats-mode][data-mode=person]')
    p.clock.set_fixed_time('2026-12-21T09:00:00Z')
    p.evaluate('''async()=>{
      const {S:s}=await import(document.querySelector('script[type=module]').src);
      const {restCalendar,homeRest,personalMonth,shareMonth,selectProfile,statsRows,payCalc,backup,restoreBackup}=testApp;
      function check(ok,msg){if(!ok)throw Error(msg)}
      const k='2026-12',next='2027-01',w=s.workers[0];
      s.plan={[k]:{w0:[...Array(30).fill('L'),'N']},[next]:{w0:['L','L','L','V','L']}};
      s.external=[{owner:'w0',date:'2027-01-02',name:'Evento',kind:'work',id:'ok',start:'22:00',end:'02:00'}];
      const state=restCalendar(w.id);
      check(state('2027-01-01')===''&&state('2027-01-02')==='work'&&state('2027-01-03')===''&&state('2027-01-04')==='free','Descansos entre meses');
      check(homeRest('w0','2027-01-01',[]).includes('04/01/2027'),'Siguiente descanso completo');
      shareMonth(2027,1);
      const html=document.createElement('div');
      html.innerHTML=personalMonth(w.id,new Date('2027-01-07T10:00:00'));
      check([...html.querySelectorAll('.summary-line')].some(l=>l.textContent.includes('Libres completos')&&l.lastChild.textContent==='1 día'),'Solo días completos');
      const row=statsRows(2027,1,[w])[0];
      check(row.off===4&&row.fullOff===1,'Distinguir libres de Indra y completos');
      const vac={wid:w.id,date:'2027-01-01',to:'V'},prior={wid:w.id,date:'2026-12-31',to:'L'};
      const warns=changes=>testApp.workWarnings(changes).some(msg=>msg.includes('Vacaciones'));
      check(warns([vac])&&!warns([vac,prior]),'Vacaciones después de noche de diciembre');
      check(warns([{...vac,date:'2027-01-02'}]),'Vacaciones con servicio externo');
      check(warns([{...vac,date:'2027-01-03'}]),'Vacaciones después de servicio externo');
      check(warns([{...vac,date:'2027-01-03',to:'N'}]),'Noche anterior a vacaciones');
      s.external[0].end='00:00';
      check(!warns([{...vac,date:'2027-01-03'}]),'Salida justo al comenzar vacaciones');
      check(restCalendar(w.id)('2027-01-03')==='free','Salida a medianoche');
      s.plan={[k]:{w0:Array(20).fill('M'),w1:Array(20).fill('M')}};
      s.external=[];s.payM={};s.config.hoursByMonth={[k]:162};
      Object.assign(s.pay,{venc:false,jornada:50,ingreso:'2020-03-04',irpfFix:18.5,resp:true});
      const original=payCalc(2026,12).R;
      selectProfile('w1');
      check(s.pay.jornada===100&&s.pay.ingreso===''&&s.pay.irpfFix===15&&!s.pay.resp,'No arrastrar la nómina de otra ficha');
      check(statsRows(2026,12,s.workers).map(r=>r.extra).join()==='79,0','Estadísticas estables al cambiar de perfil');
      s.pay.jornada=75;s.pay.venc=true;
      check(payCalc(2026,12).i.tot===0,'Mes vencido de la segunda ficha');
      const copy=JSON.parse(JSON.stringify(await backup()));
      selectProfile(null);selectProfile('w0');
      check(!s.pay.venc&&s.pay.ingreso==='2020-03-04'&&s.pay.irpfFix===18.5&&payCalc(2026,12).R.liq===original.liq,'Recuperar parámetros propios');
      check(statsRows(2026,12,s.workers).map(r=>r.extra).join()==='79,38.5','Dos jornadas parciales');
      const messages=[];
      window.alert=msg=>messages.push(msg);window.confirm=()=>true;
      const bad=structuredClone(copy);bad.workers[0].payProfile.jornada=150;
      await restoreBackup(null,bad);
      check(messages.length===1&&messages.pop().includes('Se conserva'),'Rechazar jornadas inválidas');
      for(const mutate of [b=>b.pay.resp='false',b=>b.workers[0].payProfile.venc='false',
        b=>b.workers[0].travel={discount:-1},b=>b.workers[0].responsable='no']){
        const damaged=structuredClone(copy);mutate(damaged);
        await restoreBackup(null,damaged);
        check(messages.length===1&&s.me==='w0','No sustituir datos con ajustes dañados');
        messages.pop();
      }
      await restoreBackup(null,copy);
      const current=(await import(document.querySelector('script[type=module]').src)).S;
      check(!messages.length&&current.me==='w1'&&current.pay.venc&&current.pay.jornada===75,'Recuperación de ficha activa');
      selectProfile('w0');
      check(!current.pay.venc&&current.workers[0].responsable&&current.pay.jornada===50&&current.pay.ingreso==='2020-03-04','Recuperación de ficha secundaria');
    }''')
    click('[data-t=ajustes]')
    if not p.locator('[data-group=perfil][open]').count(): click('[data-group=perfil]>summary')
    p.select_option('[data-a=me]','w1')
    click('[data-t=nomina]')
    click('[data-panel=agreement]')
    assert p.input_value('[data-k=jornada]')=='75'
    p.evaluate('testApp.shareMonth(2031,1)')
    click('[data-t=inicio]')
    click('[data-t=nomina]')
    assert 'Las tablas del convenio' in p.inner_text('#view')
    p.select_option('[data-a=payperiod]', '2')
    assert p.input_value('[data-a=payperiod]')=='2'
    p.select_option('[data-a=payyear]', '2030')
    assert p.input_value('[data-a=payperiod]')=='2'
    assert 'Algo ha fallado' not in p.inner_text('#view')
    p.evaluate('''async()=>{
      const {S:s}=await import(document.querySelector('script[type=module]').src);
      const {swapSet,planSwap,undoSwap,undoLatest,monthlyEditor,previewImport,applyImport,closeSheet,shareMonth,backup,restoreBackup,referenceCode}=testApp;
      function check(ok,msg){if(!ok)throw Error(msg)}
      const k='2026-12',d=k+'-31',jan='2027-01-01',a=s.workers[0],b=s.workers[1],alerts=[];
      window.alert=msg=>{alerts.push(msg)};window.confirm=()=>true;
      s.plan={[k]:{w0:[...Array(30).fill(null),'M'],w1:[...Array(30).fill(null),'T']},'2027-01':{w0:['L'],w1:['N']}};
      s.external=[];s.history=[];s.swaps=[];s.edits=[];
      shareMonth(2026,12);
      a.excludedMonths=[];b.excludedMonths=[];
      check(!planSwap('cobertura','w0',d,'w1').ch.length,'Una cobertura no puede borrar otra jornada');
      s.plan[k].w1[30]='L';
      const changes=planSwap('cruce','w0',d,'w1',jan).ch;
      check(changes.length===4,'Cruce entre diciembre y enero');
      a.reference={};b.reference={};
      const swap={id:'cruce1',ts:Date.now(),type:'cruce',changes};
      s.swaps.push(swap);
      for(const c of changes)s.plan[c.date.slice(0,7)][c.wid][+c.date.slice(-2)-1]=c.to;
      check(swapSet().size===4,'Marcas de cambio');
      s.plan[k].w1[30]='T';
      undoSwap(swap.id);
      check(s.plan[k].w1[30]==='T'&&!swap.undone&&!swapSet().size,'Conservar edición posterior');
      s.plan[k].w1[30]='M';b.excludedMonths=[k];
      undoSwap(swap.id);
      check(s.plan[k].w1[30]==='M'&&!swap.undone,'Proteger turno oculto');
      b.excludedMonths=[];
      const team=s.workers;s.workers=team.filter(w=>w.id!=='w1');undoSwap(swap.id);s.workers=team;
      check(alerts.length===3&&!swap.undone,'Proteger fichas eliminadas');
      check(undoSwap(swap.id)&&swap.undone&&s.plan[k].w0[30]==='M'&&s.plan['2027-01'].w1[0]==='N'&&s.history.length===1,'Deshacer cruce completo');
      s.plan[k].w0=['M','T','L'];a.reference={[k]:{cells:['M','T','L'],imported:false}};
      const row=cells=>({months:[{year:2026,month:12,workers:[{profileId:a.id,name:a.name,cells,doubtful:[],reported:[]}]}]});
      previewImport(row(['N',null,null,'M']),'test.pdf',null,true);
      await confirmImport();
      check(s.plan[k].w0[0]==='M'&&s.plan[k].w0[3]==='M'&&referenceCode(a,k+'-02')==='T','Referencia anterior en importación parcial');
      previewImport(row(['N','L']),'test.pdf',null,true);
      check(window.__imp.changes.length===2&&window.__imp.changes.every(c=>!c.on),'Respetar selección al reimportar dos veces');
      closeSheet();
      monthlyEditor('w0',k);
      document.querySelector('[data-brush="T"]').click();
      document.querySelector('#plan-days [data-index="0"]').click();
      document.querySelector('#plan-base').click();
      check(s.plan[k].w0[0]==='T'&&referenceCode(a,k+'-01')==='T','Definir como original');
      check(undoLatest()&&s.plan[k].w0[0]==='M'&&referenceCode(a,k+'-01')==='M','Recuperar también la referencia');
      const copy=JSON.parse(JSON.stringify(await backup()));
      alerts.length=0;
      for(const mutate of [b=>b.swaps[0].changes[0].date='2026-02-31',b=>b.edits=[{changes:[null]}],
        b=>b.lastAction={changes:[{wid:'w0',date:d}]},b=>b.workers[0].reference[k].kept=[40],
        b=>b.tasks=[{id:'a',title:'Test',sub:[null]}],b=>b.tasks=[{id:'b',title:'Test',photos:{}}],
        b=>b.tasks=[{id:'c',title:'Test',due:42}]]){
        const bad=structuredClone(copy);mutate(bad);await restoreBackup(null,bad);
        check(alerts.pop()?.includes('Se conserva'),'Rechazar historial dañado');
      }
      await restoreBackup(null,copy);
      check(!alerts.length&&JSON.parse(localStorage.gs_v1).swaps[0].undone,'Cargar historial válido');
    }''')
    p.evaluate("""async()=>{
      const {S}=await import(document.querySelector('script[type=module]').src);
      testApp.shareMonth(2028,2);
      S.workers=S.workers.slice(0,2);S.config.holidays=[];S.config.weekendIsFestive=true;S.pay.festCrit='natural';
      S.workers[0].name='Nombre Uno Apellido';
      S.workers[1].name='Nombre Dos Apellido';
      S.workers.forEach(w=>w.excludedMonths=[]);
      S.plan['2028-02']={w0:['M','N','L','T','V','N12',...Array(22).fill(null),'D12'],w1:Array(29).fill('M')};
    }""")
    with p.expect_download() as downloaded:
        p.evaluate('testApp.exportPDF()')
    data=downloaded.value.path().read_bytes()
    assert data.startswith(b'%PDF')
    parsed=p.evaluate("""async data=>{
      pdfjsLib.GlobalWorkerOptions.workerSrc='pdf.worker.min.js';
      const {S}=await import(document.querySelector('script[type=module]').src);
      const doc=await pdfjsLib.getDocument({data:new Uint8Array(data)}).promise;
      const page=await doc.getPage(1),height=page.getViewport({scale:1}).height;
      const items=(await page.getTextContent()).items.map(it=>({x:it.transform[4],y:height-it.transform[5],w:it.width,str:it.str}));
      return testApp.parseAllPages([items],S.shifts.map(s=>s.code),S.shifts);
    }""",list(data))

    assert not parsed['skipped'] and len(parsed['months'])==1
    feb=parsed['months'][0]
    assert (feb['year'],feb['month'],feb['days'])==(2028,2,29)
    one,two=feb['workers']
    assert [one['name'],two['name']]==['Nombre Uno Apellido','Nombre Dos Apellido']
    assert one['cells']==['M','N','L','T','V','N12']+[None]*22+['D12']
    assert two['cells']==['M']*29
    assert one['reported']==[48,16,5] and two['reported']==[232,0,64]
    # Servicio externo entre años y calendario personal.
    p.evaluate("""async()=>{
      const {S:s}=await import(document.querySelector('script[type=module]').src);
      window.alert=t=>window.lastWarning=t;window.confirm=()=>true;
      testApp.closeSheet();
      s.workers=['Uno','Dos'].map((name,i)=>({name,id:'w'+i,service:s.service,color:'#4080f0'}));
      testApp.selectProfile('w0');
      s.plan={};s.external=[];s.payM={};s.pay.venc=true;
      s.icsExternal=s.icsTasks=true;
      s.tasks=[{owner:'w0',title:'Á'.repeat(60)+', uno; dos'},{title:'Compartida'},
        {title:'Ajena',owner:'w1'},{title:'Finalizada',done:true},
        {title:'Incidente',kind:'Incidencias'},{title:'Inválida',due:'2026-02-31T12:30'}]
        .map((item,i)=>({id:'t'+i,due:'2026-12-31T23:45',...item}));
      testApp.outsideEdit(null,'2026-12-31');
    }""")
    for date,start,end in [('2026-12-31','22:00','02:00'),('2027-01-01','01:00','03:00')]:
        p.fill('#job-name','Externo')
        p.fill('#job-date',date)
        p.fill('#job-start',start)
        p.fill('#job-end',end)
        click('#job-form button.sp')
        if date=='2026-12-31':
            assert p.evaluate("testApp.payCalc(2027,1).i.ext")==4
            p.evaluate("testApp.outsideEdit(null,'2027-01-01')")
    assert p.is_visible('#job-form') and p.evaluate("!!window.lastWarning")
    p.evaluate('testApp.closeSheet()')
    with p.expect_download() as downloaded:
        p.evaluate('testApp.exportICS()')
    raw=downloaded.value.path().read_bytes()
    cal=raw.replace(b'\r\n ',b'').decode()
    assert cal.count('BEGIN:VEVENT')==3, cal
    assert 'DTEND;TZID=Europe/Madrid:20270101T020000' in cal
    assert 'DTEND;TZID=Europe/Madrid:20270101T001500' in cal
    assert 'Compartida' in cal and 'Á'*60+r'\, uno\; dos' in cal
    assert all(len(line)<=75 for line in raw.split(b'\r\n'))
    p.evaluate("window.confirm=()=>false;testApp.fuelLog('2026-12')")
    p.fill('#gas-entry [name=litres]','23')
    for button in ['#gas-prev','#gas-next','#planner-return']:
        click(button)
        assert p.input_value('#gas-entry [name=litres]')=='23'
    p.evaluate("""async()=>{
      window.confirm=()=>true;testApp.closeSheet();
      const {S:s}=await import(document.querySelector('script[type=module]').src);
      s.workers[0].travel={station:11,municipality:'1',label:'Anterior'};
      testApp.fuelSettings();
    }""")
    p.route('**/search?q=*',lambda r:r.fulfill(json={'data':{'results':[dict(type='municipality',name='Nuevo',code='2',detail='X')]}}))
    p.route('**/stations/cheapest?*',lambda r:r.abort())
    p.fill('#town-query','Nuevo')
    click('#town-search')
    p.select_option('#town-list select','2')
    p.wait_for_function("document.querySelector('#station-status').textContent.includes('No se pudo')")
    assert p.input_value('#drive-form [name=station]')==''
    p.evaluate("document.querySelector('#drive-form').requestSubmit()")
    assert p.is_visible('#drive-form')
    p.evaluate('testApp.closeSheet()')
    # Dos perfiles con la misma estación deben poder actualizarse seguidos.
    p.route('**/stations/11',lambda route:route.fulfill(json={'meta':{},'data':{
        'id':11,'brand':{'slug':'repsol'},'prices_updated_at':'2026-12-14T08:00:00Z',
        'fuels':[{'fuel':'gasoline_95','price':1.51}]}}))
    assert p.evaluate("""async()=>{
      const {S:s}=await import(document.querySelector('script[type=module]').src);
      for(const w of s.workers){
        w.travel={station:11};testApp.selectProfile(w.id);
        await testApp.requestFuel();
      }
      return s.workers.map(w=>w.travel.quote?.price);
    }""")==[1.51,1.51]
    # Primera carga real desde la revisión de fichas, sin identidad preseleccionada.
    p.evaluate("""async()=>{
      const {S:s}=await import(document.querySelector('script[type=module]').src);
      window.confirm=()=>true;
      s.workers=[];s.me=null;s.plan={};s.external=[];s.payM={};s.pay.venc=false;
      window.reviewSample=()=>testApp.previewImport({months:[11,12].map(month=>({
        month,year:2026,workers:['Alba Lago','Bruno Valle'].map(name=>({
          name,cells:['M','L'],reported:[],doubtful:[]
        }))
      }))},'demo.pdf',null);
      reviewSample();
    }""")
    click('#review-next')
    assert p.is_disabled('#imok') and p.input_value('#import-me')==''
    assert p.locator('#import-me option').count()==3
    waylet='#import-profile [name=discount]'
    p.select_option('#import-me',index=1)
    assert p.is_disabled('#imok') and p.input_value(waylet)=='0,00'
    p.select_option('#import-role','yes')
    p.fill(waylet,'20')
    assert p.is_disabled('#imok')
    p.fill(waylet,'0,20')
    click('#imok')
    p.wait_for_selector('#sheet',state='hidden')
    def my_settings():
        return p.evaluate("""async()=>{
          const {S:s}=await import(document.querySelector('script[type=module]').src);
          const w=s.workers.find(w=>w.id===s.me);
          return [s.workers.length,w.name,w.responsable,s.pay.resp,
            testApp.payCalc(2026,12).R.lines.some(l=>l.label.includes('Responsable de equipo')),w.travel?.discount];
        }""")
    alba=[2,'Alba Lago',True,True,True,0.2]
    assert my_settings()==alba, my_settings()
    for cancel in [True,False]:
        p.evaluate('reviewSample()')
        click('#review-next')
        p.select_option('#import-me',index=2)
        assert p.input_value(waylet)=='0,00'
        p.select_option('#import-role','no')
        p.fill(waylet,'0.125')
        if cancel:
            click('#sheetbox .row [data-a=close]')
            assert my_settings()==alba
        else:
            click('#imok')
            assert my_settings()==[2,'Bruno Valle',False,False,False,0.125]
    p.evaluate("testApp.fuelSettings()")
    p.fill('#drive-form [name=discount]','0,15')
    click('#drive-form button:not([type])')
    assert my_settings()[-1]==0.15
    p.evaluate("testApp.fuelLog()")
    assert p.input_value('#gas-entry [name=discount]')=='0.15'
    p.evaluate("""async()=>{
      testApp.closeSheet();
      const {S:s}=await import(document.querySelector('script[type=module]').src);
      testApp.selectProfile(s.workers[0].id);
    }""")
    assert my_settings()==alba
    result=p.evaluate('''async()=>{
      const {S:s}=await import(document.querySelector('script[type=module]').src);
      const [a,b]=s.workers;
      s.plan={};s.payM={};s.external=[];s.rotations={};
      delete b.payProfile;
      a.travel={logs:[]};b.travel={discount:.25};s.pay.resp=false;
      a.responsable=false;b.responsable=true;
      const merged=testApp.mergedProfiles(a.id,b.id);
      const person=merged.next.workers[0];
      a.travel.discount=0;
      const zero=testApp.mergedProfiles(a.id,b.id);
      return [person.travel.discount,person.responsable,merged.next.pay.resp,
        zero.next.workers[0].travel.discount,zero.notices.some(n=>n.includes('Waylet'))];
    }''')
    assert result==[0.25,False,False,0,True],result
    assert not errors, errors
    from journeys import check_journeys
    check_journeys(browser,root,f'http://127.0.0.1:{server.server_port}/')
    offline = browser.new_page()
    offline.on('pageerror', lambda e: errors.append(str(e)))
    offline.goto(f'http://127.0.0.1:{server.server_port}/')
    offline.wait_for_function('async () => !!(await navigator.serviceWorker.getRegistration())?.active', timeout=15000)
    offline.wait_for_function('navigator.serviceWorker.controller?.state === "activated"', timeout=10000)
    # El navegador puede mantener red en el service worker. Desconectar también el servidor.
    server.shutdown()
    server.server_close()
    offline.context.set_offline(True)
    response = offline.goto(f'http://127.0.0.1:{server.server_port}/?offline-test=1')
    assert response.from_service_worker
    offline.wait_for_selector('[data-a=start-backup]')
    assert not errors, errors
    # Guardar y abrir registros sin conexión, con bloqueo de pantalla.
    offline.set_default_timeout(10000)
    offline.click('[data-t=tareas]')
    offline.click('[data-sv=new]')
    offline.fill('#tt','Registro sin conexión')
    offline.select_option('#tk','Incidencias')
    offline.click('#tsv')
    offline.click('[data-t=ajustes]')
    def open_security():
        if not offline.locator('[data-group=copias][open]').count():
            offline.click('[data-group=copias] > summary')
        offline.click('[data-a=pin]')
    open_security()
    offline.fill('#new-pin','0147')
    offline.fill('#repeat-pin','0147')
    offline.click('#secret-form button')
    offline.wait_for_selector('#sheet',state='hidden')
    assert offline.reload().from_service_worker
    offline.wait_for_selector('#lock')
    assert offline.evaluate("document.querySelector('#tabs').inert")
    offline.fill('#pin','0147')
    offline.click('#unlock')
    offline.wait_for_selector('#lock',state='hidden')
    offline.click('[data-t=tareas]')
    assert offline.inner_text('.task-open strong')=='Registro sin conexión'
    offline.click('[data-t=ajustes]')
    open_security()
    offline.fill('#old-pin','0147')
    offline.once('dialog',lambda dialog:dialog.accept())
    offline.click('#secret-form button[value=remove]')
    offline.wait_for_selector('#sheet',state='hidden')
    assert offline.reload().from_service_worker
    offline.wait_for_selector('#tabs button')
    assert offline.is_hidden('#lock') and offline.evaluate('!JSON.parse(localStorage.gs_v1).pinHash')
    assert not errors,errors
    print('Guardar, recargar, desbloquear y recuperar una incidencia sin conexión OK')
    browser.close()
print('Interfaz, copia, cuadrante y nómina OK')
