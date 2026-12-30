"""TEST G: root dan subfolder, offline, aset, mobile dialog. python tests/pwa.py <deploy>"""
import shutil, sys
from playwright.sync_api import sync_playwright
from util import *

DEPLOY = sys.argv[1]

def hosting(sub):
    with sync_playwright() as pw, site(app=DEPLOY) as (url, folder):
        if not sub: shutil.copytree(folder / 'app', folder, dirs_exist_ok=True)
        base = url + ('app/' if sub else '')
        browser = launch(pw); context = browser.new_context(viewport={'width': 360, 'height': 800})
        page = context.new_page(); errors, bad = [], []
        page.on('pageerror', lambda e: errors.append(str(e)))
        context.on('response', lambda r: r.status >= 400 and bad.append(r.url))
        context.on('request', lambda r: r.url.startswith('http') and not r.url.startswith(url) and bad.append(r.url))
        page.goto(base); wait_storage(page, 'READY')
        page.evaluate('navigator.serviceWorker.ready.then(()=>true)'); page.wait_for_function('!!navigator.serviceWorker.controller')
        page.evaluate("togglePacked('g2')"); page.evaluate('appStore.idle()'); before = page.evaluate(READ_DB)
        context.set_offline(True); page.close()  # tutup lalu buka ulang tanpa jaringan
        page = context.new_page(); page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(base); wait_storage(page, 'READY')
        assert page.evaluate(READ_DB) == before
        missing = page.evaluate("""async()=>{const source=await (await fetch('sw.js')).text().catch(()=>null);
          const cache=await caches.open((await caches.keys())[0]);const keys=await cache.keys();const out=[];
          for(const k of keys){const r=await fetch(k.url);if(!r.ok)out.push(k.url)}
          for(const s of ['status.js','store.js','ticket.js','vendor/jsQR.js','vendor/qrcode.js','app.css'])if(!await cache.match(s))out.push(s);
          await document.fonts.ready;return out}""")
        assert not missing and not errors and not bad, (missing, errors, bad)
        browser.close()

def mobile_dialogs():
    with sync_playwright() as pw, site(app=DEPLOY) as (url, folder):
        browser = launch(pw)
        for width in (360, 430):
            context = browser.new_context(viewport={'width': width, 'height': 800}, service_workers='block')
            page = context.new_page(); page.goto(url + 'app/'); wait_storage(page, 'READY')
            fits = "document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('dialog[open]')].every(d=>d.scrollWidth<=d.clientWidth+1)"
            for dark in (False, True):
                if page.evaluate('state.dark') != dark: page.click('#theme-toggle')
                for gear in ('openGroupDialog()', 'scanQr()'):
                    page.evaluate(gear); page.wait_for_timeout(200)
                    if gear.startswith('openGroup'):
                        page.click('dialog >> text=Tambah dari trip aktif'); page.wait_for_timeout(200)
                    assert page.evaluate(fits), (width, dark, gear)
                    page.evaluate("document.querySelector('dialog[open]').close()")
            # panel status READ_ONLY pada layar sempit
            page.evaluate("KippuStatus.set('READ_ONLY','x'.repeat(10)+' penjelasan yang cukup panjang untuk dibungkus beberapa baris')")
            assert page.evaluate(fits) and page.is_visible('#storage-panel')
            context.close()
        browser.close()

run([('G root domain: offline, tutup-buka, aset lokal', lambda: hosting(False)),
     ('G subfolder: offline, tutup-buka, aset lokal', lambda: hosting(True)),
     ('G dialog grup/QR dan panel status 360/430 px terang/gelap', mobile_dialogs)])
