"""python tests/upgrade_check.py deployBaru deployLama... deployRc6e (terakhir: kasus blocked)"""
from pathlib import Path
from playwright.sync_api import sync_playwright
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from tempfile import TemporaryDirectory
import os,shutil,sys,time,json
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
def go(c,u):
    q=c.new_page()
    q.set_default_timeout(18000)
    q.goto(u)
    q.wait_for_selector('html[data-ready]')
    return q
def version(g):
    return g.locator('meta[name=app-version]').get_attribute('content')
def seed(g):
    g.evaluate("""state.gear[0].name='Tas Pribadi';state.gear[0].weight=385;setGroupRaw(JSON.stringify([{name:'Tas Pribadi',weight:385,who:'Rina'}]));persist()""")
    g.wait_for_timeout(350)
    assert g.evaluate('group[0].who==="Rina"')
def ok(g):
    return g.evaluate("!readOnly && state.gear[0].name==='Tas Pribadi' && state.gear[0].weight===385 && group[0]?.who==='Rina' && group.length===1")
def run(b,old,new,block):
    with TemporaryDirectory() as d,ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=d)) as srv:
        Thread(target=srv.serve_forever,daemon=True).start()
        u=f'http://127.0.0.1:{srv.server_port}/'
        c=b.new_context(service_workers='block' if block else 'allow')
        shutil.copytree(old,Path(d)/'old')
        shutil.copytree(new,Path(d)/'app')
        if not block:
            (Path(d)/'app').rename(Path(d)/'latest')
            (Path(d)/'old').rename(Path(d)/'app')
        g=go(c,u+('old/' if block else 'app/'))
        v=version(g)
        seed(g)
        g.reload()
        g.wait_for_selector('html[data-ready]')
        assert ok(g),v
        if block:
            q=go(c,u+'app/')
            print('Blocked',v,q.evaluate('[readOnly,ready,state.gear[0]?.name??null,document.querySelector("#toast").textContent]'))
            files=[]
            q.on('download',lambda dl:files.append(dl))
            if q.locator('#view-profile').count(): q.evaluate("switchTab('profile')")
            q.on('download',lambda dl:print('EXPORT SAAT TERBLOKIR',dl.suggested_filename))
            if q.locator('button[onclick="exportData()"]').is_visible() and q.locator('button[onclick="exportData()"]').is_enabled(): q.click('button[onclick="exportData()"]')
            q.wait_for_timeout(300)
            for dl in files:
                export=json.loads(dl.path().read_text())
                print('Isi cadangan',export['gear'][0]['name'],len(export['group']),'baris grup')
            g.close()
            q.wait_for_timeout(300)
            q.reload()
            q.wait_for_selector('html[data-ready]')
            print('After unblock',version(q),ok(q))
            assert ok(q)
            assert not files, 'Ekspor tersedia saat database diblokir tab lama'
        else:
            g.evaluate('navigator.serviceWorker.ready.then(()=>true)')
            (Path(d)/'app').rename(Path(d)/'original')
            (Path(d)/'latest').rename(Path(d)/'app')
            g.evaluate('navigator.serviceWorker.ready.then(r=>r.update()).then(()=>true)')
            g.wait_for_function('navigator.serviceWorker.getRegistration().then(r=>!!r.waiting)')
            g.close()
            time.sleep(.5)
            q=go(c,u+'app/')
            assert version(q)!=v and ok(q) and q.evaluate("typeof KippuStore.snaps==='function'")
            c.set_offline(True)
            q.reload()
            q.wait_for_selector('html[data-ready]')
            print(v,'->',version(q),'offline+gear+group',ok(q),'cache',q.evaluate('caches.keys()'))
            assert ok(q) and version(q)!=v
        c.close()
        srv.shutdown()
if __name__=='__main__':
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
        for old in sys.argv[2:]:
            run(b,old,sys.argv[1],False)
        run(b,sys.argv[-1],sys.argv[1],True)
        b.close()
