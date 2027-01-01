(function(){
// ===== MOUNTAIN_PRESETS (estimasi referensi) name,region,mdpl,min,max,air(0 terbatas,1 sedang,2 melimpah),gaya =====
const MOUNTAIN_PRESETS=`Prau,Jawa Tengah,2590,5,12,0,0|Merbabu,Jawa Tengah,3145,5,12,0,1|Lawu,Jateng–Jatim,3265,3,10,1,1|Arjuno,Jawa Timur,3339,5,12,1,1|Welirang,Jawa Timur,3156,5,12,1,1|Semeru,Jawa Timur,3676,0,10,1,2|Rinjani,Lombok,3726,2,12,1,2|Kerinci,Jambi–Sumbar,3805,3,11,1,2|Gede,Jawa Barat,2958,7,14,2,1|Pangrango,Jawa Barat,3019,7,14,1,1|Slamet,Jawa Tengah,3428,4,11,0,1|Sumbing,Jawa Tengah,3371,4,11,0,1|Sindoro,Jawa Tengah,3153,5,12,0,1|Papandayan,Jawa Barat,2665,8,15,2,1|Cikuray,Jawa Barat,2821,8,15,0,1|Latimojong,Sulawesi Selatan,3478,5,12,2,2|Ciremai,Jawa Barat,3078,7,14,0,1|Raung,Jawa Timur,3344,4,12,0,2`.split('|').map(r=>{const[name,region,e,a,b,w,s]=r.split(',');return{name,region,elevationM:+e,nightTempMinC:+a,nightTempMaxC:+b,waterAvailability:['terbatas','sedang','melimpah'][w],recommendedStyle:['Tek-tok / Fastpack','2H1M','3H2M'][s],waterNotes:['Jangan andalkan sumber di jalur; bawa dari basecamp.','Sumber musiman di sebagian pos; tanyakan basecamp.','Umumnya ada sumber di jalur; tetap olah dan cek basecamp.'][w]}});
// ===== SWAP_CATALOG (angka ilustratif, edit di sini; g:null = belum diisi) =====
const SWAP_CATALOG=[
{cat:'Packs',match:/pack|carrier|ransel|keril/i,g:700,label:'Benchmark UL 30–40L'},
{cat:'Packs',match:/pack|carrier|ransel|keril|tas gunung/i,g:null,label:'KIPPU Neeko 25'},
{cat:'Shelters',match:/tenda|tent|shelter|tarp/i,g:780,label:'Benchmark UL'},
{cat:'Sleep',match:/sleeping|quilt|kantong tidur|\bSB\b/i,g:650,label:'Benchmark UL'},
{cat:'Cook',match:/kompor|stove|nesting|cook|panci/i,g:200,label:'Benchmark UL'}];
// ===== I18N (kunci = teks Indonesia) =====
const I18N={id:{},en:{'Detail barang ·':'Item details ·','Sumber bobot':'Weight source','Belum dicatat':'Unspecified','Timbang sendiri':'Self-weighed','Spesifikasi produsen':'Manufacturer','Perkiraan':'Estimate','Bahasa, rekomendasi & Wrapped':'Language, recommendations & Wrapped','Perjalanan':'Trips','Rincian':'Details','Buat stiker':'Make sticker','Isi tas':'Pack list','Profil':'Profile','Kategori dan merek ·':'Category and brand ·','Kalkulator Berat':'Weight Calculator','Preferensi':'Preferences','Satuan Berat':'Weight Unit','Backup Data':'Data Backup','Reset Data Contoh':'Reset Sample Data','Pulihkan cadangan':'Restore backup','+ Trip Baru':'+ New Trip','Buat Trip Baru':'New Trip','Edit Trip':'Edit Trip','Nama Perjalanan':'Trip Name','Durasi / Catatan':'Duration / Notes','Buat Trip':'Create Trip','Simpan Perubahan':'Save Changes','Simpan ke Locker':'Save to Locker','Tambah Gear ke Locker':'Add Gear to Locker','3 Terberat (Base)':'Top 3 Heaviest (Base)','Edit':'Edit','Duplikat':'Duplicate','Hapus':'Delete','Belum ada target.':'No target yet.','Trip masih kosong.':'Trip is empty.','Belum ada barang base.':'No base items yet.','Buka Locker':'Open Locker','Buka Pack ›':'Open Pack ›','Aktifkan':'Activate','Tandai selesai':'Mark completed','+ Buat dari template':'+ Create from template','Coba tanpa':'Try without','Pakai lagi':'Use again','Dibawa sebagai':'Carried as','Semua gear':'All gear','✓ Di Trip':'✓ In Trip','Sinkron & Berbagi':'Sync & Share','Kirim data ke perangkat lain':'Send data to another device','Bagikan pack list trip aktif':'Share active pack list','Gear grup':'Group gear','Pindai QR':'Scan QR'}};
const $=id=>document.getElementById(id),T=(i,e)=>state.lang==='en'?e:i,orig=new WeakMap();
Object.assign(I18N.en,{'Isi Tas':'Pack','Loker':'Locker','BERAT DASAR':'BASE WEIGHT','Dasar':'Base','Dipakai':'Worn','Bekal':'Consumables','Berat tas':'Pack weight','DASAR':'BASE','DIPAKAI':'WORN','HABIS PAKAI':'CONSUMABLE','TOTAL DIBAWA':'SKIN-OUT','Daftar periksa':'Checklist','3 BARANG TERBERAT':'HEAVIEST ITEMS','Berat dasar per kategori':'Base weight by category','+ Barang':'+ Item','Satuan berat':'Weight unit','Metrik atau imperial':'Metric or imperial','Cadangan data':'Data backup','Gunakan data contoh':'Use sample data','Bahasa dan rekomendasi':'Language and suggestions','Tema':'Theme','Terang':'Light','Gelap':'Dark','Merah tenda':'Red light','Tambah barang':'Add item','Nama barang':'Item name','Berat (gram)':'Weight (grams)','Jenis beban':'Load type','Berat dasar':'Base weight','Habis pakai':'Consumable','Berbagi':'Share','Bagikan daftar barang':'Share packing list','Barang grup':'Group gear','Cetak label barang':'Print gear tags','Buat perjalanan':'Create trip','Durasi atau catatan':'Duration or notes'});
function translate(){
const lang=state.lang||'id',changed=document.documentElement.lang!==lang;
document.documentElement.lang=lang;
if(lang==='id'&&!changed)return;
const w=document.createTreeWalker($('app'),NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,{acceptNode:n=>n.nodeType===3?NodeFilter.FILTER_ACCEPT:
 n.matches('.ck-name,.lk-data,.rail-destination h3,.trip-next span,#active-trip-select,#gear-cat,#trip-name,.trip-data,.pass-name,#locker-active-trip,.ck-sub,#gear-category-name,#gear-add-trip-label')?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_SKIP});
let n;while(n=w.nextNode()){const o=orig.get(n),src=o&&n.data===o.out?o.src:n.data,k=src.trim(),out=state.lang==='en'&&I18N.en[k]?src.replace(k,I18N.en[k]):src;if(n.data!==out)n.data=out;orig.set(n,{src,out})}document.documentElement.lang=state.lang||'id'}
// ===== Calculators =====
const tier=g=>g<=0?'':g<2500?'Super Ultralight':g<4500?'Ultralight':g<=KippuShare.limit?'Lightweight':g<6000?'Minimalist':'Standard';
function consumables({days,people,temp,cook,water}){const day=(2.5+[.5,1,1.8][cook])*people,cold=temp<5?1.4:temp<10?1.2:1;
return{day,total:day*days,carry:water==='terbatas'?day*days:water==='sedang'?day:Math.min(day,2*people),gas:Math.ceil([15,30,50][cook]*people*days*cold)}}
const clean=g=>{const{photo,...x}=g;return x};
function el(tag,html,parent,cls){const e=document.createElement(tag);e.innerHTML=html;if(cls)e.className=cls;parent?.append(e);return e}
const btn=(label,parent,fn)=>{const b=el('button',label,parent,'v3b');b.type='button';b.onclick=e=>{e.stopPropagation();fn()};return b};
function dialog(title){const d=el('dialog','',document.body,'v3d');d.setAttribute('aria-label',el('h3',title,d).textContent);btn(T('Tutup','Close'),d,()=>d.close());d.onclose=()=>d.remove();d.showModal();return d}
// ===== CanvasRenderers =====
function canvas(w,h){const c=el('canvas','');c.width=w;c.height=h;return c}
function txt(x,s,px,py,size,color,font='IBM Plex Mono',max){x.font=`600 ${size}px "${font}",sans-serif`;x.fillStyle=color;x.fillText(s,px,py,max)}
function notch(x,X,Y,w,h,n){x.beginPath();x.moveTo(X,Y);x.lineTo(X+w-n,Y);x.lineTo(X+w,Y+n);x.lineTo(X+w,Y+h);x.lineTo(X,Y+h);x.closePath()}
function qr(x,url,px,py,size){const q=qrcode(0,'L');q.addData(url);q.make();const n=q.getModuleCount(),m=Math.floor(size/(n+4));x.fillStyle='#fff';x.fillRect(px,py,m*(n+4),m*(n+4));x.fillStyle='#1E2321';for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(q.isDark(r,c))x.fillRect(px+(c+2)*m,py+(r+2)*m,m,m)}
const appUrl=()=>/^https?:/.test(location.protocol)&&!window.Capacitor?.isNativePlatform?.()?location.origin+location.pathname:window.KIPPU_PUBLIC_URL||'';
async function label(name,lines,small){await document.fonts.ready;
const W=small?531:650,H=small?709:1299,c=canvas(W,H),x=c.getContext('2d'),p=40,s=stats(lines);
x.fillStyle='#fff';x.fillRect(0,0,W,H);notch(x,6,6,W-12,H-12,70);x.fillStyle='#F3F4F1';x.fill();x.strokeStyle='#1E2321';x.lineWidth=4;x.stroke();
const d='#1E2321';txt(x,'KIPPU',p,90,small?48:60,d,'Plus Jakarta Sans');txt(x,name,p,small?150:190,small?34:44,d,'Plus Jakarta Sans',W-2*p);
txt(x,`${s.count} item · ${today()}`,p,small?195:250,24,d);txt(x,formatWeight(s.skinOut),p,small?285:390,small?70:96,d,undefined,W-2*p);
if(!small)lines.slice(0,8).forEach((l,i)=>txt(x,`${l.qty}× ${l.g.name}`,p,470+i*42,25,d,'Inter',W-2*p));
let url='';if(appUrl()){url=appUrl()+'#d='+await encodeLink({kind:'list',data:{schemaVersion:2,gear:lines.map(l=>clean(l.g)),trips:[{id:'label',name,meta:'Label',items:lines.map(l=>({id:l.g.id,qty:l.qty}))}]}})}
const Q=small?360:420;if(url&&url.length<=2300)qr(x,url,(W-Q)/2,H-Q-25,Q);else txt(x,T('QR tidak tersedia','QR unavailable'),p,H-60,24,d);return c}
function save(c,file){c.toBlob(b=>saveBlob(b,file))}
async function labelDialog(name,lines){if(!lines.length)return showToast(T('Daftar masih kosong.','List is empty.'));
const d=dialog('Cetak label barang');for(const[small,t,mm]of[[false,'Hang Tag 55×110 mm',[55,110]],[true,'Spec Tag 45×60 mm',[45,60]]]){
btn(t+' · PNG',d,async()=>save(await label(name,lines,small),'kippu-label.png'));
btn(t+' · A4',d,async()=>{const src=(await label(name,lines,small)).toDataURL();$('v3-print')?.remove();const a=el('div','',document.body);a.id='v3-print';
const imgs=Array.from({length:small?12:6},()=>{const i=el('img','',a);i.src=src;i.style.cssText=`width:${mm[0]}mm;height:${mm[1]}mm`;return i});await Promise.all(imgs.map(i=>i.decode()));d.close();KippuPrint.labels(a)})}}
async function wrapped(all,night){await document.fonts.ready;
const year=today().slice(0,4),done=state.trips.filter(t=>t.doneAt&&(all||t.doneAt.startsWith(year))),preview=!done.length,list=preview?state.trips:done;
const rows=list.map(t=>({t,s:getTripStats(t,true),lines:tripLines(t,true)})).filter(r=>r.lines.length);if(!rows.length)return null;
const cats={},freq={};rows.forEach(r=>r.lines.forEach(({g,qty})=>{cats[g.category]=(cats[g.category]||0)+g.weight*qty;freq[g.name]=(freq[g.name]||0)+1}));
const top=o=>Object.entries(o).sort((a,b)=>b[1]-a[1]),low=[...rows].sort((a,b)=>a.s.base-b.s.base)[0];
const c=canvas(1080,1920),x=c.getContext('2d'),ink=night?'#F3F4F1':'#1E2321';
x.fillStyle=night?'#121514':'#2F483E';x.fillRect(0,0,1080,1920);notch(x,80,250,920,1370,64);x.fillStyle=night?'#1A1E1C':'#F3F4F1';x.fill();
txt(x,'KIPPU Wrapped',130,360,70,ink,'Plus Jakarta Sans');txt(x,(preview?'PREVIEW · ':'')+(all?'All-Time':year),130,415,30,(night?'#CEDBD3':'#2F483E'));
let y=500;const row=(k,v)=>{txt(x,k,130,y,26,(night?'#CEDBD3':'#2F483E'),'Inter');txt(x,v,130,y+62,50,ink,undefined,820);y+=132};
row(T('Total trip / hari','Trips / days'),`${rows.length} / ${rows.reduce((n,r)=>n+(r.t.days||1),0)}`);
row(T('Rata-rata base weight','Average base weight'),formatWeight(Math.round(rows.reduce((n,r)=>n+r.s.base,0)/rows.length)));
row(T('Base weight terendah','Lowest base weight'),formatWeight(low.s.base));txt(x,low.t.mountain||low.t.name,130,y-28,30,ink,'Inter',820);y+=25;
row(T('Kategori paling berat','Heaviest category'),top(cats)[0][0]);
txt(x,T('Gear paling sering dibawa','Most carried gear'),130,y,26,(night?'#CEDBD3':'#2F483E'),'Inter');top(freq).slice(0,3).forEach(([n,v],i)=>txt(x,`${i+1}. ${n} (${v}×)`,130,y+52+i*48,32,ink,'Inter',820));
if(appUrl())qr(x,appUrl(),780,1390,190);txt(x,'Light by Design.',130,1570,28,(night?'#CEDBD3':'#2F483E'));return c}
function wrappedDialog(){const d=dialog('KIPPU Wrapped'),p=el('select',`<option value="">${T('Tahun Ini','This Year')}</option><option value="1">All-Time</option>`,d),m=el('select','<option value="">Paper Light</option><option value="1">Night Camp</option>',d),img=el('img','',d);let c,n=0;
const draw=async()=>{const k=++n,r=await wrapped(!!p.value,!!m.value);if(k!==n)return;c=r;img.src=c?c.toDataURL():'';img.alt=c?'KIPPU Wrapped':T('Belum ada trip berisi gear.','No trips with gear yet.')};p.onchange=m.onchange=draw;draw();
btn(T('Unduh PNG','Download PNG'),d,()=>c&&save(c,'kippu-wrapped.png'));
btn(T('Salin Gambar','Copy Image'),d,()=>{if(!c)return;try{navigator.clipboard.write([new ClipboardItem({'image/png':new Promise(r=>c.toBlob(r))})]).then(()=>showToast(T('Gambar disalin.','Image copied.')),()=>showToast(T('Gagal menyalin, unduh saja.','Copy failed, download instead.')))}catch(e){showToast(T('Tidak didukung, unduh saja.','Unsupported, download instead.'))}})}
// ===== Kalkulator air & gas =====
function calcDialog(){const trip=activeTrip();if(!trip)return showToast(T('Buat trip dulu.','Create a trip first.'));
const m=MOUNTAIN_PRESETS.find(p=>p.name===trip.mountain),d=dialog(T('Air & Bahan Bakar','Water & Fuel'));
const field=(l,h)=>el('label',l+h,d).lastElementChild;
const num=(l,v,a,b)=>field(l,`<input type="number" inputmode="numeric" value="${v}" min="${a}" max="${b}">`),sel=(l,o)=>field(l,`<select>${o.map(([v,n])=>`<option value="${v}">${n}</option>`).join('')}</select>`);
const days=num(T('Durasi (hari)','Days'),trip.days||2,1,14),ppl=num(T('Jumlah orang','People'),1,1,20),temp=num(T('Suhu malam (°C)','Night temp (°C)'),m?m.nightTempMinC:12,-10,30);
const cook=sel(T('Memasak','Cooking'),[[0,'Minimal'],[1,T('Sedang','Medium')],[2,T('Lengkap','Full')]]),water=sel(T('Akses air','Water access'),['terbatas','sedang','melimpah'].map(v=>[v,v]));cook.value=1;water.value=m?.waterAvailability||'terbatas';
const out=el('p','',d,'font-mono');let r;const clamp=i=>Math.min(+i.max,Math.max(+i.min,+i.value||0));
(d.oninput=()=>{r=consumables({days:clamp(days),people:clamp(ppl),temp:clamp(temp),cook:+cook.value,water:water.value});out.innerHTML=`${T('Air','Water')}: ${r.day.toFixed(1)} L/${T('hari','day')}, total ${r.total.toFixed(1)} L<br>${T('Dibawa (beban puncak)','Carried (peak load)')}: ${r.carry.toFixed(1)} L<br>Gas: ${r.gas} g (${T('isi saja','fuel only')})`})();
el('small',T('Estimasi referensi untuk seluruh rombongan. Sesuaikan dengan cuaca, tubuh, dan info basecamp.','Reference estimate for the whole group. Adjust for weather, body and basecamp advice.'),d);
btn('Masukkan ke Consumable Trip',d,async()=>{if(!KippuStatus.allow())return;
for(const[pre,name,w]of[['cw_','Air (hitungan)',Math.round(r.carry*1000)],['cg_','Gas Isopro/Butane (hitungan)',r.gas]]){const id=safeId(pre+trip.id),data={id,name:`${name} · ${trip.name}`,weight:w,type:'consumable',category:'Kitchen & Water'},g=state.gear.find(x=>x.id===id);
g?Object.assign(g,data):state.gear.push(data);const it=trip.items.find(i=>i.id===id);it?Object.assign(it,{qty:1,typeOverride:null,ghosted:false,packed:false,collected:false}):trip.items.push({id,qty:1})}
trip.days=clamp(days);if(await persist()){d.close();render();showToast(T('Masuk ke trip.','Added to trip.'))}})}
// ===== Foto barang =====
function photo(g){const i=el('input','');i.type='file';i.accept='image/*';i.onchange=async()=>{try{const b=await createImageBitmap(i.files[0]),k=Math.min(1,480/b.width),c=canvas(Math.round(b.width*k),Math.round(b.height*k));c.getContext('2d').drawImage(b,0,0,c.width,c.height);let u=c.toDataURL('image/webp',.7);if(!u.startsWith('data:image/webp'))u=c.toDataURL('image/jpeg',.7);const x=state.gear.find(x=>x.id===g);if(x&&KippuStatus.allow()){x.photo=u;await persist();render()}}catch(e){showToast(T('Foto tidak terbaca.','Cannot read photo.'))}};i.click()}
// ===== UI =====
const badge=(g,parent)=>tier(g)&&el('span',tier(g),parent,'v3t');
const idOf=(b)=>b.getAttribute('onclick').match(/'([^']*)'/)[1];
function ui(){
document.querySelectorAll('.v3x').forEach(e=>e.remove());
const sel=$('trip-mountain')||(()=>{const s=el('select','<option value="">Pilih gunung (opsional)</option>'+MOUNTAIN_PRESETS.map(m=>`<option value="${m.name}">${m.name} · ${m.elevationM} mdpl</option>`).join(''),null,'v3s');s.id='trip-mountain';s.setAttribute('aria-label','Pilih gunung (opsional)');s.setAttribute('aria-describedby','v3-hint');const h=el('small','');h.id='v3-hint';$('trip-submit').before(s,h);s.onchange=hint;return s})();
const bar=el('div','',null,'v3x v3r');$('locker-list').after(bar);btn('Cetak label barang',bar,()=>{const ids=[...document.querySelectorAll('#locker-list [onclick^="openGearModal"]')].map(idOf),f=$('locker-filter').value;labelDialog(f?f.slice(2):'Loker',state.gear.filter(g=>ids.includes(g.id)).map(g=>({g,qty:1})))});
const trip=activeTrip(),lines=trip?tripLines(trip):[],host=el('div','',$('top-heavy').parentElement,'v3x');
if(trip){const r=el('div','',host,'v3r');btn(T('Hitung air & gas','Water & gas calculator'),r,calcDialog);
const m=MOUNTAIN_PRESETS.find(p=>p.name===trip.mountain);if(m)el('small',info(m),host)}
if(state.swap!==false)SWAP_CATALOG.forEach(s=>{const hit=lines.filter(l=>l.g.type==='base'&&(l.g.category===s.cat||s.match.test(l.g.name))&&s.match.test(l.g.name)).sort((a,b)=>b.g.weight-a.g.weight)[0];if(!hit)return;
if(s.g==null){
  if(/neeko\s*25/i.test(hit.g.name))return;
  const hint=el('p','',host,'v3c neeko-note');
  el('strong',s.label,hint);
  el('span',T('Dalam pengembangan. Target desain 25 L dan kurang dari 400 g. Bobot produksi belum terverifikasi.','In development. Design targets are 25 L and under 400 g. Production weight is unverified.'),hint);
  return;
}
const save=hit.g.weight-s.g;if(save<=0)return;
el('p',`${esc(hit.g.name)}: ${formatWeight(hit.g.weight)} vs ${s.label}: ${formatWeight(s.g)}${save?`<br><b>${T('Potensi hemat','Potential saving')} -${formatWeight(save)} (-${Math.round(save/hit.g.weight*100)}%)</b>`:''}`,host,'v3c')});
if(!$('v3-set')){const s=el('div','',null,'v3r');s.id='v3-set';$('profile-extra').append(s);
const set=(k,v)=>{if(!KippuStatus.allow())return;state[k]=v;persist();render()};
btn('ID | EN',s,()=>set('lang',state.lang==='en'?'id':'en'));btn('',s,()=>set('swap',state.swap===false)).id='v3-swap';btn('KIPPU Wrapped',s,wrappedDialog)}
$('v3-swap').textContent=`${T('Rekomendasi KIPPU','Show KIPPU gear suggestions')}: ${state.swap===false?T('Nonaktif','Off'):T('Aktif','On')}`;
$('v3-photos').nextElementSibling.textContent=T('Sertakan foto barang','Include gear photos (larger file)');
$('bk-studio').nextElementSibling.textContent=T('Desain stiker dan posisi pin','Sticker designs and pin positions');
$('bk-note').textContent=T('Foto editor dan lokasi stiker tidak ikut dicadangkan.','Editor photos and location text are excluded.');
$('bk-pick').textContent=T('Ekspor perjalanan pilihan','Export selected trips');
$('bk-export').textContent=T('Ekspor JSON','Export JSON');
$('bk-import').textContent=T('Impor JSON','Import JSON');
$('bk-summary').textContent=state.trips.length+T(' perjalanan · ',' trips · ')+state.gear.length+T(' barang',' items')+(group.length?' · '+group.length+T(' baris grup',' group rows'):'');
translate()}
const info=m=>`${m.name} (estimasi referensi): ${m.nightTempMinC}–${m.nightTempMaxC} °C, suhu nyaman perlengkapan tidur ${m.nightTempMinC-3} s/d ${m.nightTempMinC} °C. Air ${m.waterAvailability}. ${m.waterNotes} Gaya: ${m.recommendedStyle}.`;
function hint(){const m=MOUNTAIN_PRESETS.find(p=>p.name===$('trip-mountain').value);$('v3-hint').textContent=m?info(m):''}
function lockerPhotos(){
const lookup=new Map(state.gear.map(g=>[g.id,g]));
document.querySelectorAll('#locker-list [onclick^="openGearModal"]').forEach(b=>{const g=lookup.get(idOf(b)),p=btn(g.photo?`<img src="${g.photo}" alt="">`:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.6" aria-hidden="true"><path d="M2 7h5l2-3h6l2 3h5v13H2z"/><circle cx="12" cy="13" r="4"/></svg>',b.parentElement,()=>photo(g.id));p.classList.add('v3p');p.setAttribute('aria-label','Foto barang '+g.name);b.parentElement.parentElement.prepend(p)});
}
window.KippuV3={lockerPhotos,elevation:name=>MOUNTAIN_PRESETS.find(m=>m.name===name)?.elevationM,label:labelDialog,render:ui,hint,tier,consumables,clean};
})();
