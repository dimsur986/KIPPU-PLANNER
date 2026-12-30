"""TEST B: kegagalan database. python tests/failures.py <deploy>"""
import json, sys
from playwright.sync_api import sync_playwright
from util import *

DEPLOY = sys.argv[1]
KEY = 'kippu_planner_mvp_v1'
LEGACY = {'schemaVersion': 2, 'activeTripId': 't1', 'gear': [{'id': 'a', 'name': 'Milik Lama', 'weight': 385, 'type': 'base', 'category': 'Packs'}],
          'trips': [{'id': 't1', 'name': 'Lama', 'meta': 'x', 'items': [{'id': 'a', 'qty': 1}]}]}
# Kegagalan dikendalikan window.fail; sessionStorage 'fail' menyalakannya sejak muat halaman
INJECT = """window.fail=sessionStorage.fail||'';window.opens=0;
const open=indexedDB.open.bind(indexedDB);indexedDB.open=(...a)=>{window.opens++;if(fail==='open')throw new DOMException('akses ditolak','UnknownError');return open(...a)};
for(const [name,kind] of [['get','read'],['put','put']]){const real=IDBObjectStore.prototype[name];
 IDBObjectStore.prototype[name]=function(...a){
  if(fail===kind)throw new DOMException(kind==='put'?'kuota penuh':'baca gagal','QuotaExceededError');
  const out=real.apply(this,a);if(kind==='put'&&fail==='abort')this.transaction.abort();return out}}"""

def seed_legacy(state, group=None):
    lines = [f"localStorage.setItem('{KEY}',{json.dumps(state)})"]
    if group: lines.append(f"localStorage.setItem('kippu_group_v1',{json.dumps(group)})")
    return "if(!sessionStorage.seeded){sessionStorage.seeded=1;%s}" % ';'.join(lines)

class Env:
    def __init__(self, pw, url):
        self.browser, self.url = launch(pw), url
    def page(self, *scripts, status='READY'):
        context = self.browser.new_context(service_workers='block', viewport={'width': 360, 'height': 800})
        for script in scripts: context.add_init_script(script)
        page = context.new_page()
        page.files, page.errors = [], []
        page.on('download', lambda d: page.files.append(d))
        page.on('pageerror', lambda e: page.errors.append(str(e)))
        page.on('dialog', lambda d: d.accept())
        page.goto(self.url)
        wait_storage(page, status)
        return page

def case(body):
    def wrapped():
        with sync_playwright() as pw, site(app=DEPLOY) as (url, _):
            body(Env(pw, url + 'app/'))
    return wrapped

def export(page):
    with page.expect_download() as d: page.evaluate('exportData()')
    return json.loads(d.value.path().read_bytes())

def no_export(page):
    before = len(page.files)
    page.evaluate('async()=>{await exportData()}'); page.wait_for_timeout(300)
    assert len(page.files) == before, 'ekspor seharusnya ditolak'

def recover(page):
    page.evaluate("fail='';sessionStorage.fail=''")
    page.click('#storage-retry'); wait_storage(page, 'READY')

@case
def open_fails(env):
    page = env.page("sessionStorage.fail??='open'", seed_legacy(json.dumps(LEGACY)), INJECT, status='ERROR')
    assert page.evaluate('state.gear.length') == 0 and not page.is_visible('main'), 'data lokal/contoh tampil aktif'
    no_export(page)
    for _ in range(5): page.click('#storage-retry'); wait_storage(page, 'ERROR')
    recover(page)
    assert export(page)['gear'][0]['name'] == 'Milik Lama' and not page.errors, page.errors

@case
def read_fails(env):
    page = env.page(INJECT)
    page.evaluate("state.gear[0].name='Pribadi';persist()"); page.evaluate('appStore.idle()')
    before = page.evaluate(READ_DB)
    page.evaluate("sessionStorage.fail='read'"); page.reload(); wait_storage(page, 'ERROR')
    assert page.evaluate('state.gear.length') == 0; no_export(page)
    recover(page)
    assert page.evaluate(READ_DB) == before and export(page)['gear'][0]['name'] == 'Pribadi'

@case
def fresh_install_quota(env):
    page = env.page("sessionStorage.fail??='put'", INJECT, status='ERROR')
    assert not page.is_visible('main'); no_export(page)
    assert page.evaluate(READ_DB) is None
    recover(page); assert len(export(page)['gear']) == 6

