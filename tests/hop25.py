"""TEST F: contoh Hop 25 tidak kembali, gear pribadi tetap ada. python tests/hop25.py <deploy>"""
import json, sys
from playwright.sync_api import sync_playwright
from util import *

DEPLOY = sys.argv[1]
NAME = 'KIPPU Hop 25 (Demo Spec)'
def item(id, name): return {'id': id, 'name': name, 'weight': 385, 'type': 'base', 'category': 'Packs'}
# g1 = contoh bawaan lama; g_1 dan g_2 milik pengguna (berat sama, satu bahkan bernama sama)
GEAR = [item('g1', NAME), item('g_1', 'Tas Pribadi'), item('g_2', NAME)]
DATA = {'schemaVersion': 2, 'unit': 'metric', 'dark': False, 'activeTripId': 't9', 'gear': GEAR,
        'trips': [{'id': 't9', 'name': 'Uji', 'meta': 'x', 'targetBase': 0, 'items': [{'id': g['id'], 'qty': 1} for g in GEAR]}]}
OWN = [('Tas Pribadi', 385), (NAME, 385)]

def personal(page):
    gear = page.evaluate('state.gear')
    assert not any(g['id'] == 'g1' for g in gear), 'contoh lama muncul'
    found = sorted((g['name'], g['weight']) for g in gear if g['weight'] == 385)
    assert found == sorted(OWN), found

def flows():
    with sync_playwright() as pw, site(app=DEPLOY) as (url, _):
        browser = launch(pw)
        def fresh(hash=''):
            page = browser.new_context(service_workers='block').new_page()
            page.on('dialog', lambda d: d.accept('1') if d.type == 'prompt' else d.accept())
            page.goto(url + 'app/' + hash); wait_storage(page, 'READY'); return page
        def clean(page):
            assert not page.evaluate("state.gear.some(g=>g.name.includes('Hop 25'))")
        page = fresh(); clean(page)
        page.evaluate('resetDemoData()'); page.evaluate('appStore.idle()'); clean(page); print('instalasi baru dan reset bersih')
        page.set_input_files('#import-file', dict(name='b.json', mimeType='application/json', buffer=json.dumps(DATA).encode()))
        page.wait_for_function("state.gear.some(g=>g.id==='g_1')"); personal(page); print('impor')
        page.evaluate("""data=>new Promise(ok=>{const o=indexedDB.open('kippu');o.onsuccess=()=>{const tx=o.result.transaction('snapshots','readwrite');
          tx.objectStore('snapshots').put(JSON.stringify({...data,group:[]}),'kippu_planner_mvp_v1_uji_'+(Date.now()+1e6));tx.oncomplete=()=>{o.result.close();ok()}}})""", DATA)
        page.evaluate('restoreBackup()'); page.evaluate('appStore.idle()'); personal(page); print('pulihkan cadangan')
        for kind, button in (('list', 'Salin ke koleksi saya'), ('sync', 'Gabung, utamakan kiriman')):
            sender = fresh()
            code = sender.evaluate('([kind,data])=>encodeLink({kind,data})', [kind, DATA])
            qr = sender.evaluate("""link=>{const q=qrcode(0,'L');q.addData(link);q.make();return q.createDataURL(5,16)}""", url + 'app/#d=' + code)
            receiver = fresh()
            receiver.evaluate("""async src=>{const im=new Image();im.src=src;await im.decode();const c=document.createElement('canvas');c.width=c.height=im.width+160;
              const x=c.getContext('2d');const draw=()=>{x.fillStyle='white';x.fillRect(0,0,c.width,c.height);x.drawImage(im,80,80)};draw();setInterval(draw,100);
              navigator.mediaDevices.getUserMedia=async()=>c.captureStream(10);await scanQr()}""", qr) if kind == 'list' else receiver.goto(url + 'app/#d=' + code)
            receiver.click(f'dialog >> text={button}'); receiver.wait_for_selector('dialog[open]', state='detached')
            receiver.evaluate('appStore.idle()')
            names = receiver.evaluate("state.gear.filter(g=>g.weight===385).map(g=>g.name)")
            assert sorted(names) == sorted(n for n, _ in OWN), (kind, names)
            assert not receiver.evaluate("state.gear.some(g=>g.id==='g1')")
            print('QR kamera simulasi (pack list)' if kind == 'list' else 'sinkron perangkat')
        rows = [{'name': NAME, 'weight': 385, 'who': '', 'src': 't1:g1:0'}, {'name': 'Tas Pribadi', 'weight': 385, 'who': 'Rina'}]
        page = fresh(); code = page.evaluate("rows=>encodeLink({kind:'group',data:rows})", rows)
        receiver = fresh('#d=' + code)
        receiver.click('dialog >> text=Ganti daftar saya'); receiver.wait_for_timeout(500)
        assert receiver.evaluate('group.map(r=>r.name)') == ['Tas Pribadi']; print('sinkron grup')
        browser.close()

run([('F Hop 25 tidak kembali lewat semua alur', flows)])
