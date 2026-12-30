exec(open('tests/rollback.py').read().split('with sync_playwright')[0])
with sync_playwright() as p:
    b=p.chromium.launch()
    for accept in (False,True):
        pg=b.new_context().new_page();pg.goto(f'http://127.0.0.1:{s.server_port}/');pg.wait_for_timeout(1200)
        fn='KippuSyncGroup'
        seen=[]
        def on(d):
            seen.append(d.message); d.accept() if accept else d.dismiss()
        pg.on('dialog',on)
        call=f"()=>{fn}(state.trips.find(t=>t.id===state.activeTripId))"
        pg.evaluate(call); assert pg.evaluate("group.length")>0
        pg.evaluate("group[0].name='Jaket baru';group[0].weight=300")
        pg.evaluate(call); w=pg.evaluate("group[0].weight")
        assert any('berbeda' in m for m in seen) and (w!=300 if accept else w==300),(w,seen)
        print('LULUS sinkron',accept)
