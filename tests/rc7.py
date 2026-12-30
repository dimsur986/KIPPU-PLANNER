"""Uji tambahan RC6e. python test_rc6e.py <deploy> [--chromium /path/to/chromium]"""
from pathlib import Path
from playwright.sync_api import sync_playwright
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from tempfile import TemporaryDirectory
import argparse, shutil, json
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
def settled(p):
    p.wait_for_selector('html[data-ready]')
    p.evaluate('appStore.idle()')
def read(p):
    return p.evaluate("""()=>new Promise((ok,no)=>{
    const o=indexedDB.open('kippu');o.onerror=()=>no(o.error);o.onsuccess=()=>{
    const q=o.result.transaction('kv').objectStore('kv').get('main');
    q.onsuccess=()=>{o.result.close();ok(q.result)};q.onerror=()=>no(q.error)}})""")
def form(p,entity,failure):
    js="switchTab('locker');openGearModal()" if entity=='gear' else "switchTab('trips');openTripModal()"
    p.evaluate(js)
    p.evaluate("""kind=>{const orig=IDBObjectStore.prototype.put;window.injected=false;
    IDBObjectStore.prototype.put=function(...args){IDBObjectStore.prototype.put=orig;window.injected=true;
    if(kind==='put')throw new DOMException('quota','QuotaExceededError');
    const v=orig.apply(this,args);this.transaction.abort();return v}}""",failure)
    if entity=='gear':p.fill('#gear-weight','777')
    name='#'+entity+'-name'
    submit='#'+entity+'-submit'
    p.fill(name,'Uji RC6e')
    before=read(p)
    p.click(submit)
    settled(p)
    assert p.evaluate("window.injected") and read(p)==before
    assert p.is_visible(name) and p.input_value(name)=='Uji RC6e'
    assert 'Belum tersimpan' in p.inner_text('#toast')
    p.click(submit)
    settled(p)
    p.reload()
    settled(p)
    state=read(p)['state']
    assert sum(r['name']=='Uji RC6e' for r in state['gear' if entity=='gear' else 'trips'])==1
def offline(p):
    p.evaluate("navigator.serviceWorker.ready.then(()=>true)")
    p.wait_for_function('!!navigator.serviceWorker.controller')
    p.evaluate("togglePacked('g2')")
    settled(p)
    before=read(p)
    p.context.set_offline(True)
    p.reload()
    settled(p)
    assert read(p)==before and p.evaluate("activeTrip().items.find(i=>i.id==='g2').packed")
    assert p.evaluate("document.styleSheets.length>0 && typeof KippuTrip!=='undefined'")
def large(p):
    ok=p.evaluate("""async()=>{let items=Array.from({length:300},(_,i)=>({id:'x'+i,qty:1,packed:false,typeOverride:null}));
    state.gear=items.map(({id})=>({id,name:id,type:'base',category:'Packs',weight:50}));
    state.trips=Array.from({length:320},(_,i)=>({id:'t'+i,name:'Trip '+i,meta:'Test',targetBase:0,items}));
    state.activeTripId='t1';return await persist()}""")
    assert ok
    with p.expect_download() as dl:p.evaluate('exportData()')
    raw=dl.value.path().read_bytes()
    print('Bytes:',len(raw),flush=True)
    ctx=p.context.browser.new_context()
    try:
        q=ctx.new_page()
        q.on('dialog',lambda d:d.accept())
        q.goto(p.url)
        settled(q)
        q.set_input_files('#import-file',dict(name='backup.json',mimeType='application/json',buffer=raw))
        q.wait_for_function('state.trips.length===320')
        settled(q)
        q.reload()
        settled(q)
        assert q.evaluate('({...state,group})')==json.loads(raw)
        print('Pulih identik. Menguji reset dengan pembuatan cadangan.',flush=True)
        q.evaluate('resetDemoData()')
        settled(q)
        print('Setelah reset:',q.inner_text('#toast'),flush=True)
        if q.evaluate("state.trips.length!==2"):
            assert q.evaluate('({...state,group})')==json.loads(raw), 'Data berubah meski reset gagal'
            raise AssertionError('Reset dibatalkan saat membuat cadangan besar. Data asli utuh.')
        q.evaluate("window.prompt=()=>'1';restoreBackup()")
        settled(q)
        assert q.evaluate('({...state,group})')==json.loads(raw)
    finally:ctx.close()
if __name__=='__main__':
    if not __debug__:raise RuntimeError('Jalankan tanpa -O')
    a=argparse.ArgumentParser()
    a.add_argument('deploy',type=Path)
    a.add_argument('--chromium')
    args=a.parse_args()
    if not (args.deploy/'index.html').is_file():a.error('Folder harus berisi index.html')
    failed=0
    with TemporaryDirectory() as d, sync_playwright() as pw:
        shutil.copytree(args.deploy,Path(d)/'planner')
        with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=d)) as srv:
            Thread(target=srv.serve_forever,daemon=True).start()
            b=pw.chromium.launch(executable_path=args.chromium)
            tests=[(x+' '+k,partial(form,entity=x,failure=k)) for x in ('trip','gear') for k in ('put','abort')]
            tests += [('subfolder offline',offline),('reset dan pulihkan 320 trip',large)]
            for label,test in tests:
                ctx=b.new_context(viewport={'width':360,'height':800})
                try:
                    pg=ctx.new_page()
                    pg.on('dialog',lambda d:d.accept())
                    pg.goto(f'http://127.0.0.1:{srv.server_port}/planner/')
                    settled(pg)
                    test(pg)
                    print('LULUS',label,flush=True)
                except Exception as e:
                    failed+=1
                    print('GAGAL',label,repr(e),flush=True)
                finally:ctx.close()
            b.close()
            srv.shutdown()
    raise SystemExit(1 if failed else 0)
