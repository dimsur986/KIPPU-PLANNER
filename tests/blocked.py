"""TEST A: database terblokir tab lama. python tests/blocked.py <deploy> [deploy_rc6e]
Tanpa deploy RC6e hanya fixture IndexedDB versi 1 yang dijalankan."""
import json, sys
from playwright.sync_api import sync_playwright
from util import *

DEPLOY = sys.argv[1]
OLD = sys.argv[2] if len(sys.argv) > 2 else None
RECORD = {'rev': 3, 'state': {'schemaVersion': 2, 'collectionId': 'kuji', 'unit': 'metric', 'dark': False, 'activeTripId': 't1',
    'gear': [{'id': 'g2', 'name': 'Tas Pribadi', 'weight': 385, 'type': 'base', 'category': 'Packs'}],
    'trips': [{'id': 't1', 'name': 'Trip Rina', 'meta': 'uji', 'targetBase': 0, 'items': [{'id': 'g2', 'qty': 1, 'packed': False, 'typeOverride': None}]}]},
    'group': [{'name': 'Tas Pribadi', 'weight': 385, 'who': 'Rina'}]}
# Semua tindakan dipanggil langsung, melewati antarmuka
CALLS = ["exportData()", "resetDemoData()", "restoreBackup()", "saveGear(new Event('submit',{cancelable:true}))", "saveTrip(new Event('submit',{cancelable:true}))",
  "deleteGear('g2')", "deleteTrip('t1')", "duplicateTrip('t1')", "setActiveTrip('t2')", "toggleGearInTrip('g2')", "removeFromTrip('g2')", "changeQty('g2',1)",
  "togglePacked('g2')", "setType('g2','worn')", "setTarget('5')", "toggleExcluded('g2')", "applySimulation()", "resetSimulation()", "toggleUnit()",
  "openGearModal()", "openTripModal()", "KippuSyncGroup()", "setGroupRaw('[]')", "openGroupDialog()", "shareActiveTrip()", "downloadTicket()", "drawTicket()",
  "copyTicketText()", "sendLink('x','sync',{},'x')", "scanQr()", "openLink(location.href+'#d=abc')", "previewIncoming({kind:'group',data:[]})",
  "persist()", "commit(()=>({state:{...state,gear:[]},group:[]}))", "document.getElementById('theme-toggle').click()"]
SPY = """window.opens=0;window.prompts=0;const o=indexedDB.open.bind(indexedDB);
indexedDB.open=(n,v)=>{if(v===2)window.opens++;return o(n,v)};
window.prompt=()=>{window.prompts++;return null};window.confirm=()=>{window.prompts++;return false};
navigator.clipboard&&(navigator.clipboard.writeText=async t=>{window.copied=t});"""

def export(page):
    with page.expect_download() as download:
        page.evaluate('exportData()')
    return json.loads(download.value.path().read_bytes())

def assert_locked(page, files):
    text = page.inner_text('#storage-panel')
    assert 'Tutup tab KIPPU Planner lainnya' in text and 'belum berhasil dibaca' in text, text
    assert not page.is_visible('main') and page.is_visible('#storage-retry') and page.is_visible('#storage-reload')
    for call in CALLS:
        page.evaluate('async()=>{await (' + call + ')}')
    page.set_input_files('#import-file', dict(name='b.json', mimeType='application/json', buffer=json.dumps(RECORD['state']).encode()))
    page.wait_for_timeout(500)
    assert not files, 'ada file diunduh saat terblokir'
    assert page.evaluate("[state.gear.length,state.trips.length,group.length,prompts,document.querySelectorAll('dialog[open]').length,!!window.copied]") == [0, 0, 0, 0, 0, False]
    assert page.evaluate("document.getElementById('modal-share').classList.contains('hidden')")
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')

def fixture():
    with sync_playwright() as pw, site(app=DEPLOY) as (url, folder):
        (folder / 'app/blank.html').write_text('<title>lama</title>')
        browser = launch(pw)
        context = browser.new_context(service_workers='block', viewport={'width': 360, 'height': 800})
        old = context.new_page(); old.goto(url + 'app/blank.html')
        old.evaluate("""record=>new Promise(ok=>{const r=indexedDB.open('kippu',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');
            r.onsuccess=()=>{window.db=r.result;const tx=db.transaction('kv','readwrite');tx.objectStore('kv').put(record,'main');tx.oncomplete=()=>ok()}})""", RECORD)
        read_old = lambda: old.evaluate("new Promise(ok=>{const q=db.transaction('kv').objectStore('kv').get('main');q.onsuccess=()=>ok([db.version,q.result])})")
        context.add_init_script(SPY)
        page = context.new_page(); files = []; errors = []
        page.on('download', lambda d: files.append(d)); page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(url + 'app/')
        wait_storage(page, 'BLOCKED')
        assert_locked(page, files)
        for _ in range(5): page.click('#storage-retry')
        assert page.evaluate('opens') == 1, 'percobaan ulang membuka database ganda'
        assert 'Masih tertahan' in page.inner_text('#storage-panel')
        page.click('#storage-reload'); wait_storage(page, 'BLOCKED'); assert_locked(page, files)
        # tab baru kedua antre di belakang permintaan pertama dan tidak menerima onblocked
        second = context.new_page(); second.goto(url + 'app/'); wait_storage(second, 'BLOCKED')
        assert read_old() == [1, RECORD], 'database berubah saat terblokir'
        old.close()
        wait_storage(page, 'READY'); wait_storage(second, 'READY')
        assert page.evaluate('opens') == 1 and page.is_visible('main') and not page.is_visible('#storage-panel')
        assert page.evaluate(READ_DB) == RECORD, 'revisi atau isi berubah setelah pemulihan'
        data = export(page)
        assert data == {**RECORD['state'], 'group': RECORD['group']}, data
        assert not errors, errors
        browser.close()

