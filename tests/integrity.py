import subprocess,time,sys,json
from playwright.sync_api import sync_playwright
root=sys.argv[1] if len(sys.argv)>1 else 'dist'
from util import serve_root
srv,U=serve_root(root)
R=[]
def check(n,v):R.append(bool(v));print('LULUS' if v else 'GAGAL',n)
DB="new Promise(ok=>{const r=indexedDB.open('kippu');r.onsuccess=()=>{const q=r.result.transaction('kv').objectStore('kv').get('main');q.onsuccess=()=>{r.result.close();ok(q.result)}}})"
try:
 with sync_playwright() as p:
  b=p.chromium.launch()
  def page():
   pg=b.new_context().new_page();pg.on('dialog',lambda d:d.accept());pg.goto(U);pg.wait_for_selector('html[data-ready]');return pg
  def wait(pg):pg.evaluate('(async()=>{await appStore.idle()})()');pg.wait_for_timeout(200)
  def reload(pg):pg.reload();pg.wait_for_selector('html[data-ready]')
  qty="s=>s.state.trips.find(t=>t.id==='t1').items.reduce((a,i)=>a+i.qty,0)"
  n=lambda pg:pg.evaluate(f"(async()=>({qty})(await {DB}))()")
  pg=page();pg.evaluate("switchTab('pack');toggleExcluded('g6');applySimulation()");wait(pg)
  pg.evaluate('resetDemoData()');pg.click('#toast button');wait(pg);reload(pg);reload(pg)
  check('A urungkan reset bertahan (5 unit)',n(pg)==5 and pg.evaluate("getTripStats(state.trips[0]).total")==590)
  a,c=page(),page()
  a.evaluate("Object.assign(state.gear.find(x=>x.id==='g2'),{name:'Jaket Andi',weight:300});KippuSyncGroup();persist()");wait(a)
  rows=a.evaluate('group')
  c.evaluate('r=>setGroupRaw(JSON.stringify(r))',rows);wait(c);c.evaluate('KippuSyncGroup();persist()');wait(c);reload(c)
  g=c.evaluate('group')
  check('B Jaket Andi 300 g tetap, daftar digabung',any(r['name']=='Jaket Andi' and r['weight']==300 for r in g) and len(g)==2*len(rows))
  c.evaluate('KippuSyncGroup();persist()');wait(c);check('B sinkron ulang tanpa duplikat',len(c.evaluate('group'))==len(g))
  h={'name':'KIPPU Hop 25 (Demo Spec)','weight':385,'who':''}
  r=c.evaluate("h=>{const rows=[{...h,src:'t1:g1:0'},h,{name:'Tas',weight:385,src:'t1:g1:1'}];return !window.KippuIntegrity?0:KippuIntegrity.dropRefs(rows,new Set(['g1'])).length}",h)
  check('C hanya rujukan contoh terbukti yang dibuang',r==2)
  c.evaluate("h=>{state.gear.push({id:'g1',name:h.name,weight:385,type:'base',category:'Packs'});state.trips[0].items.push({id:'g1',qty:1});group=[{...h,src:'t1:g1:0'},{name:'Jaket',weight:115,who:''}];persist()}",h);wait(c);reload(c)
  c.wait_for_timeout(800);wait(c);d=c.evaluate(DB)
  check('C data tersimpan: grup menjadi 115 g',[x['weight'] for x in d['group']]==[115] and all(x['id']!='g1' for x in d['state']['gear']))
  for total,ok in [(1999,1),(2000,1),(2001,0),(2079,0)]:
   e=page()
   e.evaluate("n=>{const t=activeTrip();state.trips=[t];state.gear=Array.from({length:21},(_,i)=>({...state.gear[0],id:'x'+i,name:'x'+i,weight:1}));let left=n;t.items=state.gear.map(x=>{const q=Math.min(99,left);left-=q;return{id:x.id,qty:q}}).filter(i=>i.qty)}",total) if total<=2079 else None
   e.evaluate('persist()');wait(e);before=e.evaluate(DB)
   res=e.evaluate('KippuSyncGroup();group.length>0')
   if res:e.evaluate('persist()')
   wait(e)
   if ok:check(f'D {total} diterima',res and len(e.evaluate(DB)['group'])==total)
   else:
    same=e.evaluate(DB)==before and e.evaluate('group.length')==0
    e.evaluate('state.dark=!state.dark;persist()');wait(e);reload(e)
    check(f'D {total} ditolak, data tetap, simpan berikutnya jalan',not res and same and e.evaluate(DB)['rev']==before['rev']+1)
finally:srv.terminate()
print(sum(R),'lulus /',len(R));sys.exit(0 if all(R) else 1)
