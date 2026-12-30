"""python3 test_revision.py <folder-deploy>. Data buatan, profil browser sementara.
Empat skenario baru. Pada RC9 keempatnya diharapkan gagal. CHROMIUM opsional.
"""
import json, os, sys, traceback
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass

def ready(p):
    p.wait_for_selector('html[data-storage="READY"]')
    p.evaluate('appStore.idle()')

def page(ctx):
    p = ctx.new_page()
    p.set_default_timeout(12000)
    p.goto(url)
    ready(p)
    return p

def change(a):
    a.evaluate("switchTab('pack')")
    a.click("""button[onclick="removeFromTrip('g6')"]""")
    a.evaluate('appStore.idle()')
    saved = a.evaluate('KippuStore.peek()')
    assert a.evaluate('getTripStats(activeTrip()).total') == 590
    assert all(it['id'] != 'g6' for it in saved['state']['trips'][0]['items'])
    return saved

def spy(p):
    files = []
    p.on('download', lambda d: files.append(d))
    p.evaluate("""()=>{window.clip='';window.draws=[];navigator.clipboard.writeText=async t=>{window.clip=t};
    const proto=CanvasRenderingContext2D.prototype,draw=proto.fillText;
    proto.fillText=function(t,...args){if(this.canvas.id==='tk-canvas')draws.push(String(t));return draw.call(this,t,...args)}}""")
    return files

def ticket(ctx,opened):
    a,b = page(ctx),page(ctx)
    files = spy(b)
    b.evaluate("switchTab('pack')")
    if opened:
        b.evaluate('shareActiveTrip()')
        assert b.is_visible('#btn-png') and b.evaluate("draws.includes('2.09 kg')")
    saved = change(a)
    if not opened: b.evaluate('shareActiveTrip()')
    if b.locator('#btn-png').is_visible() and b.locator('#btn-png').is_enabled():
        b.click('#btn-png')
    b.evaluate('copyTicketText()')
    b.wait_for_timeout(500)
    result = [len(files),b.evaluate("clip.split('\\n').filter(t=>t.includes('Total Pack'))"),b.evaluate("draws.filter(t=>['2.09 kg','590 g'].includes(t))")]
    print('Unduhan, teks, berat yang digambar',result)
    assert a.evaluate('KippuStore.peek()')==saved
    b.reload()
    ready(b)
    b.evaluate("switchTab('pack');shareActiveTrip()")
    with b.expect_download() as dl: b.click('#btn-png')
    assert dl.value.path().read_bytes().startswith(b'\x89PNG')
    assert b.evaluate("getTripStats(activeTrip()).total===590")
    assert result[0]==0 and result[1]==[], 'Keluaran dari tab lama masih tersedia sebelum muat ulang'

def link(ctx):
    a,b = page(ctx),page(ctx)
    files=spy(b)
    b.evaluate("switchTab('profile')")
    saved=change(a)
    b.evaluate('exportData()')
    b.wait_for_timeout(250)
    assert not files
    button=b.locator('#cloud-card >> text=Bagikan pack list trip aktif')
    if button.is_visible() and button.is_enabled(): button.click()
    b.wait_for_timeout(600)
    qr=b.locator('dialog[open] img').count()
    copy=b.locator('dialog[open] >> text=Salin tautan')
    if copy.is_visible() and copy.is_enabled(): copy.click()
    b.wait_for_timeout(250)
    copied=b.evaluate('!!window.clip')
    if copied:
        print('Air g6 masih terkirim',b.evaluate("decodeLink(clip.split('#d=')[1]).then(d=>d.data.gear.some(g=>g.id==='g6'))"))
    print('JSON, QR, tautan tersalin',len(files),qr,copied)
    assert a.evaluate('KippuStore.peek()')==saved
    assert not copied and not qr, 'QR atau tautan masih tersedia dari revisi lama'

def raw(ctx):
    p=page(ctx)
    p.reload()
    ready(p)
    p.evaluate("state.gear[0].name='Jaket baru';persist()")
    saved=p.evaluate('KippuStore.peek()')
    assert saved['state']['gear'][0]['name']=='Jaket baru'
    n=ctx.new_page()
    n.goto(url+'manifest.webmanifest')
    # Simulasi versi berikutnya hanya di database sementara milik uji ini.
    after=n.evaluate("""()=>new Promise((ok,no)=>{let o=indexedDB.open('kippu',3);
      o.onsuccess=()=>{let db=o.result,r=db.transaction('kv').objectStore('kv').get('main');
      r.onsuccess=()=>{db.close();ok(r.result)}};o.onerror=()=>no(o.error)})""")
    assert after==saved
    p.wait_for_selector('html[data-storage=ERROR]')
    btn=p.get_by_text('Unduh data mentah',exact=True)
    if btn.is_visible() and btn.is_enabled():
        with p.expect_download() as d: btn.click()
        out=json.loads(d.value.path().read_bytes())
        print('Nama tersimpan dan unduhan mentah',saved['state']['gear'][0]['name'],out['state']['gear'][0]['name'])
        assert out['state']==saved['state'] and out['group']==saved['group'], 'Unduhan mentah berasal dari revisi lama'

if __name__=='__main__':
    if not __debug__: raise RuntimeError('Jalankan tanpa -O')
    if not (Path(sys.argv[1])/'index.html').is_file(): sys.exit('Pilih folder deploy')
    failed=0
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=sys.argv[1])) as srv,sync_playwright() as pw:
        Thread(target=srv.serve_forever,daemon=True).start()
        url=f'http://127.0.0.1:{srv.server_port}/'
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
        for name,test in [('Tiket baru',lambda c:ticket(c,False)),('Tiket terbuka',lambda c:ticket(c,True)),('Tautan dan QR',link),('Data mentah',raw)]:
            ctx=browser.new_context(viewport={'width':360,'height':800},service_workers='block')
            try:
                test(ctx)
                print('PASS',name)
            except Exception as exc:
                failed+=1
                print('FAIL',name,str(exc))
                if not isinstance(exc,AssertionError):traceback.print_exc()
            finally:ctx.close()
        browser.close()
        srv.shutdown()
    sys.exit(int(failed>0))
