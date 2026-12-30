"""Pembantu bersama: server statis pada port acak dan folder sementara milik uji."""
import contextlib, json, os, shutil, tempfile
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass

@contextlib.contextmanager
def site(**folders):
    """site(app=deploy, old=lain) -> (url_dasar, folder). Setiap deploy disalin ke subfolder."""
    with tempfile.TemporaryDirectory() as tmp:
        for name, source in folders.items():
            shutil.copytree(source, Path(tmp) / name)
        with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=tmp)) as server:
            Thread(target=server.serve_forever, daemon=True).start()
            try: yield f'http://127.0.0.1:{server.server_port}/', Path(tmp)
            finally: server.shutdown()

def launch(playwright):
    return playwright.chromium.launch(executable_path=os.getenv('CHROMIUM'))

READ_DB = """()=>new Promise((ok,no)=>{const o=indexedDB.open('kippu');o.onerror=()=>no(o.error);o.onsuccess=()=>{
  const q=o.result.transaction('kv').objectStore('kv').get('main');q.onsuccess=()=>{o.result.close();ok(q.result??null)}}})"""

def wait_storage(page, status, timeout=15000):
    page.wait_for_selector(f'html[data-storage="{status}"]', timeout=timeout)

def run(tests):
    """Jalankan setiap kasus secara terpisah; exit 1 bila ada yang gagal."""
    import sys, traceback
    if not __debug__: raise RuntimeError('Jalankan tanpa -O')
    failed = 0
    for name, test in tests:
        try:
            test()
            print('PASS', name, flush=True)
        except Exception:
            failed += 1
            print('FAIL', name, flush=True)
            traceback.print_exc()
    sys.exit(1 if failed else 0)

def serve_root(root):
    """Server statis pada port acak untuk satu folder; mengembalikan (server, url)."""
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=root))
    server.terminate = server.shutdown
    Thread(target=server.serve_forever, daemon=True).start()
    return server, f'http://localhost:{server.server_port}/'