@case
def migration_quota(env):
    page = env.page("sessionStorage.fail??='put'", seed_legacy(json.dumps(LEGACY)), INJECT, status='ERROR')
    no_export(page)
    with page.expect_download() as d: page.click('text=Unduh data mentah')
    assert json.loads(d.value.path().read_bytes())['state'] == LEGACY
    assert json.loads(page.evaluate(f"localStorage.getItem('{KEY}')")) == LEGACY
    recover(page); assert export(page)['gear'][0]['name'] == 'Milik Lama'

@case
def legacy_unreadable(env):
    page = env.page(seed_legacy('{rusak'), INJECT, status='ERROR')
    assert page.evaluate('state.gear.length') == 0 and page.evaluate(READ_DB) is None
    no_export(page)
    with page.expect_download() as d: page.click('text=Unduh data mentah')
    assert json.loads(d.value.path().read_bytes())['state'] == '{rusak'

@case
def legacy_invalid(env):
    bad = json.loads(json.dumps(LEGACY)); bad['gear'][0]['weight'] = -1
    page = env.page(seed_legacy(json.dumps(bad)), INJECT, status='READ_ONLY')
    no_export(page); assert page.evaluate(READ_DB) is None and page.is_visible('#repair')
    assert page.evaluate('state.gear[0].name') == 'Milik Lama'

@case
def invalid_record_repair(env):
    page = env.page(INJECT)
    page.evaluate("state.trips[0].targetBase=5;persist()"); page.evaluate('appStore.idle()')
    page.evaluate("""new Promise(ok=>{const o=indexedDB.open('kippu');o.onsuccess=()=>{const tx=o.result.transaction('kv','readwrite'),s=tx.objectStore('kv'),q=s.get('main');
      q.onsuccess=()=>{q.result.state.trips[0].targetBase=2e6;s.put(q.result,'main')};tx.oncomplete=()=>{o.result.close();ok()}}})""")
    before = page.evaluate(READ_DB)
    page.reload(); wait_storage(page, 'READ_ONLY')
    no_export(page)
    page.evaluate("resetDemoData();toggleUnit();deleteGear('g2')"); page.wait_for_timeout(300)
    assert page.evaluate(READ_DB) == before
    with page.expect_download() as d: page.click('#repair')  # salinan mentah lalu koreksi
    assert json.loads(d.value.path().read_bytes())['state']['trips'][0]['targetBase'] == 2e6
    wait_storage(page, 'READY')
    assert export(page)['trips'][0]['targetBase'] == 0 and not page.errors, page.errors

@case
def failed_write_then_export(env):
    for kind in ('put', 'abort'):
        page = env.page(INJECT)
        good = export(page)
        page.evaluate(f"fail='{kind}';state.gear[0].name='BELUM TERSIMPAN';persist()")
        # ekspor dipanggil selagi transaksi masih antre
        data = export(page)
        page.evaluate("fail=''")
        assert data == good and 'Belum tersimpan' in page.inner_text('#toast'), data['gear'][0]

@case
def stale_revision(env):
    page = env.page()
    other = page.context.new_page(); other.on('download', lambda d: page.files.append(d)); other.goto(env.url); wait_storage(other, 'READY')
    page.evaluate("state.gear[0].name='Terbaru';persist()"); page.evaluate('appStore.idle()')
    saved = page.evaluate(READ_DB)
    other.evaluate('async()=>{await exportData()}'); other.wait_for_timeout(300)
    assert not page.files and 'tab lain' in other.inner_text('#toast') and page.evaluate(READ_DB) == saved
    assert export(page)['gear'][0]['name'] == 'Terbaru'

@case
def two_fresh_tabs(env):
    context = env.browser.new_context(service_workers='block')
    pages = [context.new_page(), context.new_page()]
    for p in pages: p.goto(env.url, wait_until='commit')
    for p in pages: wait_storage(p, 'READY')
    assert pages[0].evaluate(READ_DB)['rev'] == 1

run([('B open gagal, percobaan ulang berulang, pulih', open_fails), ('B pembacaan gagal', read_fails),
     ('B instalasi baru dengan kuota penuh', fresh_install_quota), ('B migrasi dengan kuota penuh', migration_quota),
     ('B data lama tidak terbaca', legacy_unreadable), ('B data lama tidak valid', legacy_invalid),
     ('B record IndexedDB tidak valid lalu dikoreksi', invalid_record_repair), ('B tulis gagal/abort lalu ekspor', failed_write_then_export),
     ('B ekspor revisi usang ditolak', stale_revision), ('B dua tab instalasi baru', two_fresh_tabs)])
