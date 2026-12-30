"""TEST D: 320 trip x 300 gear. python tests/large.py <deploy>"""
import json, sys
from playwright.sync_api import sync_playwright
from util import *

DEPLOY = sys.argv[1]
SEED = """async()=>{const items=Array.from({length:300},(_,i)=>({id:'x'+i,qty:1,packed:false,typeOverride:null}));
 state.gear=items.map(({id})=>({id,name:id,type:'base',category:'Packs',weight:50}));
 state.trips=Array.from({length:320},(_,i)=>({id:'t'+i,name:'Trip '+i,meta:'Test',targetBase:0,items}));
 state.activeTripId='t1';return await persist()}"""

def roundtrip():
    with sync_playwright() as pw, site(app=DEPLOY) as (url, _):
        browser = launch(pw)
        def fresh():
            page = browser.new_context(service_workers='block').new_page(); page.set_default_timeout(60000)
            page.on('dialog', lambda d: d.accept('1') if d.type == 'prompt' else d.accept())
            page.goto(url + 'app/'); wait_storage(page, 'READY'); return page
        def reload(page):
            page.evaluate('appStore.idle()'); page.reload(); wait_storage(page, 'READY', 60000)
        record = lambda page: page.evaluate(READ_DB)
        content = lambda page: {k: record(page)[k] for k in ('state', 'group')}
        first = fresh(); assert first.evaluate(SEED)
        with first.expect_download() as d: first.evaluate('exportData()')
        raw = d.value.path().read_bytes(); original = json.loads(raw)
        print('ukuran backup', len(raw), 'byte'); assert len(raw) > 5_400_000
        page = fresh()
        page.set_input_files('#import-file', dict(name='b.json', mimeType='application/json', buffer=raw))
        page.wait_for_function('state.trips.length===320'); reload(page)
        big = content(page)
        assert {**big['state'], 'group': big['group']} == original, 'impor tidak identik'
        page.evaluate('resetDemoData()'); reload(page)
        sample = content(page); assert len(sample['state']['trips']) == 2
        for n in range(5):  # pemulihan pertama plus empat ulangan bergantian
            page.evaluate('restoreBackup()'); page.evaluate('appStore.idle()'); reload(page)
            expected = big if n % 2 == 0 else sample
            assert content(page) == expected, f'pemulihan ke-{n + 1} tidak identik'
        print('5 pemulihan identik, snapshot:', page.evaluate("KippuStore.snaps('getAllKeys').then(k=>k.length)"))
        browser.close()

run([('D data besar: ekspor, impor, reset, pemulihan berulang', roundtrip)])