def deep_link():
    with sync_playwright() as pw, site(app=DEPLOY) as (url, folder):
        (folder / 'app/blank.html').write_text('<title>lama</title>')
        browser = launch(pw); context = browser.new_context(service_workers='block')
        maker = browser.new_context().new_page(); maker.goto(url + 'app/'); wait_storage(maker, 'READY')
        code = maker.evaluate("encodeLink({kind:'list',data:publicList()})")
        old = context.new_page(); old.goto(url + 'app/blank.html')
        old.evaluate("new Promise(ok=>{const r=indexedDB.open('kippu',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>{window.db=r.result;ok()}})")
        page = context.new_page(); page.goto(url + 'app/#d=' + code); wait_storage(page, 'BLOCKED')
        assert page.locator('dialog[open]').count() == 0
        old.close(); wait_storage(page, 'READY')
        page.wait_for_selector('dialog >> text=Salin ke koleksi saya')
        browser.close()

def version_change():
    with sync_playwright() as pw, site(app=DEPLOY) as (url, _):
        browser = launch(pw); context = browser.new_context(service_workers='block')
        page = context.new_page(); files = []; page.on('download', lambda d: files.append(d))
        page.goto(url + 'app/'); wait_storage(page, 'READY')
        page.evaluate('shareActiveTrip()')
        newer = context.new_page(); newer.goto(url + 'app/')
        wait_storage(newer, 'READY')
        newer.evaluate("new Promise(ok=>{const r=indexedDB.open('kippu',3);r.onsuccess=()=>{r.result.close();ok()}})")
        wait_storage(page, 'ERROR')
        page.evaluate('exportData()'); page.wait_for_timeout(300)
        assert not files and not page.is_visible('main') and page.evaluate("document.getElementById('modal-share').classList.contains('hidden')")
        page.click('#storage-retry'); wait_storage(page, 'ERROR')  # skema lebih baru tetap ditolak
        browser.close()

def real_upgrade():
    with sync_playwright() as pw, site(app=DEPLOY, old=OLD) as (url, _):
        browser = launch(pw); context = browser.new_context(viewport={'width': 360, 'height': 800})
        old = context.new_page(); old.goto(url + 'old/'); old.wait_for_selector('html[data-ready]')
        old.evaluate("""async()=>{state.gear[0].name='Tas Pribadi';state.gear[0].weight=385;await setGroupRaw(JSON.stringify([{name:'Tas Pribadi',weight:385,who:'Rina'}]));await persist()}""")
        old.wait_for_timeout(400)
        # Koneksi baca dibuka sebelum upgrade: permintaan baru akan ikut antre di belakangnya
        old.evaluate("new Promise(ok=>{const o=indexedDB.open('kippu');o.onsuccess=()=>{window.spyDb=o.result;ok()}})")
        read_old = lambda: old.evaluate("new Promise(ok=>{const q=spyDb.transaction('kv').objectStore('kv').get('main');q.onsuccess=()=>ok([spyDb.version,q.result])})")
        before = read_old(); assert before[0] == 1 and before[1]['group'][0]['who'] == 'Rina', before
        context.add_init_script(SPY)
        page = context.new_page(); files = []; page.on('download', lambda d: files.append(d))
        page.goto(url + 'app/'); wait_storage(page, 'BLOCKED'); assert_locked(page, files)
        assert read_old() == before, 'database lama berubah'
        old.close(); wait_storage(page, 'READY')
        assert page.evaluate(READ_DB) == before[1], 'isi/revisi berubah'
        data = export(page)
        assert data['gear'][0]['name'] == 'Tas Pribadi' and data['gear'][0]['weight'] == 385
        assert data == {**before[1]['state'], 'group': before[1]['group']}
        page.evaluate('navigator.serviceWorker.ready.then(()=>true)')
        context.set_offline(True); page.reload(); wait_storage(page, 'READY')
        assert export(page) == data
        browser.close()

cases = [('A fixture v1: blocked, pelindungan, pemulihan otomatis, ekspor', fixture),
         ('A tautan masuk saat terblokir diproses setelah pulih', deep_link),
         ('A versionchange mengunci tab lama', version_change)]
if OLD: cases.append(('A upgrade asli RC6e terblokir lalu pulih dan offline', real_upgrade))
else: print('SKIPPED A upgrade asli RC6e (deploy tidak diberikan)')
run(cases)
