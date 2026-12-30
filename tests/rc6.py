# Penugasan saat sinkron + cadangan besar buatan RC5. python tests/rc6.py dist <deploy-rc5>
import sys,json,functools,threading,http.server
from playwright.sync_api import sync_playwright
def serve(d):
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(s,*a): pass
    s=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=d)); threading.Thread(target=s.serve_forever,daemon=True).start()
    return f'http://127.0.0.1:{s.server_port}/'
new,old=serve(sys.argv[1]),serve(sys.argv[2]); bad=0
def check(n,c):
    global bad; bad+=not c; print('LULUS' if c else 'GAGAL',n)
with sync_playwright() as pw:
    b=pw.chromium.launch()
    def page(u,ok=True):
        g=b.new_context(service_workers='block').new_page(); g.accept=ok
        g.on('dialog',lambda d:d.accept() if g.accept else d.dismiss()); g.goto(u)
        g.wait_for_function("typeof ready!=='undefined' && ready"); return g
    for ok in (False,True):
        g=page(new); g.evaluate("KippuSyncGroup();group[0].who='Rina';persist()")
        before=g.evaluate("JSON.stringify(group)")
        g.accept=ok; r=g.evaluate("(()=>{activeTrip().items.shift();return KippuSyncGroup()})()")
        after=g.evaluate("JSON.stringify(group)")
        check(f'sinkron penugasan setuju={ok}', (r is True and 'Rina' not in after) if ok else (r is False and after==before))
    a=page(old)
    a.evaluate("""()=>{const items=Array.from({length:160},(_,i)=>({id:'x'+i,qty:1,packed:false,typeOverride:null}));
      state.gear=items.map(({id})=>({id,name:id,type:'base',category:'Packs',weight:50}));
      state.trips=Array.from({length:260},(_,i)=>({id:'t'+i,name:'Trip '+i,meta:'Test',targetBase:0,items}));
      state.activeTripId='t1';return persist()}""")
    with a.expect_download() as dl: a.evaluate("exportData()")
    raw=dl.value.path().read_bytes(); q=page(new)
    q.set_input_files('#import-file',dict(name='b.json',mimeType='application/json',buffer=raw))
    q.wait_for_function("document.querySelector('#import-file').value==='' || document.querySelector('dialog[open]')")
    btn=q.get_by_role('button',name='Pulihkan koleksi yang sama')
    if btn.is_visible(): btn.click()
    q.wait_for_function("state.trips.length===260",timeout=30000); q.wait_for_timeout(1500); q.reload(); q.wait_for_function("ready")
    check(f'pulihkan file RC5 {len(raw)} byte', q.evaluate('({...state,group})')==json.loads(raw))
    b.close()
sys.exit(1 if bad else 0)
