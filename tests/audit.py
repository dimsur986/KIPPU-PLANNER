"""Regresi tambahan RC5. python test_rc5_integrity.py dist [--chromium /path/to/chromium]
Memerlukan Python dan Playwright. Jalankan pada salinan deployment lokal.
"""
import argparse
import functools
import http.server
import json
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright

READ = """()=>new Promise((ok,no)=>{
 const db=indexedDB.open('kippu');
 db.onerror=()=>no(db.error);
 db.onsuccess=()=>{
   const req=db.result.transaction('kv').objectStore('kv').get('main');
   req.onerror=()=>no(req.error);
   req.onsuccess=()=>{db.result.close();ok(req.result)}
 }
})"""
FAIL = """()=>{const original=IDBObjectStore.prototype.put;
 window.testFailed=false;
 IDBObjectStore.prototype.put=function(){
  IDBObjectStore.prototype.put=original;
  window.testFailed=true;
  throw new DOMException('Kuota simulasi','QuotaExceededError')
 }}"""

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass

def settle(p):
    p.evaluate('async()=>{await appStore.idle()}')
    p.wait_for_timeout(120)

def ready(p):
    p.wait_for_selector('html[data-ready]')
    settle(p)

def failed_group(p):
    p.evaluate("switchTab('profile')")
    p.click('#cloud-card >> text=Gear grup')
    p.click('dialog >> text=Tambah dari trip aktif')
    settle(p)
    before=p.evaluate(READ)
    assert len(before['group'])==6
    p.evaluate(FAIL)
    p.locator('dialog button').filter(has_text='Hapus').first.click()
    settle(p)
    assert p.evaluate('window.testFailed'), 'Simulasi gagal tulis tidak terpicu'
    assert p.evaluate(READ)==before, 'Gagal tulis mengubah database'
    if not p.locator('dialog[open] input').count():
        p.click('#cloud-card >> text=Gear grup')
    fields=p.locator('dialog[open] input')
    visible=fields.count()
    fields.first.fill('Rina')
    fields.first.blur()
    settle(p)
    p.reload()
    ready(p)
    after=p.evaluate(READ)['group']
    print('Baris dialog setelah gagal, database setelah edit pembawa:',visible,len(after))
    assert visible==6 and len(after)==6 and [r['src'] for r in after]==[r['src'] for r in before['group']] and after[0]['who']=='Rina', 'Penghapusan gagal terbawa ke edit pembawa atau UI tidak pulih'

def false_success(p):
    p.evaluate("switchTab('locker');openGearModal()")
    p.fill('#gear-name','Barang RC5')
    p.fill('#gear-weight','777')
    before=p.evaluate(READ)
    p.evaluate(FAIL)
    p.click('#gear-submit')
    settle(p)
    assert p.evaluate('window.testFailed'), 'Simulasi gagal tulis tidak terpicu'
    notice=p.inner_text('#toast')
    print('Pesan setelah gagal:',notice)
    p.reload()
    ready(p)
    assert p.evaluate(READ)==before
    assert 'ditambahkan' not in notice.lower() and any(x in notice.lower() for x in ['gagal','belum tersimpan','tidak tersimpan','tidak dapat','dibatalkan']), 'Pesan gagal tidak akurat'

def backup(p, n, browser, url):
    assert p.evaluate("""n=>{let items=Array.from({length:160},(_,i)=>({id:'x'+i,qty:1,packed:false,typeOverride:null}));
      state.gear=items.map(({id})=>({id,name:id,type:'base',category:'Packs',weight:50}));
      state.trips=Array.from({length:n},(_,i)=>({id:'t'+i,name:'Trip '+i,meta:'Test',targetBase:0,items}));
      state.activeTripId="t1";return persist()}""",n)
    with p.expect_download() as dl:
        p.evaluate("exportData()")
    raw=dl.value.path().read_bytes()
    src=json.loads(raw)
    assert len(src['trips'])==n
    dst=browser.new_context(service_workers='block')
    try:
        q=dst.new_page()
        q.on('dialog',lambda d:d.accept())
        q.goto(url)
        ready(q)
        q.set_input_files('#import-file',dict(name='backup.json',mimeType='application/json',buffer=raw))
        q.wait_for_function("""()=>document.querySelector('#import-file').value==='' || [...document.querySelectorAll('dialog[open]')].some(d=>d.innerText.includes('Pulihkan koleksi'))""", timeout=20000)
        btn=q.get_by_role('button',name='Pulihkan koleksi yang sama')
        if btn.is_visible():
            btn.click()
        settle(q)
        print('Ukuran, pesan impor:',len(raw),q.inner_text('#toast'))
        q.reload()
        ready(q)
        restored=q.evaluate('({...state,group})')
        assert src==restored, f"Trip setelah dipulihkan {len(restored['trips'])}/{n}"
    finally:
        dst.close()

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('dist',type=Path)
    ap.add_argument('--chromium')
    args=ap.parse_args()
    if not (args.dist/'index.html').is_file():
        ap.error('Folder harus berisi index.html')
    failed=0
    with http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(args.dist))) as srv, sync_playwright() as pw:
        threading.Thread(target=srv.serve_forever,daemon=True).start()
        url=f'http://127.0.0.1:{srv.server_port}/'
        b=pw.chromium.launch(executable_path=args.chromium)
        for name,test in [('Dialog grup',failed_group),('Pesan Locker',false_success),('Backup 60 trip',lambda p:backup(p,60,b,url)),('Backup 260 trip',lambda p:backup(p,260,b,url))]:
            ctx=b.new_context(service_workers='block',viewport={'width':360,'height':800})
            try:
                pg=ctx.new_page()
                pg.set_default_timeout(10000)
                pg.on('dialog',lambda d:d.accept())
                pg.goto(url)
                ready(pg)
                test(pg)
                print('LULUS',name)
            except Exception as e:
                failed+=1
                print('GAGAL',name,repr(e))
            finally:
                ctx.close()
        b.close()
        srv.shutdown()
    print('Gagal',failed,'dari 4')
    return int(failed>0)

if __name__=='__main__':
    if not __debug__:
        raise RuntimeError('Jalankan tanpa -O agar pemeriksaan assert aktif.')
    raise SystemExit(main())
