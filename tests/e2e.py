import os,tempfile
import subprocess, time, json, sys
from playwright.sync_api import sync_playwright
root = sys.argv[1] if len(sys.argv) > 1 else 'dist'
from util import serve_root
srv,U=serve_root(root)
R = {}
def check(n, v): R[n] = bool(v); print(('LULUS ' if v else 'GAGAL ') + n)
try:
  with sync_playwright() as p:
    b = p.chromium.launch()
    for w, scheme in [(360,'light'),(430,'dark')]:
      c = b.new_context(viewport={'width':w,'height':800}, color_scheme=scheme); pg = c.new_page(); errs=[]; ext=[]
      pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('request', lambda r: r.url.startswith('http') and 'localhost' not in r.url and ext.append(r.url))
      pg.on('dialog', lambda d: d.accept())
      pg.goto(U); pg.wait_for_selector('html[data-ready]')
      st = lambda t: pg.evaluate(f"(()=>{{const s=getTripStats(state.trips.find(x=>x.id==='{t}'));return [s.base,s.worn,s.consumable,s.total,s.skinOut,s.count]}})()")
      check(f'{w} seed 6 gear 2 trip', pg.evaluate('[state.gear.length,state.trips.length]')==[6,2])
      check(f'{w} angka t1', st('t1')==[270,560,1820,2090,2650,6]); check(f'{w} angka t2', st('t2')==[180,560,0,180,740,3])
      pg.evaluate("switchTab('pack');toggleExcluded('g2')"); check(f'{w} simulasi', st('t1')[:5]==[155,560,1820,1975,2535])
      pg.evaluate('shareActiveTrip()'); pg.wait_for_selector('#tk-canvas'); pg.wait_for_timeout(500)
      check(f'{w} PNG story', pg.evaluate("[tk_w=document.getElementById('tk-canvas').width,document.getElementById('tk-canvas').height]")==[1080,1920])
      pg.select_option('#tk-format','feed'); check(f'{w} PNG feed', pg.evaluate("document.getElementById('tk-canvas').height")==1350)
      pg.evaluate('closeModals();resetSimulation()'); check(f'{w} batal', st('t1')[0]==270)
      pg.evaluate("toggleExcluded('g2');applySimulation()"); check(f'{w} terapkan', st('t1')[0]==155 and pg.evaluate('state.gear.length')==6)
      pg.click('#toast button'); check(f'{w} urungkan', st('t1')[0]==270)
      check(f'{w} tanpa scroll horizontal', pg.evaluate('document.documentElement.scrollWidth<=innerWidth'))
      pg.evaluate('simulateQrScan()'); pg.wait_for_timeout(500); check(f'{w} kamera gagal tanpa tambah barang', pg.evaluate('state.gear.length')==6)
      pg.evaluate("document.querySelector('dialog').close()")
      pg.evaluate('navigator.serviceWorker.ready'); c.set_offline(True); pg.reload(); pg.wait_for_timeout(700)
      check(f'{w} offline', pg.evaluate('typeof state!=="undefined" && state.gear.length===6'))
      check(f'{w} tanpa request eksternal', not ext); check(f'{w} tanpa error JS', not errs); errs and print(errs)
      c.close()
    # migrasi data lama
    c = b.new_context(); pg = c.new_page(); msgs=[]
    pg.on('dialog', lambda d: (msgs.append(d.message), d.accept()))
    old={'schemaVersion':2,'activeTripId':'t1','gear':[{'id':'g1','name':'KIPPU Hop 25 (Demo Spec)','weight':385,'type':'base','category':'Packs'},{'id':'g_1','name':'Tas pribadi','weight':385,'type':'base','category':'Packs'}],'trips':[{'id':'t1','name':'A','items':['g1','g_1']}]}
    c.add_init_script(f"localStorage.getItem('kippu_planner_mvp_v1')||localStorage.setItem('kippu_planner_mvp_v1',{json.dumps(json.dumps(old))})")
    pg.goto(U); pg.wait_for_selector('html[data-ready]'); pg.reload(); pg.wait_for_selector('html[data-ready]')
    check('migrasi: sumber lama tidak dihapus', 'Hop 25' in pg.evaluate("localStorage.getItem('kippu_planner_mvp_v1')"))
    check('migrasi: contoh hilang, barang pribadi tetap', pg.evaluate('state.gear.map(g=>g.id).join()')=='g_1' and pg.evaluate('state.trips[0].items.length')==1)
    check('migrasi: ditawarkan sekali', len(msgs)==1)
    check('migrasi: cadangan ada', pg.evaluate("KippuStore.snaps('getAllKeys').then(a=>a.some(k=>k.includes('sebelum_bersih')))"))
    pg.evaluate("IDBObjectStore.prototype.put=()=>{throw new Error('quota')};toggleUnit()"); pg.wait_for_timeout(300); check('kuota penuh: pesan gagal', 'Belum tersimpan' in pg.inner_text('#toast'))
    pg2=c.new_page(); pg2.goto(U); pg.reload(); pg.wait_for_timeout(500); pg2.evaluate('toggleUnit()'); pg.evaluate("document.getElementById('theme-toggle').click()"); pg.wait_for_timeout(300)
    check('dua tab: konflik ditolak', 'tab lain' in pg.inner_text('#toast'))
    c=b.new_context(); pg=c.new_page(); pg.on('dialog',lambda d:d.accept()); pg.goto(U); pg.wait_for_selector('html[data-ready]')
    for w,badge in [(4999,True),(5000,True),(5001,False)]:
      pg.evaluate(f"state.gear=[{{id:'z',name:'z',weight:{w},type:'base',category:'Packs'}}];state.trips.forEach(t=>t.items=[]);state.trips[0].items=[{{id:'z',qty:1}}];state.activeTripId=state.trips[0].id;switchTab('pack')")
      check(f'batas {w} g', pg.is_visible('#stat-ul-badge')==badge)
    pg.evaluate("toggleUnit()"); check('imperial 5001 g = 11.03 lb', '11.03 lb' in pg.inner_text('#view-pack'))
    pg.evaluate("toggleUnit();setGroupRaw(JSON.stringify([{name:'Tenda',weight:900,who:'A'}]));persist()"); pg.wait_for_timeout(400); pg.reload(); pg.wait_for_selector('html[data-ready]')
    check('reload: data dan grup tersimpan', pg.evaluate('[state.gear.length,group.length]')==[1,1])
    pg.evaluate("switchTab('trips')"); check('penanda aktif', 'Aktif' in pg.inner_text('#trips-list'))
    pg.evaluate("switchTab('locker')"); pg.select_option('#locker-filter','t:worn'); check('filter Locker', pg.inner_text('#locker-list').strip()=='')
    c=b.new_context(); pg=c.new_page(); pg.goto(U); pg.wait_for_selector('html[data-ready]'); pg.evaluate('shareActiveTrip()'); pg.wait_for_timeout(800)
    g=b.new_context(); q=g.new_page(); q.goto(U); q.wait_for_selector('html[data-ready]'); q.evaluate("switchTab('profile')")
    add=lambda: (q.click('#cloud-card >> text=Gear grup'), q.click('dialog >> text=Tambah dari trip aktif'), q.wait_for_timeout(300))
    add(); n=q.evaluate('group.length'); q.evaluate("document.querySelector('dialog').close()"); add()
    check('grup: trip sama tidak ganda', n==6 and q.evaluate('group.length')==6)
    check('grup: label berat', 'di tas' in q.inner_text('dialog') and 'termasuk dikenakan' in q.inner_text('dialog'))
    q.click('dialog >> text=Kirim ke anggota'); q.wait_for_timeout(500)
    q.evaluate("navigator.clipboard.writeText=t=>{window.link=t;return Promise.resolve()}"); q.click('dialog >> text=Salin tautan'); q.wait_for_function('window.link'); link=q.evaluate('window.link')
    r=b.new_context().new_page(); r.goto(link); r.wait_for_selector('dialog >> text=Pratinjau grup kiriman')
    check('grup: pratinjau tanpa mengubah', r.evaluate('group.length')==0)
    r.click('dialog >> text=Ganti daftar saya'); r.wait_for_timeout(400); r.goto(U); r.wait_for_selector('html[data-ready]')
    check('grup: diterima dan tersimpan', r.evaluate('group.length')==6)
    import base64
    for f in ['story','feed']:
      pg.select_option('#tk-format',f); open(os.path.join(tempfile.gettempdir(),f'kippu-{os.getpid()}-{f}.png'),'wb').write(base64.b64decode(pg.evaluate("document.getElementById('tk-canvas').toDataURL().split(',')[1]")))
    b.close()
finally: srv.terminate()
print(sum(R.values()), 'lulus /', len(R)); sys.exit(0 if all(R.values()) else 1)
