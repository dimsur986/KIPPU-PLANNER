// KIPPU RC11 — fokus, lembar tindakan dan dialog aplikasi.
window.KippuAccess = (() => {
  const $ = q => document.querySelector(q);
  const visible = n => !!n?.getClientRects().length && !n.disabled && !n.closest('[inert]');
  const focus = el => { if (visible(el)) el.focus({preventScroll:true}); };
  const buttonSelector = 'button, input, select, textarea, summary, a[href], [tabindex]';
  // Ambil kembali kontrol milik barang yang sama setelah render mengganti daftar.
  function bookmark(node = document.activeElement) {
    if (!node || node === document.body) return;
    const row = node.closest('[data-gear],[data-locker],[data-filter],article[data-id]');
    const key = row && ['data-gear','data-locker','data-filter','data-id'].find(k=>row.hasAttribute(k));
    const selector = key && '['+key+'="'+CSS.escape(row.getAttribute(key))+'"]';
    const position = row && [...row.querySelectorAll(buttonSelector)].indexOf(node);
    return () => {
      let next=node;
      if (!node.isConnected && selector) next=row===node?$(selector):$(selector)?.querySelectorAll(buttonSelector)[position];
      if (!visible(next) && node.id) next=document.getElementById(node.id);
      if (!visible(next) && selector) next=$(selector)?.querySelector('summary');
      if (visible(next)) focus(next);
      else if (!document.querySelector('dialog[open]')) focus($('.nav-btn[aria-current=page]'));
    };
  }

  const symbols = {
    edit:'M4 16 16 4l4 4L8 20l-5 1z M13 7l4 4',
    done:'M21 12a9 9 0 1 1-9-9 9 9 0 0 1 9 9 M8 12l3 3 5-6',
    label:'M6 8V3h12v5M6 17H3V8h18v9h-3M6 13h12v8H6zM16 11h2',
    transfer:'M4 14v6h16v-6 M12 3v12 M7 8l5-5 5 5',
    copy:'M8 8h12v13H8z M4 16H3V3h12v1',
    delete:'M3 6h18 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7',
    close:'M6 6l12 12M6 18 18 6'
  };
  const icon = key => '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+symbols[key]+'"/></svg>';

  // Buka di atas navigasi dan panel lengket, tanpa menyalin tombol atau data trip.
  document.addEventListener('toggle', e => {
    const menu = e.target;
    if (!menu.matches?.('.tk-menu[open]') || !menu.isConnected || menu.querySelector('dialog')) return;
    const trigger = menu.querySelector('summary'), list = menu.querySelector(':scope > div');
    const sheet = document.createElement('dialog');
    sheet.className='action-sheet';
    sheet.setAttribute('aria-labelledby','sheet-title');
    sheet.innerHTML='<div class="sheet-head"><h3 id="sheet-title"></h3><button class="sheet-close" type="button" aria-label="Tutup">'+icon('close')+'</button></div>';
    sheet.querySelector('h3').textContent=trigger.getAttribute('aria-label').replace(/^Menu /,'');
    for (const b of list.querySelectorAll('[data-act],.kp-danger')) {
      if (!b.querySelector('svg')) b.insertAdjacentHTML('afterbegin', icon(b.dataset.act || 'delete'));
    }
    menu.append(sheet);
    sheet.append(list);
    function dismiss(){
      if (sheet.open) sheet.close();
      if (sheet.parentNode!==menu) return;
      menu.open=false;
      menu.append(list);
      sheet.remove();
      focus(trigger);
    }
    sheet.addEventListener('close',dismiss,{once:true});
    sheet.addEventListener('cancel',ev=>{ev.preventDefault();dismiss()});
    sheet.addEventListener('click',ev=>{
      const rect=sheet.getBoundingClientRect();
      if(ev.target.closest('button') || (ev.target===sheet && (ev.clientX<rect.left || ev.clientX>rect.right || ev.clientY<rect.top || ev.clientY>rect.bottom))) dismiss();
    },true);
    // Saat zona berganti, simpan dan kembalikan fokus ke menu baris yang sama.
    sheet.addEventListener('change',dismiss,true);
    sheet.showModal();
  },true);
  const panels=[...document.querySelectorAll('#modal-share,#modal-gear,#modal-trip')];
  const background=[...document.querySelectorAll('#app>header,#app>main,#app>nav>div,#pk-hud')];
  let panel, restore;
  function syncPanel(){
    const next=panels.find(n=>!n.classList.contains('hidden'));
    if(next===panel)return;
    if(next&&!panel) restore=bookmark();
    panel=next;
    for(const n of background)n.inert=!!next;
    if(next) {
      next.firstElementChild.scrollTop=0;
      focus(next.id==='modal-share'?next:next.querySelector('button[aria-label="Tutup"]'));
    } else {restore?.();restore=null}
  }
  const observer=new MutationObserver(syncPanel);
  panels.forEach(n=>observer.observe(n,{attributes:true,attributeFilter:['class']}));
  function shareReady(){
    if(panel?.id==='modal-share' && panel===document.activeElement) {
      const back=panel.querySelector('#st-close');
      focus(visible(back)?back:panel.querySelector('[data-mode][aria-pressed=true]'));
    }
  }
  document.addEventListener('keydown', e=>{
    if(!panel || e.defaultPrevented || $('dialog[open]') || e.isComposing) return;
    if(e.key==='Escape'){
      e.preventDefault();
      const expand=panel.querySelector('#studio.zoomed #st-expand');
      if(expand)expand.click();else closeModals();
    } else if(e.key==='Tab'){
      const items=[...panel.querySelectorAll(buttonSelector)].filter(n=>n.tabIndex>=0&&visible(n));
      const i=items.indexOf(document.activeElement);
      if(i<0 || (e.shiftKey?i===0:i===items.length-1)){
        e.preventDefault();
        (e.shiftKey?items.at(-1):items[0])?.focus();
      }
    }
  });
  return {bookmark,shareReady};
})();
