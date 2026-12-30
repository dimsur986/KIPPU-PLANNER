"""TEST C: tiket. python tests/ticket.py <deploy> [folder_contoh_png]"""
import base64, itertools, struct, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from util import *

DEPLOY = sys.argv[1]
SAMPLES = Path(sys.argv[2]) if len(sys.argv) > 2 else None
LONG = 'Pendakian lintas gunung bersama komunitas ultralight Indonesia menuju puncak dan kembali ke titik awal'
# Catat setiap teks tiket beserta kotaknya (tanpa watermark) dan badge yang digambar
SPY = """const P=CanvasRenderingContext2D.prototype,text=P.fillText,rect=P.fillRect;
P.fillText=function(t,x,y,...r){if(this.canvas.id==='tk-canvas'){
 if(x===96&&t==='KIPPU'&&y===148)window.boxes=[];
 if(!String(this.fillStyle).startsWith('rgba')){const m=this.measureText(t),a=this.textAlign,left=a==='center'?x-m.width/2:a==='right'?x-m.width:x;
  const tr=this.getTransform();if(!tr.b)(window.boxes??=[]).push([t,left,y-m.actualBoundingBoxAscent,left+m.width,y+m.actualBoundingBoxDescent])}}
 return text.call(this,t,x,y,...r)}"""
PHOTO = "const c=document.createElement('canvas');c.width=400;c.height=300;const x=c.getContext('2d');x.fillStyle='#3355aa';x.fillRect(0,0,400,300);return c.toDataURL().split(',')[1]"
PIXEL = """async([data])=>{const im=await createImageBitmap(new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type:'image/png'}));
 const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const x=c.getContext('2d');x.drawImage(im,0,0);
 return [...x.getImageData(410,128,1,1).data].slice(0,3)}"""
EMBER = [214, 90, 49]

def overlaps(boxes):
    return [(a[0], b[0]) for a, b in itertools.combinations(boxes, 2)
            if min(a[3], b[3]) - max(a[1], b[1]) > 1 and min(a[4], b[4]) - max(a[2], b[2]) > 1]

