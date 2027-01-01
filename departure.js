// Lembar perjalanan. Data diturunkan langsung dari daftar aktif termasuk jumlah dan perubahan jenis.
window.KippuPrint=(()=>{
  const T=(id,en)=>state.lang==='en'?en:id;
  let preview=null,labels=null;
  const paper=document.createElement('div');
  paper.id='travel-print';
  document.body.append(paper);
  const brief=(trip)=>{
    const rows=tripLines(trip),s=stats(rows),check=packingState(trip);
    const {done,total,simulated,ready,over}=check;
    const goal=trip.targetBase||KippuShare.limit;
    const day=(trip.doneAt||today()).slice(0,10).split('-').reverse().join('.');
    const caption=simulated?T('Simulasi','Simulation'):trip.doneAt?T('Selesai','Completed'):ready?T('Siap berangkat','Ready to go'):T('Persiapan','Preparing');
    const sheet=document.createElement('article');
    sheet.className='journey';
    const metric=(label,value)=>'<div><dt>'+label+'</dt><dd>'+formatWeight(value)+'</dd></div>';
    const code=esc(trip.code||'');
    sheet.innerHTML=`
      <div class="pass">
        <div class="pass-top"><img src="KIPPU-06.svg" alt="KIPPU" width="112" height="35">
          <span>${T('Perjalanan','Trip')}<b>${code}</b></span></div>
        <div class="pass-name"><h2>${esc(trip.name)}</h2>
          <p>${[trip.mountain,trip.meta].filter(Boolean).map(esc).join(' · ')}</p>
        </div>
        <div class="pass-status"><b>${caption}</b><span>${trip.doneAt?T('Selesai','Completed'):T('Dicetak','Printed')} · ${esc(day)}</span></div>
        <dl class="pass-weights">
          ${metric(T('Berat dasar','Base weight'),s.base)}
          ${metric(T('Dipakai','Worn'),s.worn)}
          ${metric(T('Habis pakai','Consumable'),s.consumable)}
          ${metric(T('Berat tas','Pack weight'),s.total)}
        </dl>
        <div class="pass-limit"><span>${trip.targetBase?T('Target berat dasar','Base target'):T('Acuan berat dasar','Base reference')} · ${formatWeight(goal)}</span>
          <b>${over?formatWeight(s.base-goal)+T(' di atas batas',' over limit'):T('Total dibawa','Skin-out')+' · '+formatWeight(s.skinOut)}</b></div>
      </div>
      ${simulated?'<p class="pass-sim">'+T('Simulasi aktif. Barang yang dikeluarkan tidak tercantum dan tidak dihitung.','Simulation active. Excluded items are omitted from this list and its totals.')+'</p>':''}
      <div class="pass-count"><h3>${T('Isi tas','Packing list')}</h3><b>${done} / ${total} ${T('dikemas','packed')}</b></div>
      <table>
        <colgroup><col><col><col><col></colgroup>
        <thead><tr><th colspan="2">${T('Barang','Item')} <span>· ${code}</span></th><th>${T('Jml','Qty')}</th><th>${T('Berat','Weight')}</th></tr></thead>
        <tbody>${rows.map(({g,qty,packed})=>`<tr><td><i class="pass-box ${packed?'ticked':''}" aria-label="${packed?T('Dikemas','Packed'):T('Belum dikemas','Not packed')}"></i></td><td>${esc(g.name)}<small>${loadName(g.type,true)}</small></td><td>${qty}</td><td>${formatWeight(g.weight*qty)}</td></tr>`).join('')||'<tr><td colspan="4">'+T('Belum ada barang.','No items yet.')+'</td></tr>'}</tbody>
      </table>
      <div class="pass-tail"><span>${T('Catatan','Notes')}</span><span>KIPPU · ${code}</span></div>
    `;
    return sheet;
  };
  function prepare(){
    paper.replaceChildren();
    if(labels||!KippuStatus.is('READY'))return;
    const trip=activeTrip();
    if(preview?.open)paper.append(preview.querySelector('.journey').cloneNode(true));
    else if(trip)paper.append(brief(trip));
  }
  function cleanup(){
    paper.replaceChildren();labels?.remove();labels=null;
  }
  addEventListener('beforeprint',prepare);
  addEventListener('afterprint',cleanup);
  function open(trip){
    if(!trip||!KippuStatus.allow()||preview?.open)return;
    const d=document.createElement('dialog');
    d.className='print-dialog';
    d.setAttribute('aria-labelledby','journey-title');
    d.innerHTML=`<div class="print-heading"><h2 id="journey-title">${T('Lembar perjalanan','Trip sheet')}</h2>
      <button type="button" autofocus aria-label="${T('Tutup','Close')}">×</button></div>
      <div class="print-pane" tabindex="0"></div>
      <div class="print-actions"><button type="button" id="print-tags">${T('Label barang','Gear tags')}</button>
      <button type="button" id="print-now">${T('Cetak / Simpan PDF','Print / Save PDF')}</button></div>`;
    d.querySelector('.print-pane').append(brief(trip));
    const current=()=>state.trips.find(t=>t.id===trip.id);
    d.querySelector('.print-heading button').onclick=()=>d.close();
    d.querySelector('#print-tags').onclick=()=>{
      const t=current();d.close();
      if(t)KippuV3.label(t.name,tripLines(t));
    };
    d.querySelector('#print-now').onclick=()=>{
      const t=current();
      if(!t||!KippuStatus.allow()){d.close();return}
      d.querySelector('.print-pane').replaceChildren(brief(t));
      prepare();window.print();
    };
    d.addEventListener('close',()=>{d.remove();if(preview===d)preview=null;paper.replaceChildren()},{once:true});
    preview=d;document.body.append(d);d.showModal();
  }
  return {open,labels(node){labels=node;paper.replaceChildren();window.print()}};
})();
