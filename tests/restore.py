import json
exec(open('tests/rollback.py').read().split('with sync_playwright')[0])
with sync_playwright() as p:
    b=p.chromium.launch()
    for label,same in (('Pulihkan koleksi yang sama',True),('Buat salinan independen',False),('Batal',None)):
        pg=b.new_context().new_page();pg.goto(f'http://127.0.0.1:{s.server_port}/');pg.wait_for_timeout(1200)
        d=pg.evaluate("JSON.parse(JSON.stringify(state))");d['collectionId']='kasal';t=d['trips'][0]['id']
        d['group']=[{'name':'x','weight':5,'src':f'kasal/{t}:g2:0'}]
        pg.set_input_files('#import-file',files=[{'name':'b.json','mimeType':'application/json','buffer':json.dumps(d).encode()}])
        pg.get_by_role('button',name=label).click();pg.wait_for_timeout(800)
        src=pg.evaluate("group[0]?.src||''")
        assert (src.startswith('kasal/') if same else src=='' if same is None else src.endswith(f'/{t}:g2:0') and not src.startswith('kasal/')),src
        print('LULUS',label)