def matrix():
    with sync_playwright() as pw, site(app=DEPLOY) as (url, _):
        browser = launch(pw)
        page = browser.new_context(service_workers='block', viewport={'width': 360, 'height': 800}).new_page()
        page.add_init_script(SPY); errors = []; page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(url + 'app/'); wait_storage(page, 'READY')
        base = page.evaluate('JSON.stringify(state)')
        photo = base64.b64decode(page.evaluate('()=>{' + PHOTO + '}'))
        problems, count, pngs = [], 0, 0
        for long_title, long_list, sim, unit in itertools.product((False, True), (False, True), (False, True), ('metric', 'imperial')):
            page.evaluate("""([base,title,longList,unit,sim])=>{closeModals();state=normalizeState(JSON.parse(base));state.unit=unit;
              const t=activeTrip();if(title)t.name=title;
              if(longList)for(let i=0;i<60;i++){state.gear.push({id:'x'+i,name:'Perlengkapan cadangan bernama sangat panjang nomor '+i,weight:10,type:'base',category:'Packs'});t.items.push({id:'x'+i,qty:2,packed:false,typeOverride:null})}
              resetSimulation();if(sim)toggleExcluded('g6');switchTab('pack')}""", [base, LONG if long_title else '', long_list, unit, sim])
            page.evaluate('shareActiveTrip()')
            for with_photo, fmt, user in itertools.product((False, True), ('story', 'feed'), ('', 'pendaki_ultralight_nusantara12')):
                if with_photo and not page.evaluate('!!ticketPhoto'):
                    page.set_input_files('#tk-photo', dict(name='f.png', mimeType='image/png', buffer=photo)); page.wait_for_function('!!ticketPhoto')
                page.fill('#tk-user', user); page.select_option('#tk-format', fmt); page.evaluate('drawTicket()')
                boxes = page.evaluate('boxes'); texts = [b[0] for b in boxes]; count += 1
                tag = (fmt, long_title, long_list, sim, unit, with_photo, bool(user))
                height = 1920 if fmt == 'story' else 1350
                if texts.count('SIMULASI') != int(sim): problems.append((tag, 'penanda'))
                if any('(SIMULASI)' in t for t in texts): problems.append((tag, 'penanda di judul'))
                if overlaps(boxes): problems.append((tag, 'tumpang tindih', overlaps(boxes)[:4]))
                if any(b[1] < 48 or b[3] > 1032 or b[2] < 0 or b[4] > height for b in boxes): problems.append((tag, 'keluar kanvas'))
                expect = page.evaluate('[formatWeight(getTripStats(activeTrip()).base),formatWeight(getTripStats(activeTrip()).total),tripLines(activeTrip()).length]')
                if expect[0] not in texts or expect[1] not in texts: problems.append((tag, 'berat'))
                more = [t for t in texts if t.endswith('barang lainnya')]
                shown = sum(1 for t in texts if t.startswith(('Wind Shell', 'Headlamp', 'First Aid', 'Trail Running', 'Air Minum', 'Snack', '2× ')))
                if shown + (int(more[0].split()[0][1:]) if more else 0) != expect[2]: problems.append((tag, 'jumlah barang', shown, more, expect[2]))
                # PNG asli: unduhan pada kombinasi judul panjang, periksa dimensi dan piksel badge
                if long_title and user and unit == 'metric':
                    with page.expect_download() as d: page.click('#btn-png')
                    data = d.value.path().read_bytes(); pngs += 1
                    assert data[:8] == b'\x89PNG\r\n\x1a\n' and struct.unpack('>II', data[16:24]) == (1080, height)
                    pixel = page.evaluate(PIXEL, [base64.b64encode(data).decode()])
                    if (pixel == EMBER) != sim: problems.append((tag, 'piksel badge', pixel))
                    if SAMPLES:
                        SAMPLES.mkdir(parents=True, exist_ok=True)
                        (SAMPLES / f"{fmt}-{'simulasi' if sim else 'normal'}-{'panjang' if long_list else 'pendek'}-{'foto' if with_photo else 'tanpa-foto'}.png").write_bytes(data)
        print(count, 'render,', pngs, 'PNG diunduh,', len(problems), 'masalah')
        for p in problems[:25]: print(p)
        assert not problems and not errors
        browser.close()

def weights():
    with sync_playwright() as pw, site(app=DEPLOY) as (url, _):
        browser = launch(pw); page = browser.new_context(service_workers='block').new_page()
        page.goto(url + 'app/'); wait_storage(page, 'READY')
        stats = lambda: page.evaluate("(()=>{const s=getTripStats(activeTrip());return [s.base,s.worn,s.consumable,s.total,s.skinOut]})()")
        stored = page.evaluate(READ_DB)
        assert stats() == [270, 560, 1820, 2090, 2650]
        page.evaluate("switchTab('pack');toggleExcluded('g6')"); assert stats() == [270, 560, 320, 590, 1150]
        assert page.inner_text('#stat-total-weight') == '590 g'
        page.evaluate("navigator.clipboard.writeText=async t=>{window.copied=t}"); page.evaluate('copyTicketText()')
        assert all(x in page.evaluate('copied') for x in ('SIMULASI', 'Total Pack  : 590 g', 'Skin-Out    : 1.15 kg'))
        shared = page.evaluate('publicList()')
        assert shared['simulation'] and 'g6' not in [g['id'] for g in shared['gear']]
        page.evaluate("resetSimulation();toggleExcluded('g2')"); assert stats()[0::3] == [155, 1975] and stats()[4] == 2535
        page.evaluate('resetSimulation()'); assert stats() == [270, 560, 1820, 2090, 2650]
        page.evaluate('copyTicketText()'); assert 'SIMULASI' not in page.evaluate('copied')
        assert page.evaluate(READ_DB) == stored, 'simulasi mengubah data tersimpan'
        browser.close()

run([('C matriks tiket', matrix), ('C perhitungan normal dan simulasi', weights)])
