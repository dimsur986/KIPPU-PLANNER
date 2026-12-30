import subprocess, time, json, sys
from playwright.sync_api import sync_playwright
root = sys.argv[1] if len(sys.argv) > 1 else 'dist'
from util import serve_root
srv,U=serve_root(root)
R=[]
def check(n, v): R.append(bool(v)); print(('LULUS ' if v else 'GAGAL ') + n, flush=True)
def fresh(b, answer=True):
    pg=b.new_context(service_workers='block').new_page(); pg.set_default_timeout(5000)
    pg.on('dialog', lambda d: d.accept() if answer else d.dismiss()); pg.goto(U); pg.wait_for_selector('html[data-ready]'); return pg
def reload(pg): pg.wait_for_timeout(300); pg.reload(); pg.wait_for_selector('html[data-ready]')
def grup(pg):
    pg.evaluate("document.querySelector('dialog')?.close();switchTab('profile')"); pg.click('#cloud-card >> text=Gear grup'); pg.click('dialog >> text=Tambah dari trip aktif'); pg.wait_for_timeout(300)
    return pg.evaluate("[group.length, group.filter(r=>!r.worn).reduce((n,r)=>n+r.weight,0), group.reduce((n,r)=>n+r.weight,0)]")
B={'schemaVersion':2,'gear':[{'id':'b','name':'Barang B','weight':10,'type':'base','category':'Packs'}],'trips':[{'id':'tb','name':'B','items':['b']}],'group':[{'name':'Grup B','weight':1,'who':'B'}]}
def A(b):
    pg=fresh(b); grup(pg)
    pg.evaluate("IDBObjectStore.prototype._p=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(){IDBObjectStore.prototype.put=this._p;throw new Error('quota')};0")
    pg.set_input_files('#import-file',{'name':'b.json','mimeType':'application/json','buffer':json.dumps(B).encode()}); pg.wait_for_timeout(600)
    pg.evaluate("document.querySelector('dialog')?.close();document.getElementById('theme-toggle').click();togglePacked('g2')"); reload(pg); reload(pg)
    check('A import gagal tidak tersimpan', pg.evaluate("[state.gear.length,group.length,state.dark,!!state.trips[0].items[0].packed]")==[6,6,True,True])
    pg.set_input_files('#import-file',{'name':'b.json','mimeType':'application/json','buffer':json.dumps(B).encode()}); pg.wait_for_timeout(600); reload(pg)
    check('A import sukses', pg.evaluate("[state.gear.length,group.length]")==[1,1])
def Btest(b):
    pg=fresh(b); check('B awal', grup(pg)==[6,2090,2650]); check('B tambah ulang', grup(pg)==[6,2090,2650])
    pg.evaluate("group.find(r=>r.src.includes(':g2:')).who='Ani';removeFromTrip('g6')"); check('B air dikeluarkan', grup(pg)==[5,590,1150])
    check('B pembawa tetap', pg.evaluate("group.some(r=>r.who==='Ani')"))
    pg.evaluate("changeQty('g2',1);changeQty('g2',1)"); check('B qty 3', grup(pg)[0]==7); pg.evaluate("changeQty('g2',-1);changeQty('g2',-1)"); check('B qty 1', grup(pg)==[5,590,1150])
    pg.evaluate("toggleExcluded('g3')"); check('B simulasi tidak masuk grup', grup(pg)==[5,590,1150])
    pg.evaluate("resetSimulation();activeTrip().items=[]"); check('B trip kosong', grup(pg)[0]==0)
def C(b):
    pg=fresh(b); grup(pg); i=pg.locator('dialog input').first
    for n,ok in [(79,True),(80,True),(81,False)]:
        i=pg.locator('dialog input').first; i.fill('x'*n); i.dispatch_event('change'); pg.wait_for_timeout(200)
        check(f'C pembawa {n}', (pg.evaluate('group[0].who.length')==n)==ok)
    pg.evaluate("document.querySelector('dialog').close()")
    for v,g in [('999.9',999900),('1000',1000000),('1000.1',1000000),('5000',1000000),('-1',1000000),('abc',1000000),('1e3',1000000),('',0)]:
        pg.evaluate(f"setTarget({v!r})"); check(f'C target {v!r}', pg.evaluate('activeTrip().targetBase||0')==g)
    pg.evaluate("toggleUnit();setTarget('2204');toggleUnit()"); check('C imperial', pg.evaluate('activeTrip().targetBase')==999717)
    pg.evaluate("toggleUnit();setTarget('2205');toggleUnit()"); check('C imperial lewat batas', pg.evaluate('activeTrip().targetBase')==999717)
    reload(pg); check('C tidak baca saja', pg.evaluate('!readOnly'))
    # data lama yang telanjur invalid
    pg.evaluate("(async()=>{await appStore.idle();await KippuStore.read();const s=JSON.parse(JSON.stringify(state));s.trips[0].targetBase=5e6;await KippuStore.write({state:s,group})})()"); reload(pg)
    pg.click('#repair'); pg.wait_for_timeout(600); reload(pg); check('C pemulihan data invalid', pg.evaluate('!readOnly && !activeTrip().targetBase && state.gear.length===6'))
