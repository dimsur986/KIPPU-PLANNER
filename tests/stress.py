import json
exec(open('tests/rollback.py').read().split('with sync_playwright')[0])
def fresh(b):
    c=b.new_context();pg=c.new_page();pg.on('dialog',lambda d:d.accept());pg.goto(f'http://127.0.0.1:{s.server_port}/');pg.wait_for_timeout(1200);return c,pg
def imp(pg,d):
    pg.set_input_files('#import-file',files=[{'name':'b.json','mimeType':'application/json','buffer':d.encode()}]);pg.wait_for_timeout(2500)
def check(n,ok,info=''): print(('LULUS' if ok else 'GAGAL'),n,info)
with sync_playwright() as p:
    b=p.chromium.launch();_,pg=fresh(b)
    d=pg.evaluate("JSON.parse(JSON.stringify(state))");g=d['gear'][0];t=d['trips'][0];it=t['items'][0]
    d['gear']=[{**g,'id':f'x{i}'} for i in range(160)]
    items=[({**it,'id':f'x{i}','qty':1} if isinstance(it,dict) else f'x{i}') for i in range(160)]
    d['trips']=[{**t,'id':f't{i}','items':items} for i in range(60)];d['activeTripId']='t0';d['group']=[]
    raw=json.dumps(d,indent=2);imp(pg,raw);out=pg.evaluate("JSON.stringify({...state,group},null,2)")
    _,q=fresh(b);imp(q,out);r=q.evaluate("[state.gear.length,state.trips.length]");q.reload();q.wait_for_timeout(2000)
    check('B ekspor besar pulih',r==[160,60] and q.evaluate("JSON.stringify({...state,group},null,2)")==out,(len(out),r))
    _,pg=fresh(b);pg.evaluate("persist()");same="JSON.stringify([state,group])";before=pg.evaluate(same)
    pg.evaluate("()=>{IDBObjectStore.prototype.put=()=>{throw new Error('kuota')}}");imp(pg,raw)
    check('E kuota penuh membatalkan impor',pg.evaluate(same)==before)
    _,pg=fresh(b);pg.evaluate("persist()");pg.wait_for_timeout(300)
    pg.evaluate("()=>{const o=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(...a){const r=o.apply(this,a);this.transaction.abort();return r}}")
    old=pg.evaluate("state.dark");pg.evaluate("state.dark=!state.dark;persist()");check('A abort transaksi',pg.evaluate("state.dark")==old)
    c,a=fresh(b);a.evaluate("persist()");z=c.new_page();z.goto(a.url);z.wait_for_timeout(1200)
    a.evaluate("state.gear[0].name='dari A';persist()");a.wait_for_timeout(300);z.evaluate("state.gear[0].name='dari B';persist()");z.wait_for_timeout(300);a.reload();a.wait_for_timeout(1200)
    check('konflik dua tab',a.evaluate("state.gear[0].name")=='dari A')
