"""python tests/release.py <deploy>  (Python Playwright, Chromium)"""
import os,sys,json,struct,base64
from upgrade_check import Quiet,ThreadingHTTPServer,Thread,partial,sync_playwright,go
def save(p):
    p.evaluate('appStore.idle()')
def db(p):
    return p.evaluate("""async()=>{const o=indexedDB.open('kippu');return await new Promise((ok,no)=>{o.onsuccess=()=>{const db=o.result,tx=db.transaction(['kv','snapshots']),a=tx.objectStore('kv').get('main'),b=tx.objectStore('snapshots').getAllKeys();tx.oncomplete=()=>{db.close();ok([a.result,b.result])};tx.onabort=()=>no(tx.error)}})}""")
def snapshots(p):
    p.evaluate("state.gear[0].name='Barang pribadi';KippuSyncGroup();group[0].who='Rina';persist()")
    start=db(p)
    for kind in ['snapshots','kv','abort']:
        p.evaluate("""kind=>{window.injection=false;const put=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(...args){
        if(this.name!==(kind==='abort'?'kv':kind))return put.apply(this,args);
        IDBObjectStore.prototype.put=put; window.injection=true;
        if(kind==='abort'){const v=put.apply(this,args);this.transaction.abort();return v}
        throw new DOMException('quota','QuotaExceededError')}}""",kind)
        p.evaluate('resetDemoData()')
        assert p.evaluate('injection') and db(p)==start
    p.evaluate('resetDemoData()')
    reset=db(p)
    assert len(reset[1])==1 and reset[0]['state']!=start[0]['state']
    for js in ["window.prompt=()=>null","window.prompt=()=>'1';window.confirm=()=>false"]:
        p.evaluate(js+';restoreBackup()')
        assert db(p)==reset
    for n in range(4):
        p.evaluate("window.prompt=()=>'1';window.confirm=()=>true;restoreBackup()")
        p.reload()
        p.wait_for_selector('html[data-ready]')
        rec,keys=db(p)
        expect=(start if n%2==0 else reset)[0]
        assert rec['state']==expect['state'] and rec['group']==expect['group'] and len(keys)==n+2 and rec['rev']==reset[0]['rev']+n+1
    print('LULUS rollback, batal pilih dan konfirmasi, 4 pemulihan bergantian dengan reload')
def group_ui(p):
    accept=[False]
    seen=[]
    def decide(d):
        seen.append(d.message)
        d.accept() if accept[0] else d.dismiss()
    p.on('dialog',decide)
    p.evaluate("switchTab('profile')")
    p.click('#cloud-card >> text=Gear grup')
    add='dialog >> text=Tambah dari trip aktif'
    p.click(add)
    p.locator('dialog input').first.fill('Rina')
    p.locator('dialog input').first.blur()
    save(p)
    p.evaluate("document.querySelector('dialog').close();removeFromTrip('g2')")
    save(p)
    start=db(p)
    p.click('#cloud-card >> text=Gear grup')
    p.click(add)
    save(p)
    assert 'Rina' in seen[-1] and db(p)==start
    accept[0]=True
    p.click(add)
    save(p)
    assert len(db(p)[0]['group'])==5 and not any(x['who']=='Rina' for x in db(p)[0]['group'])
    print('LULUS pembatalan dan persetujuan hapus penugasan via dialog')
def mobile(p):
    failures=[]
    for width in (360,430):
        p.set_viewport_size(dict(width=width,height=800))
        for n in (10,100,300):
            p.evaluate("""n=>{state.gear=Array.from({length:n},(_,i)=>({id:'x'+i,name:'Perlengkapan '+i,weight:55,type:'base',category:'Packs'}));state.trips=[activeTrip()]; activeTrip().items=state.gear.map(g=>({id:g.id,qty:1,packed:false,typeOverride:null}));render();return persist()}""",n)
            for dark in (False,True):
                if p.evaluate('state.dark')!=dark:p.click('#theme-toggle')
                assert p.evaluate("document.documentElement.classList.contains('dark')")==dark
                for tab in ['pack','locker','profile','trips']:
                    size=p.evaluate('t=>{switchTab(t);return document.documentElement.scrollWidth}',tab)
                    if size>width:failures.append((width,n,dark,tab,size))
    print('48 pemeriksaan lebar halaman, overflow',failures)
    assert not failures
def tickets(p):
    p.evaluate("""()=>{window.texts=[];const proto=CanvasRenderingContext2D.prototype;const draw=proto.fillText;
      proto.fillText=function(...a){if(this.canvas.id==='tk-canvas')window.texts.push([a[0],a[1],a[2]]);return draw.apply(this,a)};
      switchTab('pack');toggleExcluded('g6');activeTrip().name='Pendakian lintas gunung bersama komunitas ultralight Indonesia menuju puncak dan kembali ke titik awal';return shareActiveTrip()}""")
    assert p.evaluate("simulating(activeTrip()) && getTripStats(activeTrip()).total===590")
    png=p.evaluate("""()=>{const c=document.createElement('canvas');c.width=120;c.height=60;c.getContext('2d').fillRect(0,0,120,60);return c.toDataURL().split(',')[1]}""")
    p.set_input_files('#tk-photo',dict(name='foto.png',mimeType='image/png',buffer=base64.b64decode(png)))
    p.wait_for_function('!!ticketPhoto')
    missing=[]
    for fmt,h in [('feed',1350),('story',1920)]:
        p.evaluate('window.texts=[]')
        p.select_option('#tk-format',fmt)
        with p.expect_download() as d:p.click('#btn-png')
        data=d.value.path().read_bytes()
        assert data[:8]==b'\x89PNG\r\n\x1a\n' and struct.unpack('>II',data[16:24])==(1080,h)
        lines=p.evaluate("texts.map(t=>t[0])")
        assert '590 g' in lines
        print(fmt,'PNG',1080,h,[t for t in lines if 'Pendakian' in t or '…' in t or 'SIMULASI' in t])
        if not any('SIMULASI' in t for t in lines):missing.append(fmt)
    assert not missing, 'Label SIMULASI hilang di '+str(missing)
def stale(p):
    other=p.context.new_page()
    other.goto(p.url)
    other.wait_for_selector('html[data-ready]')
    p.evaluate("state.gear[0].name='Pembaruan tab A';persist()")
    saved=db(p)
    other.evaluate("resetDemoData()")
    assert db(other)==saved and 'tab lain' in other.inner_text('#toast')
    print('LULUS revisi usang tidak menulis data atau membuat snapshot')
if __name__=='__main__':
    if not __debug__:raise RuntimeError('Jalankan tanpa -O')
    bad=0
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=sys.argv[1])) as srv, sync_playwright() as pw:
        Thread(target=srv.serve_forever,daemon=True).start()
        b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
        print('Chromium',b.version)
        for test in [snapshots,stale,group_ui,mobile,tickets]:
            c=b.new_context(viewport={'width':360,'height':800})
            try:
                p=go(c,f'http://127.0.0.1:{srv.server_port}/')
                test(p)
                print('LULUS',test.__name__)
            except Exception as e:
                import traceback
                traceback.print_exc()
                bad+=1
                print('GAGAL',test.__name__,str(e))
            finally:c.close()
        b.close()
        srv.shutdown()
    sys.exit(int(bad>0))