def D(b):
    for ident,name in [('g1','KIPPU Hop 25 (Demo Spec)'),('qr_123','KIPPU Hop 25 (Batch 01)')]:
        s=fresh(b); s.evaluate(f"state.gear.push({{id:'{ident}',name:'{name}',weight:385,type:'base',category:'Packs'}},{{id:'me',name:'Tas saya',weight:385,type:'base',category:'Packs'}});activeTrip().items.push({{id:'{ident}',qty:1}},{{id:'me',qty:1}});toggleExcluded('g2');navigator.clipboard.writeText=t=>(window.link=t,Promise.resolve());switchTab('profile')")
        s.click('#cloud-card >> text=Bagikan pack list'); s.click('dialog >> text=Salin tautan'); s.wait_for_function('window.link'); link=s.evaluate('window.link')
        r=fresh(b); r.goto(link); r.wait_for_selector('dialog >> text=Salin ke koleksi saya')
        check(f'D {ident} label simulasi', 'SIMULASI' in r.inner_text('dialog'))
        r.click('dialog >> text=Salin ke koleksi saya'); r.wait_for_timeout(500); r.goto(U); r.wait_for_selector('html[data-ready]')
        check(f'D {ident} Hop 25 tidak masuk', r.evaluate("!state.gear.some(g=>g.name.includes('Hop 25')) && state.gear.some(g=>g.name==='Tas saya')"))
def E(b):
    for gid,exp in [('g2',[155,560,1820,1975,2535]),('g6',[270,560,320,590,1150])]:
        s=fresh(b); s.evaluate(f"navigator.clipboard.writeText=t=>(window.link=t,Promise.resolve());switchTab('pack');toggleExcluded('{gid}')")
        f=lambda g: f'{g/1000:.2f} kg' if g>=1000 else f'{g} g'
        scr=[s.inner_text('#'+i) for i in ('stat-base-weight','legend-worn','legend-consumable','stat-total-weight','stat-skin')]; s.wait_for_timeout(500); scr[0]=s.inner_text('#stat-base-weight')
        check(f'E {gid} layar', scr==[f(x) for x in exp]); check(f'E {gid} progres 0/5', '0/5' in s.inner_text('#pack-progress-text'))
        check(f'E {gid} grafik', f(exp[0]) in s.inner_text('#donut') or f(exp[0]) in s.inner_html('#donut'))
        check(f'E {gid} tiga terberat', ('Wind' in s.inner_text('#top-heavy'))==(gid!='g2'))
        s.evaluate('copyTicketText()'); s.wait_for_timeout(200); t=s.evaluate('window.link'); check(f'E {gid} teks', 'SIMULASI' in t and f(exp[3]) in t and f(exp[4]) in t)
        s.evaluate("switchTab('profile')"); s.click('#cloud-card >> text=Bagikan pack list'); s.click('dialog >> text=Salin tautan')
        s.wait_for_function('window.link'); r=fresh(b); r.goto(s.evaluate('window.link')); r.wait_for_selector('dialog >> text=Salin ke koleksi saya'); r.click('dialog >> text=Salin ke koleksi saya'); r.wait_for_timeout(500)
        check(f'E {gid} penerima', r.evaluate("(()=>{const x=getTripStats(state.trips.at(-1));return [x.base,x.worn,x.consumable,x.total,x.skinOut]})()")==exp)
def F(b):
    pg=fresh(b); grup(pg); pg.evaluate("document.querySelector('dialog').close();removeFromTrip('g6')")
    pg.evaluate("IDBObjectStore.prototype._p=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(){IDBObjectStore.prototype.put=this._p;throw new Error('quota')};0")
    pg.evaluate('resetDemoData()'); reload(pg); check('F reset gagal tidak mengubah', pg.evaluate('activeTrip().items.length')==5)
    pg.evaluate('resetDemoData()'); reload(pg); check('F reset sukses', pg.evaluate('[state.gear.length,activeTrip().items.length,group.length]')==[6,6,6])
    pg.evaluate("group.length=0;persist()"); pg.wait_for_timeout(300)
    pg.evaluate("(()=>{window.prompt=()=>'1';restoreBackup()})()"); reload(pg); check('F pulihkan data dan grup', pg.evaluate('group.length')==6)
    pg.evaluate("state.trips=state.trips.filter(t=>t.id!=='t1');state.activeTripId='t2';persist()"); pg.evaluate("switchTab('profile')"); pg.click('#cloud-card >> text=Gear grup'); pg.click('dialog >> text=Hapus baris dari trip terhapus'); reload(pg); check('F baris trip terhapus', pg.evaluate('group.length')==0)
def G(b):
    d={'schemaVersion':2,'gear':[{'id':'g1','name':'KIPPU Hop 25 (Demo Spec)','weight':385,'type':'base','category':'Packs'},{'id':'me','name':'Tas saya','weight':385,'type':'base','category':'Packs'}],'trips':[{'id':'t','name':'T','items':['g1','me']}]}
    file={'name':'x.json','mimeType':'application/json','buffer':json.dumps(d).encode()}
    pg=fresh(b,False); pg.set_input_files('#import-file',file); pg.wait_for_timeout(500); reload(pg); check('G impor dibatalkan', pg.evaluate('state.gear.length')==6)
    pg=fresh(b); pg.set_input_files('#import-file',file); pg.wait_for_timeout(500); reload(pg); check('G impor lama dibersihkan', pg.evaluate('[state.gear.map(g=>g.id).join(),state.trips[0].items.length]')==['me',1])
with sync_playwright() as p:
    b=p.chromium.launch()
    for f in (A,Btest,C,D,E,F,G):
        try: f(b)
        except Exception as e: check(f'{f.__name__} berhenti: {str(e).splitlines()[0][:80]}', False)
    b.close()
srv.terminate(); print(sum(R),'lulus /',len(R)); sys.exit(0 if all(R) else 1)
