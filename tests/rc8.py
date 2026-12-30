"""python3 tests/rc8.py : data lama schema 1, tautan pratinjau, kirim grup, tanpa error halaman."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
import json
class Q(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
old = {'schemaVersion': 1, 'activeTripId': 't1', 'gear': [{'id': 'a', 'name': 'Tas lama', 'weight': 500, 'type': 'base', 'category': 'Packs'}], 'trips': [{'id': 't1', 'name': 'Lama', 'meta': 'x', 'items': ['a']}]}
with ThreadingHTTPServer(('127.0.0.1', 0), partial(Q, directory='dist')) as s, sync_playwright() as p:
    Thread(target=s.serve_forever, daemon=True).start()
    U = f'http://127.0.0.1:{s.server_port}/'
    b = p.chromium.launch(); errors = []
    def page(init=None):
        c = b.new_context(viewport={'width': 360, 'height': 800})
        if init: c.add_init_script(init)
        g = c.new_page(); g.on('pageerror', lambda e: errors.append(str(e))); g.on('dialog', lambda d: d.accept())
        g.goto(U); g.wait_for_selector('html[data-ready]', timeout=8000); return g
    g = page(f"localStorage.getItem('kippu_planner_mvp_v1')||localStorage.setItem('kippu_planner_mvp_v1',{json.dumps(json.dumps(old))})")
    assert g.evaluate('state.gear[0].name') == 'Tas lama' and g.evaluate("!!localStorage.getItem('kippu_planner_mvp_v1_backup_v1')"), 'migrasi schema 1'
    print('LULUS migrasi schema 1')
    g = page(); g.evaluate("switchTab('profile')")
    g.evaluate("navigator.clipboard.writeText=t=>{window.link=t;return Promise.resolve()}")
    g.click('text=Bagikan pack list trip aktif'); g.click('text=Salin tautan')
    g.wait_for_function('window.link'); link = g.evaluate('window.link'); q = page(); q.goto(link); q.click('text=Salin ke koleksi saya'); q.wait_for_function('state.trips.length===3')
    print('LULUS tautan pack list')
    assert not errors, errors
    b.close(); s.shutdown()
