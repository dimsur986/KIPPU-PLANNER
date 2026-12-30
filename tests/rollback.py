import threading,functools,http.server as h
from playwright.sync_api import sync_playwright
class Q(h.SimpleHTTPRequestHandler):
    def log_message(*a): pass
s=h.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory='dist'));threading.Thread(target=s.serve_forever,daemon=True).start()
DB="()=>new Promise(r=>{const o=indexedDB.open('kippu');o.onsuccess=()=>{const g=o.result.transaction('kv').objectStore('kv').get('main');g.onsuccess=()=>r([g.result.group.length,g.result.rev])}})"
with sync_playwright() as p:
    pg=p.chromium.launch().new_page();pg.goto(f'http://127.0.0.1:{s.server_port}/');pg.wait_for_timeout(1500)
    pg.evaluate("setGroupRaw(JSON.stringify([{name:'a',weight:1},{name:'b',weight:2}]))");pg.wait_for_timeout(300);before=pg.evaluate(DB)
    pg.evaluate("()=>{window._p=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=()=>{throw new Error('x')}}")
    pg.evaluate("setGroupRaw(JSON.stringify(group.slice(1)))")
    assert pg.evaluate("group.length")==2 and pg.evaluate(DB)==before
    pg.evaluate("IDBObjectStore.prototype.put=window._p;state.dark=!state.dark;persist()");pg.reload();pg.wait_for_timeout(1500)
    assert pg.evaluate(DB)[0]==2;print('LULUS A rollback')
